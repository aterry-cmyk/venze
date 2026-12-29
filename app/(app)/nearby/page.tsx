import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Tile, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { CourtsExplorer } from "@/components/CourtsExplorer";
import { DistrictPicker } from "@/components/DistrictPicker";
import { LocalTime } from "@/components/LocalTime";
import { Screen } from "@/components/motion/Screen";
import { SegNav } from "@/components/SegNav";
import { perPlayer } from "@/lib/districts";
import { money, regionOf } from "@/lib/region";
import { centerOf, stateOf } from "@/lib/areas";
import { isCountry } from "@/lib/areas/countries";
import { capacity, upcomingSince } from "@/lib/games";
import { liveCutoff } from "@/lib/events";
import { modeName, sideSize } from "@/lib/tiers";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

type Tab = "courts" | "games" | "events";

/** Cerca: the courts in your area (paid and free), the games being organized, and official events.
 *  The area filter is country → state → city (?c=&s=&d=); it starts on the player's own place. */
export default async function Nearby({ searchParams }: { searchParams: Promise<{ c?: string; s?: string; d?: string; tab?: string; kind?: string }> }) {
  const q = await searchParams;
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const fromUrl = q.c !== undefined;
  const c = fromUrl ? (isCountry(q.c) ? q.c : "") : me.profile.country;
  const s = fromUrl ? (c && stateOf(c, q.s) ? q.s! : "") : me.profile.state ?? "";
  const d = fromUrl ? (s ? (q.d ?? "").slice(0, 60) : "") : me.profile.area ?? "";
  const placeQs = `&c=${c || "all"}${s ? `&s=${s}` : ""}${d ? `&d=${encodeURIComponent(d)}` : ""}`;
  const tab: Tab = q.tab === "games" ? "games" : q.tab === "events" ? "events" : "courts";
  const kind = q.kind === "paid" || q.kind === "free" ? q.kind : "all";
  const href = (x: Tab, k = kind) => `/nearby?tab=${x}${placeQs}${k !== "all" && x === "courts" ? `&kind=${k}` : ""}`;

  const center = (c ? centerOf(c, s, d) : null) ?? regionOf(c || me.profile.country).center;
  // a district: all its courts; a whole state or country: the 200 nearest its centre
  const near = tab === "courts" && !d ? await supabase.rpc("nearby_courts", { p_lat: center.lat, p_lng: center.lng, p_km: s ? 12 : 25 }) : null;
  let courtsQ = supabase.from("courts").select("id,name,lat,lng,kind,surface,price_hour,district,state,country,verified,sizes,games(count)")
    .eq("games.status", "scheduled").limit(800);
  if (c) courtsQ = courtsQ.eq("country", c);
  if (s) courtsQ = courtsQ.eq("state", s);
  if (d) courtsQ = courtsQ.eq("district", d);
  else if (near?.data) courtsQ = courtsQ.in("id", near.data.map((x) => x.id));
  if (kind !== "all") courtsQ = courtsQ.eq("kind", kind);
  let gamesQ = supabase.from("games").select("id,mode,starts_at,cost_total,court_id,country,courts!inner(name,district,state,country),game_players(user_id)")
    .eq("status", "scheduled").eq("private", false).is("tournament_id", null).is("home_crew", null).gte("starts_at", upcomingSince()).order("starts_at").limit(40);
  if (c) gamesQ = gamesQ.eq("courts.country", c);
  if (s) gamesQ = gamesQ.eq("courts.state", s);
  if (d) gamesQ = gamesQ.eq("courts.district", d);
  const [courts, games, events] = await Promise.all([
    tab === "courts" ? courtsQ : Promise.resolve({ data: [], error: null }),
    tab === "games" ? gamesQ : Promise.resolve({ data: [], error: null }),
    tab === "events" ? supabase.from("tournaments").select("id,name,prize,status,kickoff_at,size,entry,tournament_entries(count)").eq("official", true)
      .in("status", ["registration", "bracket"]).gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(10) : Promise.resolve({ data: [], error: null }),
  ]);
  must(courts, "courts"); must(games, "games"); must(events, "events");
  const km = (lat: number, lng: number) => {
    const p = Math.PI / 180, x = (lng - center.lng) * p * Math.cos(((lat + center.lat) / 2) * p), y = (lat - center.lat) * p;
    return 6371 * Math.hypot(x, y);
  };
  // nearest first; within the same distance band, confirmed courts and courts with games come first
  const list = (courts.data ?? []).map((x) => ({ ...x, km: km(x.lat, x.lng) }))
    .sort((a, b) => (a.km - b.km) || Number(b.verified) - Number(a.verified));

  return (
    <Screen>
      <Top title={t("PARTIDOS")} right={<Link href={`/courts/new${c && s ? `?c=${c}&s=${s}${d ? `&d=${encodeURIComponent(d)}` : ""}` : ""}`} className="iconbtn glass dark" aria-label={t("Agregar cancha")}><Icon name="plus" /></Link>} />
      <DistrictPicker value={{ country: isCountry(c) ? c : undefined, state: s, area: d }} base={`/nearby?tab=${tab}${kind !== "all" && tab === "courts" ? `&kind=${kind}` : ""}`} />
      <SegNav className="mt12" label={t("Ver")} items={[
        { href: href("courts"), label: t("Canchas"), on: tab === "courts" },
        { href: href("games"), label: t("Partidos"), on: tab === "games" },
        { href: href("events"), label: t("Eventos"), on: tab === "events" },
      ]} />

      {tab === "courts" && (
        <>
          <div className="chips mt12">
            <Link href={href("courts", "all")} className={`chip${kind === "all" ? " on" : ""}`}>{t("Todas")}</Link>
            <Link href={href("courts", "paid")} className={`chip${kind === "paid" ? " on" : ""}`}>{t("Pagadas")}</Link>
            <Link href={href("courts", "free")} className={`chip${kind === "free" ? " on" : ""}`}>{t("Gratis")}</Link>
          </div>
          <div className="mt12"><CourtsExplorer center={center} courts={list.map((x) => ({
            id: x.id, name: x.name, lat: x.lat, lng: x.lng, kind: x.kind, surface: x.surface, district: x.district, verified: x.verified,
            price: x.price_hour ? money(x.price_hour, regionOf(x.country)) : null, games: x.games?.[0]?.count ?? 0, km: x.km,
          }))} /></div>
          <div className="sec">{d ? t(list.length === 1 ? "{n} cancha en {d}" : "{n} canchas en {d}", { n: list.length, d }) : t(list.length === 1 ? "{n} cancha" : "{n} canchas", { n: list.length })}</div>
          {list.length === 0 ? (
            <Empty>{d ? t("Aún no hay canchas en {d}.", { d }) : t("Aún no hay canchas.")} {t("¿Conoces una?")} <Link href={`/courts/new${c && s ? `?c=${c}&s=${s}${d ? `&d=${encodeURIComponent(d)}` : ""}` : ""}`} className="acc b">{t("Agrégala")}</Link></Empty>
          ) : (
            <div className="card list">
              {list.slice(0, 80).map((c) => (
                <Link key={c.id} href={`/courts/${c.id}`} className="li">
                  <span className={`pin ${c.kind === "paid" ? "paid" : "free"}`} style={{ flex: "none" }} aria-hidden>{(c.games?.[0]?.count ?? 0) || ""}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="b t15 ell">{c.name}</div>
                    <div className="t12 mut ell">{c.district ?? t("Sin zona")}{c.sizes?.length ? ` · ${c.sizes.map((s) => s.replace("v", " vs ")).join(", ")}` : ""}{c.verified ? ` · ${t("confirmada")}` : ""}</div>
                  </div>
                  <span className={`kind ${c.kind}`}>{c.kind === "paid" ? (c.price_hour ? `${money(c.price_hour, regionOf(c.country))}/h` : t("Pagada")) : t("Gratis")}</span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "games" && (
        <>
          <Link href="/games/new" className="btn pri mt16">{t("Organizar un partido")}</Link>
          <div className="sec">{d ? t("Partidos abiertos en {d}", { d }) : t("Partidos abiertos")}</div>
          {(games.data ?? []).length === 0 ? <Empty prop="cleat">{d ? t("No hay partidos abiertos en {d} por ahora. Organiza el primero y comparte el enlace por WhatsApp.", { d }) : t("No hay partidos abiertos por ahora. Organiza el primero y comparte el enlace por WhatsApp.")}</Empty> : (
            <div className="card list">
              {games.data!.map((g) => {
                const cap = capacity(sideSize(g.mode), g.mode), n = g.game_players.length, each = perPlayer(g.cost_total, cap);
                return (
                  <Link key={g.id} href={`/games/${g.id}`} className="li">
                    <span className="crest alt" style={{ width: 46, height: 46, fontSize: 12 }}>{t(modeName(g.mode)).replace(" vs ", "v")}</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="b t15 ell">{g.courts?.name}</div>
                      <div className="t12 mut"><LocalTime iso={g.starts_at} />{cap ? ` · ${n}/${cap}` : ""}</div>
                    </div>
                    {each ? <span className="kind paid">{t("{x} c/u", { x: money(each, regionOf(g.country)) ?? "" })}</span> : <span className="kind free">{t("Gratis")}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "events" && (
        <>
          <div className="sec">{t("Eventos oficiales de Venze")}</div>
          {(events.data ?? []).length === 0 ? <Empty prop="trophy">{t("No hay eventos próximos. Te avisamos cuando abra el siguiente.")}</Empty> : (
            <div className="stack">
              {events.data!.map((ev) => (
                <Tile key={ev.id} href={`/championships/${ev.id}`} title={ev.name} prop="trophy" ghost="VENZE" h={150}
                  sub={`${ev.prize ?? t("Oficial")} · ${ev.entry === "draft" ? t("inscripción individual") : t("{n}/{size} equipos", { n: ev.tournament_entries?.[0]?.count ?? 0, size: ev.size })}`} />
              ))}
            </div>
          )}
          <Link href="/championships" className="btn sec mt16">{t("Todos los torneos")}</Link>
        </>
      )}
    </Screen>
  );
}
