import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Tile, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { CourtsMap } from "@/components/Map";
import { DistrictPicker } from "@/components/DistrictPicker";
import { LocalTime } from "@/components/LocalTime";
import { Screen } from "@/components/motion/Screen";
import {district, isDistrict, perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
import { capacity, upcomingSince } from "@/lib/games";
import { liveCutoff } from "@/lib/events";
import { modeName, sideSize } from "@/lib/tiers";
import { must } from "@/lib/must";

type Tab = "courts" | "games" | "events";

/** Cerca: the courts in your district (paid and free), the games being organized, and official events. */
export default async function Nearby({ searchParams }: { searchParams: Promise<{ d?: string; tab?: string; kind?: string }> }) {
  const q = await searchParams;
  const me = await requireMe();
  const supabase = await db();
  const d = q.d !== undefined ? (isDistrict(q.d) ? q.d : "") : isDistrict(me.profile.area) ? me.profile.area : "";
  const tab: Tab = q.tab === "games" ? "games" : q.tab === "events" ? "events" : "courts";
  const kind = q.kind === "paid" || q.kind === "free" ? q.kind : "all";
  const href = (t: Tab, k = kind) => `/nearby?tab=${t}${d ? `&d=${encodeURIComponent(d)}` : ""}${k !== "all" && t === "courts" ? `&kind=${k}` : ""}`;

  let courtsQ = supabase.from("courts").select("id,name,lat,lng,kind,price_hour,district,verified,sizes,games(count)")
    .eq("games.status", "scheduled").order("verified", { ascending: false }).order("name").limit(200);
  if (d) courtsQ = courtsQ.eq("district", d);
  if (kind !== "all") courtsQ = courtsQ.eq("kind", kind);
  let gamesQ = supabase.from("games").select("id,mode,starts_at,cost_total,court_id,courts!inner(name,district),game_players(user_id)")
    .eq("status", "scheduled").is("tournament_id", null).is("home_crew", null).gte("starts_at", upcomingSince()).order("starts_at").limit(40);
  if (d) gamesQ = gamesQ.eq("courts.district", d);
  const [courts, games, events] = await Promise.all([
    tab === "courts" ? courtsQ : Promise.resolve({ data: [], error: null }),
    tab === "games" ? gamesQ : Promise.resolve({ data: [], error: null }),
    tab === "events" ? supabase.from("tournaments").select("id,name,prize,status,kickoff_at,size,entry,tournament_entries(count)").eq("official", true)
      .in("status", ["registration", "bracket"]).gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(10) : Promise.resolve({ data: [], error: null }),
  ]);
  must(courts, "courts"); must(games, "games"); must(events, "events");
  const center = district(d) ?? undefined;
  const list = courts.data ?? [];

  return (
    <Screen>
      <Top title="PARTIDOS" right={<Link href={`/courts/new${d ? `?d=${encodeURIComponent(d)}` : ""}`} className="iconbtn glass dark" aria-label="Agregar cancha"><Icon name="plus" /></Link>} />
      <DistrictPicker value={d} base={href(tab)} />
      <nav className="tabs-seg mt12" aria-label="Ver">
        <Link href={href("courts")} className={tab === "courts" ? "on" : ""}>Canchas</Link>
        <Link href={href("games")} className={tab === "games" ? "on" : ""}>Partidos</Link>
        <Link href={href("events")} className={tab === "events" ? "on" : ""}>Eventos</Link>
      </nav>

      {tab === "courts" && (
        <>
          <div className="chips mt12">
            <Link href={href("courts", "all")} className={`chip${kind === "all" ? " on" : ""}`}>Todas</Link>
            <Link href={href("courts", "paid")} className={`chip${kind === "paid" ? " on" : ""}`}>Pagadas</Link>
            <Link href={href("courts", "free")} className={`chip${kind === "free" ? " on" : ""}`}>Gratis</Link>
          </div>
          <div className="mt12"><CourtsMap courts={list.map((c) => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, kind: c.kind, upcoming: c.games?.[0]?.count ?? 0 }))} center={center ?? undefined} /></div>
          <div className="sec">{list.length} {list.length === 1 ? "cancha" : "canchas"}{d ? ` en ${d}` : ""}</div>
          {list.length === 0 ? (
            <Empty>Aún no hay canchas{d ? ` en ${d}` : ""}. ¿Conoces una? <Link href={`/courts/new${d ? `?d=${encodeURIComponent(d)}` : ""}`} className="acc b">Agrégala</Link></Empty>
          ) : (
            <div className="card list">
              {list.map((c) => (
                <Link key={c.id} href={`/courts/${c.id}`} className="li">
                  <span className={`pin ${c.kind === "paid" ? "paid" : "free"}`} style={{ flex: "none" }} aria-hidden>{(c.games?.[0]?.count ?? 0) || ""}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="b t15 ell">{c.name}</div>
                    <div className="t12 mut ell">{c.district ?? "Sin zona"}{c.sizes?.length ? ` · ${c.sizes.map((s) => s.replace("v", " vs ")).join(", ")}` : ""}{c.verified ? " · confirmada" : ""}</div>
                  </div>
                  <span className={`kind ${c.kind}`}>{c.kind === "paid" ? (c.price_hour ? `${money(c.price_hour)}/h` : "Pagada") : "Gratis"}</span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "games" && (
        <>
          <Link href="/games/new" className="btn pri mt16">Organizar un partido</Link>
          <div className="sec">Partidos abiertos{d ? ` en ${d}` : ""}</div>
          {(games.data ?? []).length === 0 ? <Empty>No hay partidos abiertos{d ? ` en ${d}` : ""} por ahora. Organiza el primero y comparte el enlace por WhatsApp.</Empty> : (
            <div className="card list">
              {games.data!.map((g) => {
                const cap = capacity(sideSize(g.mode), g.mode), n = g.game_players.length, each = perPlayer(g.cost_total, cap);
                return (
                  <Link key={g.id} href={`/games/${g.id}`} className="li">
                    <span className="crest alt" style={{ width: 46, height: 46, fontSize: 12 }}>{modeName(g.mode).replace(" vs ", "v")}</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="b t15 ell">{g.courts?.name}</div>
                      <div className="t12 mut"><LocalTime iso={g.starts_at} />{cap ? ` · ${n}/${cap}` : ""}</div>
                    </div>
                    {each ? <span className="kind paid">{money(each)} c/u</span> : <span className="kind free">Gratis</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "events" && (
        <>
          <div className="sec">Eventos oficiales de Venze</div>
          {(events.data ?? []).length === 0 ? <Empty>No hay eventos próximos. Te avisamos cuando abra el siguiente.</Empty> : (
            <div className="stack">
              {events.data!.map((t) => (
                <Tile key={t.id} href={`/championships/${t.id}`} title={t.name} prop="trophy" ghost="VENZE" h={150}
                  sub={`${t.prize ?? "Oficial"} · ${t.entry === "draft" ? "inscripción individual" : `${t.tournament_entries?.[0]?.count ?? 0}/${t.size} equipos`}`} />
              ))}
            </div>
          )}
          <Link href="/championships" className="btn sec mt16">Todos los torneos</Link>
        </>
      )}
    </Screen>
  );
}
