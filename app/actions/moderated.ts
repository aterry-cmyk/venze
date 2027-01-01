"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import { checkText } from "@/lib/moderation/text";
import { actorFor, chatAs, commentAs, postAs, type Actor, type Sent, type NewPostInput } from "@/lib/posting";

async function who(): Promise<Actor> {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return actorFor(supabase, data.user.id);
}

export type { Sent, NewPostInput } from "@/lib/posting";

/** A team or game chat message: checked, signed, written (lib/posting.ts, shared with the iPhone app). */
export async function sendChat(input: { crewId?: string | null; gameId?: string | null; body: string }): Promise<Sent> {
  return chatAs(await who(), input);
}

/** A comment on a post. */
export async function sendComment(input: { postId: string; body: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = await commentAs(await who(), input);
  revalidatePath(`/p/${input.postId}`);
  return r;
}

/** A photo or video post: the caption is read, the picture (or frames of the video) looked at; flagged posts are held for staff. */
export async function createPost(input: NewPostInput): Promise<{ ok: true; held: boolean; message?: string } | { ok: false; error: string }> {
  const r = await postAs(await who(), input);
  if (r.ok && !r.held) revalidatePath("/feed");
  return r;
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
