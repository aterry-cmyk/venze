"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import { friendly } from "@/lib/errors";
import { moderateText, moderateMedia, cleanFrames, logModeration } from "@/lib/moderation";
import { checkText } from "@/lib/moderation/text";
import { payload, sign } from "@/lib/moderation/sign";
import { HELD_MESSAGE } from "@/lib/moderation/rules";

async function who() {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  const { data: p } = await supabase.from("profiles").select("is_minor").eq("id", data.user.id).maybeSingle();
  return { supabase, id: data.user.id, minor: !!p?.is_minor };
}

export type Sent = { ok: true; msg: { id: number; user_id: string; body: string; created_at: string } } | { ok: false; error: string };

/** A team or game chat message: checked, signed, written. */
export async function sendChat(input: { crewId?: string | null; gameId?: string | null; body: string }): Promise<Sent> {
  const body = String(input.body ?? "").trim().slice(0, 500);
  if (!body) return { ok: false, error: "Escribe un mensaje." };
  const { supabase, id, minor } = await who();
  let minors = minor;
  if (input.crewId) {
    const { data: c } = await supabase.from("crews").select("youth").eq("id", input.crewId).maybeSingle();
    minors ||= !!c?.youth;
  }
  const m = await moderateText(supabase, id, body, { kind: "message", minors });
  if (!m.ok) return { ok: false, error: m.error };
  const { data, error } = await supabase.from("messages")
    .insert({ crew_id: input.crewId ?? null, game_id: input.gameId ?? null, user_id: id, body, mod_sig: sign(id, payload.message(body)) })
    .select("id,user_id,body,created_at").single();
  if (error) return { ok: false, error: friendly(error, "No se envió el mensaje.") };
  return { ok: true, msg: data };
}

/** A comment on a post. */
export async function sendComment(input: { postId: string; body: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = String(input.body ?? "").trim().slice(0, 300);
  if (!body) return { ok: false, error: "Escribe un comentario." };
  const { supabase, id, minor } = await who();
  const { data: post } = await supabase.from("posts").select("user_id,profiles(is_minor)").eq("id", input.postId).maybeSingle();
  const m = await moderateText(supabase, id, body, { kind: "comment", minors: minor || !!post?.profiles?.is_minor });
  if (!m.ok) return { ok: false, error: m.error };
  const { error } = await supabase.from("comments").insert({ post_id: input.postId, user_id: id, body, mod_sig: sign(id, payload.comment(body)) });
  revalidatePath(`/p/${input.postId}`);
  return error ? { ok: false, error: friendly(error, "No se publicó el comentario.") } : { ok: true };
}

export type NewPostInput = {
  mediaPath: string; kind: "image" | "video"; caption: string; courtId: string | null; crewOnly: boolean;
  gameId: string | null; isGoal: boolean; frames: string[];
};

/** A photo or video post: the caption is read, the picture (or frames of the video) looked at; flagged posts are held for staff. */
export async function createPost(input: NewPostInput): Promise<{ ok: true; held: boolean; message?: string } | { ok: false; error: string }> {
  const { supabase, id, minor } = await who();
  const path = String(input.mediaPath ?? "");
  if (!path.startsWith(`${id}/`)) return { ok: false, error: "No se pudo publicar. Inténtalo de nuevo." };
  const caption = String(input.caption ?? "").trim().slice(0, 300) || null;
  const kind = input.kind === "video" ? "video" : "image";
  const removeFile = () => supabase.storage.from("media").remove([path]);

  if (caption) {
    const t = await moderateText(supabase, id, caption, { kind: "caption", minors: minor });
    if (!t.ok) { await removeFile(); return { ok: false, error: t.error }; }
  }
  const media = await moderateMedia(supabase, path, kind, cleanFrames(input.frames));
  const hidden = media.hold;
  const { data, error } = await supabase.from("posts").insert({
    user_id: id, media_path: path, media_kind: kind, caption, court_id: input.courtId || null, crew_only: input.crewOnly || minor,
    game_id: input.isGoal ? input.gameId : null, is_goal: input.isGoal, hidden, mod_sig: sign(id, payload.post(caption, path, hidden)),
  }).select("id").single();
  if (error) return { ok: false, error: friendly(error, "No se pudo publicar. Inténtalo de nuevo.") };
  if (media.hold) {
    const { error: e2 } = await supabase.rpc("hold_post_for_review", { p_post: data.id, p_reason: media.reason, p_sig: sign(id, payload.hold(data.id, media.reason)) ?? "" });
    if (e2) console.error("hold report failed:", e2.code, e2.message);
    await logModeration(supabase, id, "post", "held", "image", caption ?? "", media.reason);
    return { ok: true, held: true, message: HELD_MESSAGE };
  }
  revalidatePath("/feed");
  return { ok: true, held: false };
}

export type TryState = { verdict?: string; detail?: string; error?: string } | undefined;
/** Staff: see what the moderator would decide about a text, without sending or logging anything. */
export async function tryModerator(_: TryState, f: FormData): Promise<TryState> {
  const supabase = await db();
  const { data: staff } = await supabase.rpc("is_staff");
  if (staff !== true) return { error: "Solo el equipo de Venze." };
  const text = String(f.get("text") ?? "").trim().slice(0, 500);
  if (!text) return { error: "Escribe un texto para probar." };
  const r = await checkText(text, { kind: "message", minors: f.get("minors") === "1" });
  if (r.ok && !r.checked) return { verdict: "Sin revisar", detail: r.reason === "not_configured" ? "Falta ANTHROPIC_API_KEY en Vercel." : "El servicio no respondió; pasaría sin revisar." };
  return r.ok ? { verdict: "Pasa" } : { verdict: "Bloqueado", detail: `${r.category} · ${r.note}` };
}
