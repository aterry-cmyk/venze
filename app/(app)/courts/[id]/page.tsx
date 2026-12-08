import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { Crest, Empty, Top } from "@/components/ui";
import { LocalTime } from "@/components/LocalTime";
import { GAME_SELECT } from "@/lib/games";
import { modeName } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";

export default async function Court({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await db();
  const { data: c } = await supabase.from("courts").select("*, zones(id,name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [games, control] = await Promise.all([
    supabase.from("games").select(GAME_SELECT).eq("court_id", id).in("status", ["scheduled", "awaiting"]).order("starts_at").limit(20),
    c.zone_id ? supabase.from("zone_control").select("share,wins,crew_id").eq("zone_id", c.zone_id).order("share", { ascending: false }).limit(3) : Promise.resolve({ data: [] }),
  ]);
  const crewIds = (control.data ?? []).map((z) => z.crew_id).filter((x): x is string => !!x);
  const crews = crewIds.length ? (await supabase.from("crews").select("id,name,tag").in("id", crewIds)).data ?? [] : [];
  return (
    <Screen>
      <Top title="COURT" back="/nearby" />
      <div className="card tier pad">
        <div className="h" style={{ fontSize: 30 }}>{c.name}</div>
        <div className="t13 mut mt8">{c.surface[0].toUpperCase() + c.surface.slice(1)}{c.lit ? " · Lit" : ""}{c.zones ? ` · ${c.zones.name} zone` : ""}</div>
        <div className="grid2 mt12">
          <Link href={`/games/new?court=${id}`} className="btn pri">Create game</Link>
          <a className="btn sec" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">Directions</a>
        </div>
      </div>
      {crews.length > 0 && (
        <>
          <div className="sec">Who holds this zone</div>
          <div className="card list">
            {(control.data ?? []).map((z) => { const cr = crews.find((x) => x.id === z.crew_id); return cr && (
              <Link key={cr.id} href={`/crews/${cr.id}`} className="li"><Crest tag={cr.tag} size={36} /><span className="b t15" style={{ flex: 1 }}>{cr.name}</span><span className="h acc" style={{ fontSize: 22 }}>{z.share}%</span></Link>
            ); })}
          </div>
        </>
      )}
      <div className="sec">Games here</div>
      {(games.data ?? []).length === 0 ? <Empty>No games scheduled here. Start one.</Empty> : (
        <div className="card list">
          {games.data!.map((g) => (
            <Link key={g.id} href={`/games/${g.id}`} className="li">
              <span className="crest alt" style={{ width: 44, height: 44, fontSize: 13 }}>{modeName(g.mode)}</span>
              <div style={{ flex: 1 }}><div className="b t15">{g.home?.name ?? "Open game"}{g.away ? ` vs ${g.away.name}` : ""}</div><div className="t12 mut"><LocalTime iso={g.starts_at} /> · {g.game_players.length} in</div></div>
            </Link>
          ))}
        </div>
      )}
    </Screen>
  );
}
