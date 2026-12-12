// The trophy cabinet. Codes mirror supabase/migrations/0017_rulebook.sql (grant_achievements, close_seasons, cups_for_winners).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type Trophy = Database["public"]["Tables"]["trophies"]["Row"];
type Stat = "games" | "wins" | "mvps" | "organized" | "streaks";

/** Every achievement there is, so locked ones show with their progress. */
export const ACHIEVEMENTS: { code: string; title: string; stat: Stat; goal: number; mark: string }[] = [
  { code: "ach:first-game", title: "Primer partido", stat: "games", goal: 1, mark: "1" },
  { code: "ach:games-10", title: "10 partidos", stat: "games", goal: 10, mark: "10" },
  { code: "ach:games-50", title: "50 partidos", stat: "games", goal: 50, mark: "50" },
  { code: "ach:games-100", title: "100 partidos", stat: "games", goal: 100, mark: "100" },
  { code: "ach:games-250", title: "250 partidos", stat: "games", goal: 250, mark: "250" },
  { code: "ach:wins-10", title: "10 victorias", stat: "wins", goal: 10, mark: "W10" },
  { code: "ach:wins-50", title: "50 victorias", stat: "wins", goal: 50, mark: "W50" },
  { code: "ach:mvp-5", title: "5 veces MVP", stat: "mvps", goal: 5, mark: "MVP" },
  { code: "ach:mvp-25", title: "25 veces MVP", stat: "mvps", goal: 25, mark: "MVP" },
  { code: "ach:organizer-10", title: "Organizador: 10 partidos", stat: "organized", goal: 10, mark: "ORG" },
  { code: "ach:organizer-50", title: "Organizador: 50 partidos", stat: "organized", goal: 50, mark: "ORG" },
  { code: "ach:streak-4", title: "4 semanas en racha", stat: "streaks", goal: 4, mark: "x4" },
];

/** Season medals, best first, with the season XP each needs (Élite = top 10 with 300+). */
export const MEDALS = [
  { metal: "elite", name: "Élite", need: "Top 10" },
  { metal: "diamond", name: "Diamante", need: "3.000 XP" },
  { metal: "gold", name: "Oro", need: "1.800 XP" },
  { metal: "silver", name: "Plata", need: "900 XP" },
  { metal: "bronze", name: "Bronce", need: "300 XP" },
] as const;
export type Metal = (typeof MEDALS)[number]["metal"];

export function metalOf(title: string): Metal {
  const head = title.split("·")[0].trim();
  return MEDALS.find((m) => m.name === head)?.metal ?? "bronze";
}

export async function loadCabinet(supabase: SupabaseClient<Database>, userId: string) {
  const [tro, led] = await Promise.all([
    supabase.from("trophies").select("*").eq("user_id", userId).order("earned_at", { ascending: false }).limit(200),
    supabase.from("points_ledger").select("kind").eq("user_id", userId).in("kind", ["organizer", "streak"]).limit(1000),
  ]);
  if (tro.error) console.error("trophies failed:", tro.error.code, tro.error.message);
  const list = tro.data ?? [];
  const kinds = led.data ?? [];
  return {
    cups: list.filter((x) => x.kind === "cup"),
    medals: list.filter((x) => x.kind === "medal"),
    earned: new Set(list.filter((x) => x.kind === "achievement").map((x) => x.code)),
    organized: kinds.filter((k) => k.kind === "organizer").length,
    streaks: kinds.filter((k) => k.kind === "streak").length,
  };
}
export type Cabinet = Awaited<ReturnType<typeof loadCabinet>>;
