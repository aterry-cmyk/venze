import { getMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { isCountry } from "@/lib/areas/countries";
import { csvRow } from "@/lib/csv";

const MAX = 5000;

/** Staff: the player list as a CSV file (no emails, phones or birth dates). Every export is written to the audit log. */
export async function GET(req: Request) {
  const me = await getMe();
  if (!me?.staff) return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const c = url.searchParams.get("c");
  const country = isCountry(c) ? c : "";
  const supabase = await db();
  let q = supabase.from("profiles")
    .select("handle,display_name,country,state,area,position,is_minor,created_at,player_stats!inner(level,points,games,wins,mvps,fair_play,verified,suspended_until)")
    .order("created_at", { ascending: true }).limit(MAX);
  if (country) q = q.eq("country", country);
  const { data, error } = await q;
  if (error) {
    console.error("player export failed:", error.code, error.message);
    return new Response("Export failed", { status: 500 });
  }
  const now = new Date().toISOString();
  const head = ["usuario", "nombre", "pais", "region", "zona", "posicion", "menor", "nivel", "puntos", "partidos", "ganados", "mvp", "fair_play", "verificado", "suspendido", "se_unio"];
  const rows = (data ?? []).map((p) => {
    const s = p.player_stats;
    return csvRow([p.handle, p.display_name, p.country, p.state, p.area, p.position, p.is_minor ? "si" : "no", s?.level, s?.points, s?.games, s?.wins, s?.mvps, s?.fair_play,
      s?.verified ? "si" : "no", s?.suspended_until && s.suspended_until > now ? "si" : "no", p.created_at.slice(0, 10)]);
  });
  await supabase.rpc("staff_note_export", { p_rows: rows.length, p_filter: country });
  const body = "﻿" + [csvRow(head), ...rows].join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="venze-jugadores${country ? `-${country}` : ""}-${now.slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
