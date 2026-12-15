"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { localToIso, num, result, str } from "./run";

export async function reviewGoal(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("review_goal", { p_sub: str(f, "sub"), p_approve: str(f, "approve") === "1", p_note: str(f, "note") || undefined });
  revalidatePath("/review");
  return error ? result(error) : { ok: data === "approved" ? "Aprobado: puntos enviados." : data === "rejected" ? "No aprobado." : "Voto contado." };
}
export async function acceptPlatinum(): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("accept_platinum");
  if (error) return result(error);
  redirect("/league");
}
export async function createTournament(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("create_tournament", {
    p_name: str(f, "name"), p_mode: str(f, "mode"), p_format: str(f, "format"), p_size: num(f, "size"),
    p_court: str(f, "court"), p_starts_on: str(f, "date"),
  });
  if (error) return result(error);
  redirect(`/championships/${data}`);
}
export async function enterTournament(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("enter_tournament", { p_t: str(f, "t") });
  revalidatePath(`/championships/${str(f, "t")}`);
  return result(error, "Tu equipo está inscrito.");
}
export async function startTournament(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const k = localToIso(f);
  if (!k) return { error: "Elige el primer día y la hora." };
  const { error } = await supabase.rpc("start_tournament", { p_t: str(f, "t"), p_first_kickoff: k });
  revalidatePath(`/championships/${str(f, "t")}`);
  return result(error, "Llaves sorteadas. Los partidos están programados.");
}
export async function staffAction(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const a = str(f, "a");
  const { error } =
    a === "resolve" ? await supabase.rpc("resolve_dispute", { p_game: str(f, "game"), h: num(f, "home"), a: num(f, "away"), tb: str(f, "tb") || undefined }) :
    a === "hide" ? await supabase.rpc("staff_hide_post", { p: str(f, "post"), h: true }) :
    a === "close" ? await supabase.rpc("staff_close_report", { p_report: str(f, "report"), p_show: str(f, "show") === "1" }) :
    a === "verify" ? await supabase.rpc("staff_set_verified", { u: str(f, "user"), v: str(f, "v") === "1" }) :
    a === "invite" ? await supabase.rpc("staff_invite_platinum", { u: str(f, "user") }) :
    { error: null };
  revalidatePath("/admin", "layout");
  return result(error, "Listo.");
}
