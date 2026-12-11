"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { localToIso, num, result, str } from "./run";

/** Organizar: a game at a court, with what the court costs and where to send your share. */
export async function createGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const starts = localToIso(f);
  if (!starts) return { error: "Elige el día y la hora." };
  if (!str(f, "court")) return { error: "Elige la cancha." };
  const crew = str(f, "crew") === "1" ? (await supabase.rpc("my_crew")).data : null;
  const away = str(f, "away") || undefined;
  const cost = Number(str(f, "cost").replace(",", "."));
  const { data, error } = await supabase.rpc("create_game", {
    p_mode: str(f, "mode") || "5v5", p_ranked: str(f, "game_type") !== "friendly", p_private: str(f, "visibility") === "invite", p_court: str(f, "court"),
    p_starts_at: starts, p_duration: num(f, "duration") || 60, p_level_min: 0, p_level_max: 100,
    p_home_crew: crew ?? undefined, p_away_crew: crew ? away : undefined, p_notes: str(f, "notes") || undefined,
    p_cost: Number.isFinite(cost) && cost > 0 ? cost : undefined, p_pay_to: str(f, "pay_to") || undefined,
  });
  if (error) return result(error);
  redirect(`/games/${data}`);
}

async function gameRpc(id: string, call: () => PromiseLike<{ error: import("@supabase/supabase-js").PostgrestError | null }>, ok?: string) {
  const { error } = await call();
  revalidatePath(`/games/${id}`);
  return result(error, ok);
}

export async function joinGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  const side = str(f, "side") || "any";
  return gameRpc(id, () => side === "crew" ? supabase.rpc("join_crew_side", { p_game: id }) : supabase.rpc("join_game", { p_game: id, p_side: side }), "¡Estás dentro!");
}
export async function leaveGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("leave_game", { p_game: id }), "Te saliste del partido.");
}
export async function cancelGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("cancel_game", { p_game: id }), "Partido cancelado. Avisamos a todos.");
}
export async function makeTeams(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("make_teams", { p_game: id }), "Equipos armados por nivel.");
}
export async function setPaid(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("set_paid", { p_game: id, p_user: str(f, "user"), p_paid: str(f, "paid") === "1" }));
}
export async function setPayTo(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("set_pay_to", { p_game: id, p_pay_to: str(f, "pay_to") }), "Guardado.");
}
/** Hand the game to another player (the carrier), or back to whoever organized it (empty user). */
export async function setCarrier(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game"); const user = str(f, "user");
  return gameRpc(id, () => supabase.rpc("set_game_carrier", { p_game: id, p_user: user || null }), user ? "Listo: ahora lo lleva otro jugador." : "Vuelves a llevar el partido.");
}
export async function voteResult(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  const { data, error } = await supabase.rpc("vote_result", { p_game: id, p_result: str(f, "result"), p_mvp: str(f, "mvp") || undefined });
  revalidatePath(`/games/${id}`);
  if (error) return result(error);
  return { ok: data === "decided" ? "¡Listo! La mayoría coincide: resultado definido." : "Voto guardado. Falta que vote más gente." };
}
/** Tournament games only: captains report the score. */
export async function reportScore(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  const { data, error } = await supabase.rpc("report_score", {
    p_game: id, p_home: num(f, "home"), p_away: num(f, "away"), p_tiebreak: str(f, "tiebreak") || undefined,
  });
  revalidatePath(`/games/${id}`);
  if (error) return result(error);
  return { ok: data === "confirmed" ? "Confirmado. Los puntos ya están." : data === "disputed" ? "Los reportes no coinciden. Pasa a revisión." : "Enviado. Falta que confirme el otro capitán." };
}
export async function disputeGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("dispute_game", { p_game: id, p_reason: str(f, "reason") }), "Reclamo enviado.");
}
export async function redeem(): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("redeem_participation");
  revalidatePath("/", "layout");
  return error ? result(error) : { ok: `+${data} puntos canjeados.` };
}
export async function sendGameMessage(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data: u } = await supabase.auth.getUser();
  const body = str(f, "body");
  if (!body) return undefined;
  const { error } = await supabase.from("messages").insert({ game_id: str(f, "game"), user_id: u.user!.id, body });
  return result(error);
}
