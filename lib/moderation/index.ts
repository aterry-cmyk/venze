// The moderation step every player-written thing goes through on the server, before it's written.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { checkText, type TextKind } from "./text";
import { checkImages } from "./images";
import { BLOCKED_MESSAGE, type Category } from "./rules";
import { payload, sign } from "./sign";
import { appKey } from "../keys";

type DB = SupabaseClient<Database>;
type LogKind = "message" | "comment" | "post" | "profile" | "team";

/** Record what the AI stopped, for staff (signed: players can't write this log themselves). */
export async function logModeration(supabase: DB, userId: string, kind: LogKind, action: "blocked" | "held", category: string, excerpt: string, note: string | null) {
  const ex = excerpt.slice(0, 300), n = note?.slice(0, 300) ?? null;
  const sig = sign(userId, payload.log(kind, action, category, ex, n));
  if (!sig) return;
  const { error } = await supabase.rpc("log_moderation", { p_kind: kind, p_action: action, p_category: category, p_excerpt: ex, p_note: n ?? "", p_sig: sig });
  if (error) console.error("moderation log failed:", error.code, error.message);
}

/** Text a player wrote: allowed (with the signature for the database), or blocked with a message for them. */
export async function moderateText(supabase: DB, userId: string, text: string, opts: { kind: TextKind; minors: boolean }):
  Promise<{ ok: true } | { ok: false; error: string; category: Category }> {
  const r = await checkText(text, opts);
  if (r.ok) return { ok: true };
  await logModeration(supabase, userId, opts.kind === "caption" ? "post" : opts.kind, "blocked", r.category, text, r.note);
  return { ok: false, error: BLOCKED_MESSAGE[r.category], category: r.category };
}

const FRAME = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
/** Frames the phone took from a video before uploading it: at most 4, each a small image. */
export function cleanFrames(frames: unknown): string[] {
  if (!Array.isArray(frames)) return [];
  return frames.filter((f): f is string => typeof f === "string" && f.length < 600_000 && FRAME.test(f)).slice(0, 4);
}

/** A photo or video: shown, or held for staff. A video with no frames to look at is held, never waved through. */
export async function moderateMedia(supabase: DB, mediaPath: string, kind: "image" | "video", frames: string[]):
  Promise<{ hold: false } | { hold: true; reason: string }> {
  if (!(await appKey("OPENAI_API_KEY"))) return { hold: false };
  let images = frames;
  if (kind === "image") {
    const { data, error } = await supabase.storage.from("media").createSignedUrl(mediaPath, 300);
    if (error || !data) { console.error("moderation: no signed url", error?.message); return { hold: true, reason: "IA: no se pudo revisar la foto" }; }
    images = [data.signedUrl];
  }
  if (images.length === 0) return { hold: true, reason: "IA: el video llegó sin imágenes para revisar" };
  const r = await checkImages(images);
  if (r.ok) return { hold: false };
  return { hold: true, reason: `IA: ${r.categories.join(", ")}` };
}
