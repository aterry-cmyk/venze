"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { num, result, str } from "./run";

const refresh = () => revalidatePath("/admin", "layout");

/** Staff: suspend a player for some days, with the reason they'll see. */
export async function suspendPlayer(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_suspend", { p_user: str(f, "user"), p_days: num(f, "days"), p_reason: str(f, "reason") });
  refresh();
  return result(error, "Jugador suspendido. Le llegó un aviso con el motivo.");
}

export async function liftSuspension(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_lift_suspension", { p_user: str(f, "user") });
  refresh();
  return result(error, "Suspensión levantada.");
}

/** Staff: add a teammate by username, or take someone off the team. */
export async function addStaff(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_add", { p_handle: str(f, "handle") });
  refresh();
  return result(error, "Agregado al equipo de Venze.");
}

export async function removeStaff(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_remove", { p_user: str(f, "user") });
  refresh();
  return result(error, "Ya no es parte del equipo.");
}

/** Staff: an announcement in everyone's notifications (or one country's). */
export async function sendBroadcast(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("staff_broadcast", {
    p_title: str(f, "title"), p_body: str(f, "body") || null, p_country: str(f, "country") || null, p_link: str(f, "link") || null,
  });
  refresh();
  return error ? result(error) : { ok: `Aviso enviado a ${data ?? 0} jugadores.` };
}

/** Staff: hide a player's post from the feed, or show it again. */
export async function setPostHidden(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const hide = str(f, "hide") === "1";
  const { error } = await supabase.rpc("staff_hide_post", { p: str(f, "post"), h: hide });
  refresh();
  revalidatePath("/feed");
  return result(error, hide ? "Video oculto." : "Video visible otra vez.");
}

/** Staff: paste an API key (or remove it). It is checked with the provider first; a refused key is not saved. */
export async function saveAppKey(_: FormState, f: FormData): Promise<FormState> {
  const { checkKey, isBoxKey } = await import("@/lib/keys");
  const name = str(f, "name"), value = str(f, "value"), remove = f.get("remove") === "1";
  if (!isBoxKey(name)) return { error: "Esa clave no existe." };
  if (!remove && !value) return { error: "Pega la clave primero." };
  const verdict = remove ? "ok" : await checkKey(name, value);
  if (verdict === "bad") return { error: "El proveedor rechazó esta clave. Revisa que esté completa y activa." };
  const supabase = await db();
  const { error } = await supabase.rpc("staff_set_app_key", { p_name: name, p_value: remove ? "" : value });
  refresh();
  if (error) return result(error);
  return { ok: remove ? "Clave quitada." : verdict === "ok" ? "Guardada y funciona." : "Guardada. No se pudo probar ahora; se usará desde ya." };
}
