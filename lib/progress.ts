import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/** Showing up when you said you would: games played out of games played + no-shows. */
export function reliability(games: number, noShows: number) {
  const total = games + noShows;
  return total === 0 ? null : Math.round((games / total) * 100);
}

export type Result = "W" | "D" | "L";
/** Current streak from the newest result back: "3 ganados seguidos". */
export function streak(results: Result[]) {
  if (!results.length) return null;
  const first = results[0];
  let n = 0;
  while (n < results.length && results[n] === first) n++;
  return { kind: first, n };
}

/** A player's last results in pichangas that had a majority result, newest first, plus goals proven by video. */
export async function recentForm(supabase: SupabaseClient<Database>, userId: string) {
  const [played, goals] = await Promise.all([
    supabase.from("game_players").select("side,games!inner(winner,status,starts_at,tournament_id)").eq("user_id", userId)
      .not("checked_in_at", "is", null).not("games.winner", "is", null).order("joined_at", { ascending: false }).limit(10),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_goal", true),
  ]);
  const results: Result[] = (played.data ?? [])
    .filter((r) => r.games && r.side !== "scorekeeper")
    .sort((a, b) => b.games!.starts_at.localeCompare(a.games!.starts_at))
    .map((r) => (r.games!.winner === "draw" ? "D" : r.games!.winner === r.side ? "W" : "L"));
  return { results, goals: goals.count ?? 0 };
}
