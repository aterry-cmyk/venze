"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { result, str } from "./run";
import { sendComment } from "./moderated";
import { moderateText } from "@/lib/moderation";
import { placeFrom } from "@/lib/areas/check";

async function uid() { const supabase = await db(); return { supabase, id: (await supabase.auth.getUser()).data.user!.id }; }

/** A comment, read by the moderator before it's written. */
export async function comment(_: FormState, f: FormData): Promise<FormState> {
  const body = str(f, "body");
  if (!body) return undefined;
  const r = await sendComment({ postId: str(f, "post"), body });
  return r.ok ? undefined : { error: r.error };
}
export async function deletePost(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await uid();
  const { data } = await supabase.from("posts").select("media_path").eq("id", str(f, "post")).maybeSingle();
  const { error } = await supabase.from("posts").delete().eq("id", str(f, "post"));
  if (error) return result(error);
  if (data?.media_path) await supabase.storage.from("media").remove([data.media_path]);
  redirect("/me");
}
export async function report(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id } = await uid();
  const { error } = await supabase.from("reports").insert({
    reporter: id, post_id: str(f, "post") || null, user_id: str(f, "user") || null, reason: str(f, "reason") || "Reportado desde la app",
  });
  return result(error, "Gracias. El equipo de Venze lo revisará.");
}
export async function follow(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id } = await uid();
  const target = str(f, "user");
  const { error } = str(f, "on") === "1"
    ? await supabase.from("follows").insert({ follower: id, followee: target })
    : await supabase.from("follows").delete().eq("follower", id).eq("followee", target);
  revalidatePath(`/u/${str(f, "handle")}`);
  return result(error);
}
export async function block(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id } = await uid();
  const { error } = await supabase.from("blocks").insert({ blocker: id, blocked: str(f, "user") });
  await supabase.from("follows").delete().eq("follower", id).eq("followee", str(f, "user"));
  return result(error, "Bloqueado. Ya no verán sus videos ni partidos.");
}
export async function updateProfile(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, id } = await uid();
  const place = placeFrom(f);
  if (!place.ok) return { error: place.error };
  const { data: me } = await supabase.from("profiles").select("is_minor,display_name,bio").eq("id", id).maybeSingle();
  // the name and bio other players see are read by the moderator (only what changed)
  const text = [str(f, "name") !== me?.display_name ? str(f, "name") : "", str(f, "bio") !== (me?.bio ?? "") ? str(f, "bio") : ""].filter(Boolean).join("\n");
  if (text) {
    const m = await moderateText(supabase, id, text, { kind: "profile", minors: !!me?.is_minor });
    if (!m.ok) return { error: m.error };
  }
  const { error } = await supabase.from("profiles").update({
    display_name: str(f, "name"), position: str(f, "position") || null, foot: str(f, "foot") || null,
    area: place.area, country: place.country, state: place.state, bio: str(f, "bio") || null,
  }).eq("id", id);
  if (error) return result(error);
  const { error: e2 } = await supabase.rpc("set_fav_teams", { p_club: str(f, "fav_club") || null, p_national: str(f, "fav_national") || null });
  if (e2) return result(e2);
  redirect("/me");
}
