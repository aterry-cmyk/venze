import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type DB = SupabaseClient<Database>;
export const GAME_SELECT = "*, courts(id,name,lat,lng), home:crews!games_home_crew_fkey(id,name,tag), away:crews!games_away_crew_fkey(id,name,tag), game_players(user_id,side,captain,checked_in_at)";

export async function openGames(supabase: DB, limit = 12) {
  const { data } = await supabase.from("games").select(GAME_SELECT)
    .eq("status", "scheduled").is("tournament_id", null)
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
  scheduled: "Upcoming", awaiting: "Waiting for confirmation", confirmed: "Final", disputed: "In review", cancelled: "Cancelled", expired: "Not played",
};

/** Score reports open 10 minutes after kick-off (the database enforces the same rule). */
export function scoreReportsOpen(startsAt: string, now = Date.now()) {
  return now >= new Date(startsAt).getTime() + 10 * 60000;
}
