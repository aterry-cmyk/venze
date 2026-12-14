import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type DB = SupabaseClient<Database>;
export const GAME_SELECT = "*, courts(id,name,lat,lng,contact,state,country), home:crews!games_home_crew_fkey(id,name,tag), away:crews!games_away_crew_fkey(id,name,tag), game_players(user_id,side,captain,checked_in_at,paid)";

export async function openGames(supabase: DB, limit = 12) {
  const { data } = await supabase.from("games").select(GAME_SELECT)
    .eq("status", "scheduled").eq("private", false).is("tournament_id", null)
    .gte("starts_at", new Date(Date.now() - 45 * 60000).toISOString())
    .order("starts_at").limit(limit);
  return data ?? [];
}

export async function myGames(supabase: DB, userId: string) {
  const { data } = await supabase.from("game_players").select(`games(${GAME_SELECT})`)
    .eq("user_id", userId).limit(30);
  return (data ?? []).map((r) => r.games).filter((g): g is NonNullable<typeof g> => !!g)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export const STATUS_LABEL: Record<string, string> = {
  scheduled: "Próximo", awaiting: "Votando", confirmed: "Final", played: "Jugado", disputed: "En revisión", cancelled: "Cancelado", expired: "No se jugó",
};

/** Players a game holds (both sides). */
export function capacity(sideSize: number, mode: string) {
  return mode === "training" ? 0 : sideSize * 2;
}

/** The post-game vote opens 15 minutes before the scheduled end (the database checks the same). */
export function voteOpen(startsAt: string, durationMin: number, now = Date.now()) {
  return now >= new Date(startsAt).getTime() + (durationMin - 15) * 60000;
}

/** Is it still upcoming (for lists)? */
export function upcomingSince(minutesAgo = 45) {
  return new Date(Date.now() - minutesAgo * 60000).toISOString();
}

/** Score reports open 10 minutes after kick-off (the database enforces the same rule). */
export function scoreReportsOpen(startsAt: string, now = Date.now()) {
  return now >= new Date(startsAt).getTime() + 10 * 60000;
}
