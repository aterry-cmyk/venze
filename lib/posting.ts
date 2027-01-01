import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { friendly } from "./errors";
import { moderateText, moderateMedia, cleanFrames, logModeration } from "./moderation";
import { payload, sign } from "./moderation/sign";
import { HELD_MESSAGE } from "./moderation/rules";
import { findPlace } from "./areas";
import { isCountry } from "./areas/countries";

type DB = SupabaseClient<Database>;

/** Who is writing: their database client (acting as them), their id, and whether they're under 16. Everything a
 *  player writes for others to see goes through here, from the website's actions and the iPhone app's endpoints. */
export type Actor = { supabase: DB; id: string; minor: boolean };

export async function actorFor(supabase: DB, id: string): Promise<Actor> {
  const { data: p } = await supabase.from("profiles").select("is_minor").eq("id", id).maybeSingle();
  return { supabase, id, minor: !!p?.is_minor };
}

export type Sent = { ok: true; msg: { id: number; user_id: string; body: string; created_at: string } } | { ok: false; error: string };

/** A team or game chat message: checked, signed, written. */
export async function chatAs(a: Actor, input: { crewId?: string | null; gameId?: string | null; body: string }): Promise<Sent> {
  const body = String(input.body ?? "").trim().slice(0, 500);
  if (!body) return { ok: false, error: "Escribe un mensaje." };
  let minors = a.minor;
  if (input.crewId) {
    const { data: c } = await a.supabase.from("crews").select("youth").eq("id", input.crewId).maybeSingle();
    minors ||= !!c?.youth;
  }
  const m = await moderateText(a.supabase, a.id, body, { kind: "message", minors });
  if (!m.ok) return { ok: false, error: m.error };
  const { data, error } = await a.supabase.from("messages")
    .insert({ crew_id: input.crewId ?? null, game_id: input.gameId ?? null, user_id: a.id, body, mod_sig: sign(a.id, payload.message(body)) })
    .select("id,user_id,body,created_at").single();
  if (error) return { ok: false, error: friendly(error, "No se envió el mensaje.") };
  return { ok: true, msg: data };
}

/** A comment on a post. */
export async function commentAs(a: Actor, input: { postId: string; body: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const body = String(input.body ?? "").trim().slice(0, 300);
  if (!body) return { ok: false, error: "Escribe un comentario." };
  const { data: post } = await a.supabase.from("posts").select("user_id,profiles(is_minor)").eq("id", input.postId).maybeSingle();
  const m = await moderateText(a.supabase, a.id, body, { kind: "comment", minors: a.minor || !!post?.profiles?.is_minor });
  if (!m.ok) return { ok: false, error: m.error };
  const { error } = await a.supabase.from("comments").insert({ post_id: input.postId, user_id: a.id, body, mod_sig: sign(a.id, payload.comment(body)) });
  return error ? { ok: false, error: friendly(error, "No se publicó el comentario.") } : { ok: true };
}

export type NewPostInput = {
  mediaPath: string; kind: "image" | "video"; caption: string; courtId: string | null; crewOnly: boolean;
  gameId: string | null; isGoal: boolean; frames: string[];
};

/** A photo or video post: the caption is read, the picture (or frames of the video) looked at; flagged posts are held for staff. */
export async function postAs(a: Actor, input: NewPostInput): Promise<{ ok: true; held: boolean; message?: string } | { ok: false; error: string }> {
  const { supabase, id, minor } = a;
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
  return { ok: true, held: false };
}

export type ProfileEdit = {
  name: string; bio: string; position: string; foot: string; country: string; state: string; area: string;
  favClub: string; favNational: string;
};

/** Editing your profile: the name and bio others see are read by the moderator (only what changed). */
export async function editProfileAs(a: Actor, e: ProfileEdit): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = String(e.name ?? "").trim(), bio = String(e.bio ?? "").trim().slice(0, 160);
  if (name.length < 2) return { ok: false, error: "Escribe tu nombre o apodo." };
  if (!isCountry(e.country)) return { ok: false, error: "Elige tu país." };
  if (!e.state) return { ok: false, error: "Elige tu región o estado." };
  const place = findPlace(e.country, e.state, String(e.area ?? "").trim());
  if (!place) return { ok: false, error: "Elige tu ciudad o distrito de la lista." };
  const { data: me } = await a.supabase.from("profiles").select("display_name,bio").eq("id", a.id).maybeSingle();
  const text = [name !== me?.display_name ? name : "", bio !== (me?.bio ?? "") ? bio : ""].filter(Boolean).join("\n");
  if (text) {
    const m = await moderateText(a.supabase, a.id, text, { kind: "profile", minors: a.minor });
    if (!m.ok) return { ok: false, error: m.error };
  }
  const { error } = await a.supabase.from("profiles").update({
    display_name: name, position: e.position || null, foot: e.foot || null,
    area: place.area, country: place.country, state: place.state, bio: bio || null,
  }).eq("id", a.id);
  if (error) return { ok: false, error: friendly(error, "No se guardó. Inténtalo de nuevo.") };
  const { error: e2 } = await a.supabase.rpc("set_fav_teams", { p_club: e.favClub || null, p_national: e.favNational || null });
  if (e2) return { ok: false, error: friendly(e2, "No se guardó. Inténtalo de nuevo.") };
  return { ok: true };
}

export type NewCrew = { name: string; tag: string; country: string; state: string; area: string; open: boolean };

/** Creating a team: its name and tag are read by the moderator, its area checked against the lists. Returns the team's id. */
export async function createCrewAs(a: Actor, c: NewCrew): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const m = await moderateText(a.supabase, a.id, `${c.name} (${c.tag})`, { kind: "team", minors: a.minor });
  if (!m.ok) return { ok: false, error: m.error };
  if (!isCountry(c.country)) return { ok: false, error: "Elige tu país." };
  const place = findPlace(c.country, c.state, String(c.area ?? "").trim());
  if (!place) return { ok: false, error: "Elige tu ciudad o distrito de la lista." };
  const { data, error } = await a.supabase.rpc("create_crew", { p_name: c.name, p_tag: c.tag, p_area: place.area, p_open: c.open, p_country: place.country, p_state: place.state });
  if (error) return { ok: false, error: friendly(error, "No se pudo crear el equipo.") };
  return { ok: true, id: String(data) };
}
