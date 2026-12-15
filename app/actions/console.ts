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
