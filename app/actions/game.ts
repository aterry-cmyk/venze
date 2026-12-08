"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { num, result, str } from "./run";

export async function createGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const date = str(f, "date"), time = str(f, "time"), tz = num(f, "tz");
  if (!date || !time) return { error: "Pick a day and time." };
  // the browser sends its UTC offset so the time is the player's local time
  const starts = new Date(`${date}T${time}:00Z`);
  starts.setMinutes(starts.getMinutes() + (Number.isFinite(tz) ? tz : 0));
  const crew = str(f, "crew") === "1" ? (await supabase.rpc("my_crew")).data : null;
  const away = str(f, "away") || undefined;
  const { data, error } = await supabase.rpc("create_game", {
    p_mode: str(f, "mode"), p_ranked: str(f, "ranked") !== "0", p_court: str(f, "court"),
    p_starts_at: starts.toISOString(), p_duration: num(f, "duration") || 60,
    p_level_min: num(f, "lmin") || 0, p_level_max: num(f, "lmax") || 100,
    p_home_crew: crew ?? undefined, p_away_crew: crew ? away : undefined, p_notes: str(f, "notes") || undefined,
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
  const crewSide = str(f, "side") === "crew";
  return gameRpc(id, () => crewSide ? supabase.rpc("join_crew_side", { p_game: id }) : supabase.rpc("join_game", { p_game: id, p_side: str(f, "side") }), "You're in.");
}
export async function leaveGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("leave_game", { p_game: id }));
}
export async function cancelGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("cancel_game", { p_game: id }));
}
export async function reportScore(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  const { data, error } = await supabase.rpc("report_score", {
    p_game: id, p_home: num(f, "home"), p_away: num(f, "away"), p_tiebreak: str(f, "tiebreak") || undefined,
  });
  revalidatePath(`/games/${id}`);
  if (error) return result(error);
  return { ok: data === "confirmed" ? "Confirmed. Points are in." : data === "disputed" ? "The reports don't match. It goes to review." : "Sent. Waiting for the other captain." };
}
export async function disputeGame(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db(); const id = str(f, "game");
  return gameRpc(id, () => supabase.rpc("dispute_game", { p_game: id, p_reason: str(f, "reason") }), "Dispute sent.");
}
export async function redeem(): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("redeem_participation");
  revalidatePath("/", "layout");
  return error ? result(error) : { ok: `+${data} points redeemed.` };
}
export async function sendGameMessage(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data: u } = await supabase.auth.getUser();
  const body = str(f, "body");
  if (!body) return undefined;
  const { error } = await supabase.from("messages").insert({ game_id: str(f, "game"), user_id: u.user!.id, body });
  return result(error);
}
