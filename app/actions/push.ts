"use server";
import { db } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";
import { friendly } from "@/lib/errors";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Saves this device so it gets the player's notifications. */
export async function savePush(sub: Sub): Promise<{ error?: string }> {
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Ese dispositivo no se pudo registrar." };
  const supabase = await db();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth, p_lang: await getLang(),
  });
  return error ? { error: friendly(error) } : {};
}

export async function removePush(endpoint: string): Promise<void> {
  const supabase = await db();
  await supabase.rpc("remove_push_subscription", { p_endpoint: endpoint });
}
