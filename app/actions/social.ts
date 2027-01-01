"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { result, str } from "./run";
import { sendComment } from "./moderated";
import { actorFor, editProfileAs } from "@/lib/posting";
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
  const r = await editProfileAs(await actorFor(supabase, id), {
    name: str(f, "name"), bio: str(f, "bio"), position: str(f, "position"), foot: str(f, "foot"),
    country: place.country, state: place.state, area: place.area, favClub: str(f, "fav_club"), favNational: str(f, "fav_national"),
  });
  if (!r.ok) return { error: r.error };
  redirect("/me");
}
