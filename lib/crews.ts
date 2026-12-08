import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/** Record and zones for a crew, from confirmed games only. */
export async function crewRecord(supabase: SupabaseClient<Database>, crewId: string) {
  const [games, zones] = await Promise.all([
    supabase.from("games").select("home_crew,away_crew,home_score,away_score,tiebreak").eq("status", "confirmed").eq("ranked", true)
      .or(`home_crew.eq.${crewId},away_crew.eq.${crewId}`).limit(1000),
    supabase.from("zone_control").select("zone_id,share,wins").eq("crew_id", crewId).order("share", { ascending: false }),
  ]);
  let w = 0, d = 0, l = 0;
  for (const g of games.data ?? []) {
    const home = g.home_crew === crewId;
    const diff = (g.home_score ?? 0) - (g.away_score ?? 0);
    const r = diff > 0 ? "home" : diff < 0 ? "away" : g.tiebreak ?? "draw";
    if (r === "draw") d++; else if ((r === "home") === home) w++; else l++;
  }
  const zoneIds = (zones.data ?? []).map((z) => z.zone_id).filter((x): x is string => !!x);
  const names = zoneIds.length ? (await supabase.from("zones").select("id,name").in("id", zoneIds)).data ?? [] : [];
  return {
    w, d, l,
    zones: (zones.data ?? []).map((z) => ({ ...z, name: names.find((n) => n.id === z.zone_id)?.name ?? "Zone" })),
  };
}
