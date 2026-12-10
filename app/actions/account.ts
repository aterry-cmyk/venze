"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { result, str } from "./run";

/** Ask for the first-game prize once the 1v1 is played and ten friends verified their phone. */
export async function claimReward(): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("claim_first_game_reward");
  revalidatePath("/me");
  return result(error, "¡Listo! El equipo de Venze te contactará para pagarte.");
}

/** After 50 games: ask Venze to show your profile to scouts. */
export async function requestScouting(): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("request_scouting");
  revalidatePath("/me");
  return result(error, "Pedido enviado. El equipo de Venze te contactará.");
}

/** Deletes your photos and videos, then your account. Games others played keep the score, without your name. */
export async function deleteAccount(_: FormState, f: FormData): Promise<FormState> {
  if (str(f, "sure") !== "1") return { error: "Marca la casilla para confirmar." };
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/welcome");
  const bucket = supabase.storage.from("media");
  const top = await bucket.list(data.user.id, { limit: 100 });
  for (const folder of top.data ?? []) {
    const prefix = `${data.user.id}/${folder.name}`;
    const files = await bucket.list(prefix, { limit: 1000 });
    const paths = (files.data ?? []).filter((x) => x.id).map((x) => `${prefix}/${x.name}`);
    if (folder.id) paths.push(prefix); // a file directly in your folder
    if (paths.length) {
      const { error } = await bucket.remove(paths);
      if (error) console.error("media cleanup failed:", error.message);
    }
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return result(error);
  await supabase.auth.signOut();
  redirect("/welcome?deleted=1");
}
