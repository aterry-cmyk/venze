"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import { AvatarCfg } from "@/lib/avatar";
import { friendly } from "@/lib/errors";

/** Saves the player's block avatar (only their own row: the profiles update policy). */
export async function saveAvatar(raw: unknown): Promise<{ error?: string }> {
  const cfg = AvatarCfg.safeParse(raw);
  if (!cfg.success) return { error: "Ese avatar no se pudo guardar." };
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión otra vez." };
  const { error } = await supabase.from("profiles").update({ avatar_cfg: cfg.data }).eq("id", user.id);
  if (error) return { error: friendly(error) };
  revalidatePath("/", "layout");
  return {};
}
