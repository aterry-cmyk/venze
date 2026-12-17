import { TOUR_COOKIE } from "@/lib/tour";
import Link from "@/components/motion/Go";
import { cookies } from "next/headers";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, Empty, Tile } from "@/components/ui";
import { Wordmark } from "@/components/Logo";
import { loadFeed } from "@/lib/feed";
import { compact } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { Hero, type Slide } from "@/components/motion/Hero";
import { FirstSteps } from "@/components/FirstSteps";
import { PushNudge } from "@/components/AppSetup";
import { Screen } from "@/components/motion/Screen";
import { myGames } from "@/lib/games";
import { capacity, upcomingSince } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import { perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
import { liveCutoff } from "@/lib/events";
import { must } from "@/lib/must";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { courtPhoto, LIVE_PHOTO } from "@/lib/photos";
import { Distance } from "@/components/Distance";

/** Inicio: what matters to you today — your next game, events, open games in your district, first steps. */
export default async function Hoy() {
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const d = me.profile.area, st = me.profile.state;
  const listed = () => supabase.from("games").select("id,mode,starts_at,cost_total,court_id,courts!inner(name,district,state,country,lat,lng),game_players(user_id)")
    .eq("status", "scheduled").eq("private", false).is("tournament_id", null).is("home_crew", null).eq("courts.country", me.profile.country)
    .gte("starts_at", upcomingSince()).order("starts_at").limit(8);
  // your area first, then your state, then anywhere in your country
  const openQ = (d && st ? listed().eq("courts.state", st).eq("courts.district", d) : listed())
    .then(async (r) => (r.data?.length || !st ? r : await listed().eq("courts.state", st)))
    .then(async (r) => (r.data?.length ? r : await listed()));
  const [mine, open, unread, clips, event, results, trending] = await Promise.all([
    myGames(supabase, me.id),
    openQ,
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    supabase.from("tournaments").select("id,name,slug,prize,status,kickoff_at,size,entry,draft_state,tournament_entries(count)").eq("official", true).in("status", ["registration", "bracket"])
      .gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(1).maybeSingle(),
    supabase.from("games").select("winner,courts(name)").in("status", ["confirmed"]).is("tournament_id", null).not("winner", "is", null)
      .order("settled_at", { ascending: false }).limit(8),
    loadFeed(supabase, me.id, { limit: 10, place: d && st ? { state: st, area: d } : undefined }),
  ]);
  const clipsRail = trending.filter((p) => p.kind === "video" || p.kind === "image").slice(0, 8);
  must(open, "open games"); must(event, "events");
  const next = mine.find((g) => ["scheduled", "awaiting"].includes(g.status));
  const openOne = (open.data ?? []).find((g) => !g.game_players.some((p) => p.user_id === me.id));

  // the check-in button only once check-in is open (30 minutes before kick-off)
  // eslint-disable-next-line react-hooks/purity -- a server render: the time is read once per request
  const now = Date.now();
  const soon = (iso: string) => now >= new Date(iso).getTime() - 30 * 60000;
  const slides: Slide[] = [];
  const started = (iso: string) => now >= new Date(iso).getTime();
  if (next) slides.push({ key: "next", href: `/games/${next.id}`,
    kicker: next.status !== "scheduled" ? t("Falta votar el resultado") : started(next.starts_at) ? t("En vivo") : t("Tu próximo partido"),
    title: next.courts?.name ?? t("Partido"), sub: t(modeName(next.mode)), plate: "stadium", prop: "ball", ghost: "PARTIDO",
    countdown: next.status === "scheduled" ? next.starts_at : undefined, cta: next.status === "scheduled" ? (soon(next.starts_at) ? t("Check-in") : t("Ver partido")) : t("Votar"),
    live: next.status === "scheduled" && started(next.starts_at),
    photo: LIVE_PHOTO, badge: { big: next.mode === "training" ? t("Entreno") : next.mode, small: t("Fútbol calle") },
    meta: { players: next.game_players.length, lat: next.courts?.lat, lng: next.courts?.lng, place: t(modeName(next.mode)) } });
  const ev = event.data;
  const drafting = ev?.entry === "draft" && ev.draft_state === "live";
  if (ev?.kickoff_at) slides.push({ key: "event", href: drafting ? `/e/${ev.slug}/draft` : `/championships/${ev.id}`,
    kicker: drafting ? t("El draft está en vivo") : ev.status === "bracket" ? t("Evento oficial · en vivo") : t("Evento oficial de Venze"),
    title: ev.name, sub: `${ev.prize ?? t("Entrada libre")} · ${ev.entry === "draft" ? t("inscríbete solo, te eligen en el draft") : t("{n}/{size} equipos", { n: ev.tournament_entries?.[0]?.count ?? 0, size: ev.size })}`,
    plate: "stadium", prop: "trophy", ghost: ev.entry === "draft" ? "DRAFT" : "COPA", photo: "/photos/night.jpg", badge: { big: ev.entry === "draft" ? "DRAFT" : t("COPA"), small: t("Oficial") },
    countdown: ev.status === "registration" && !drafting ? ev.kickoff_at : undefined,
    cta: drafting ? t("Ver el draft") : ev.status === "registration" ? (ev.entry === "draft" ? t("Inscribirme") : t("Inscribir equipo")) : t("Seguirlo"), live: ev.status === "bracket" || drafting });
  if (openOne) slides.push({ key: "open", href: `/games/${openOne.id}`, kicker: t("Partido abierto · apúntate"), title: openOne.courts?.name ?? t("Cancha"),
    sub: `${t(modeName(openOne.mode))}${perPlayer(openOne.cost_total, capacity(sideSize(openOne.mode), openOne.mode)) ? ` · ${t("{x} c/u", { x: money(perPlayer(openOne.cost_total, capacity(sideSize(openOne.mode), openOne.mode)), me.region) ?? "" })}` : ` · ${t("gratis")}`}`,
    plate: "tunnel", prop: "ball", ghost: "ABIERTA", countdown: openOne.starts_at, cta: t("Me apunto"),
    photo: LIVE_PHOTO, badge: { big: openOne.mode === "training" ? t("Entreno") : openOne.mode, small: t("Fútbol calle") },
    meta: { players: openOne.game_players.length, lat: openOne.courts?.lat, lng: openOne.courts?.lng, place: openOne.courts?.district } });
  if (!next && !openOne) slides.push({ key: "create", href: "/games/new", kicker: d ? t("No hay partidos en {d} todavía", { d }) : t("Aún no hay partidos"), title: t("Organiza el primero"),
    sub: t("Elige la cancha, pon la hora y compártelo por WhatsApp."), plate: "tunnel", prop: "ball", ghost: "A JUGAR", cta: t("Organizar"), photo: "/photos/rooftop.jpg" });

  const steps = [
    { key: "tour", label: t("Mira cómo funciona Venze"), why: t("Dos minutos: partidos, check-in, votos y puntos."), href: "/how", done: (await cookies()).get(TOUR_COOKIE)?.value === "1" },
    { key: "court", label: t("Encuentra tu cancha"), why: t("Pagadas y gratis, cerca de ti."), href: "/nearby", done: !!next || me.stats.games > 0 },
    { key: "game", label: t("Juega tu primer partido"), why: t("Haz check-in en la cancha y vota al final."), href: openOne ? `/games/${openOne.id}` : "/games/new", done: me.stats.games > 0 },
    { key: "crew", label: t("Arma o únete a un equipo"), why: t("Con un enlace de WhatsApp entran todos."), href: "/crew", done: !!me.crew },
    { key: "clip", label: t("Sube tu primer video"), why: t("Un gol en video cuenta en tu perfil."), href: "/post/new", done: (clips.count ?? 0) > 0 },
  ];
  const ticker = (results.data ?? []).map((r) => `${r.courts?.name ?? t("Partido")} · ${r.winner === "draw" ? t("empate") : t("ganó {x}", { x: r.winner === "home" ? "A" : "B" })}`);

  return (
    <Screen>
      <div className="top playtop">
        <Wordmark size={30} tone="silver" />
        <span className="sp" />
        <Link href="/notifications" className="iconbtn" aria-label={t("Notificaciones")}>
          <Icon name="bell" />{!!unread.count && <span className="badge pop">{unread.count}</span>}
        </Link>
        <Link href="/me" aria-label={t("Tu perfil")}><Avatar name={me.profile.display_name} size={42} ring /></Link>
      </div>
      <Hero slides={slides} />
      <PushNudge />

      <div className="row sec-row">
        <span className="sec">{t("Próximos partidos")}</span><span className="sp" />
        <Link href="/nearby?tab=games" className="seeall">{t("Ver todos")} <Icon name="arrow" /></Link>
      </div>
      {(open.data ?? []).length === 0 ? <Empty prop="cleat">{t("No hay partidos abiertos por ahora. Organiza uno y compártelo en tu grupo.")}</Empty> : (
        <div className="stack rise">
          {open.data!.map((g) => {
            const cap = capacity(sideSize(g.mode), g.mode), each = perPlayer(g.cost_total, cap);
            const inIt = g.game_players.some((p) => p.user_id === me.id);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="card gcard">
                <img className="gc-photo" src={courtPhoto(g.court_id)} alt="" loading="lazy" />
                <div className="gc-body">
                  <div className="gc-when ell"><LocalTime iso={g.starts_at} /></div>
                  <div className="gc-name ell">{g.courts?.name}</div>
                  <div className="gc-meta ell"><Distance pin lat={g.courts?.lat} lng={g.courts?.lng} fallback={g.courts?.district} after={<span className="gc-bar">|</span>} />{g.mode === "training" ? t("Entreno") : g.mode}{each ? ` · ${t("{x} c/u", { x: money(each, me.region) ?? "" })}` : ""}</div>
                  <div className="gc-foot"><span className="gc-n"><Icon name="users" size={16} /> {cap ? `${g.game_players.length}/${cap}` : g.game_players.length}</span>
                    <span className={`joinpill${inIt ? " ghost" : ""}`}>{inIt ? t("Dentro") : t("Unirme")}</span></div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <FirstSteps steps={steps} />

      {clipsRail.length > 0 && (
        <>
          <div className="row sec-row">
            <span className="sec">{t("Clips del momento")}</span><span className="sp" />
            <Link href="/feed" className="seeall">{t("Ver todos")} <Icon name="arrow" /></Link>
          </div>
          <div className="rail-x">
            {clipsRail.map((p) => (
              <Link key={p.id} href={`/p/${p.id}`} className="cliptile">
                {p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}
                <span className="p"><Icon name="feed" size={18} /></span>
                <span className="n"><Icon name="heart" size={14} />{compact(p.likes)}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="sec">{t("Competencias")}</div>
      <div className="stack">
        {ev ? (
          <Link href={drafting ? `/e/${ev.slug}/draft` : `/championships/${ev.id}`} className="card cup glow-edge">
            <img src="/brand/trophy.png" alt="" />
            <div className="grow"><div className="ttl">{ev.name}</div><div className="prize">{ev.prize ?? t("Entrada libre")}</div>
              <div className="t12 mut" style={{ marginTop: 2 }}>{ev.status === "bracket" ? t("En juego") : t("Inscripciones abiertas")}</div></div>
            <Icon name="chev" />
          </Link>
        ) : (
          <Tile href="/nearby?tab=events" title={t("Eventos")} sub={t("Oficiales de Venze · con premio")} prop="trophy" h={130} />
        )}
        <Tile href="/ranking" title={t("Ranking")} sub={t("Los que más suman en Venze")} prop="trophy" h={120} />
        <div className="grid2">
          <Tile href="/goals" title={t("Retos")} sub={t("Grábalo · sube de nivel")} prop="ball" h={140} />
          <Tile href={me.stats.platinum ? "/league" : "/path"} title={t("Major League")} sub={me.stats.platinum ? t("Tu temporada") : t("Solo Major · 2028")} h={140}
            locked={!me.stats.platinum} lockLabel="Major" />
        </div>
      </div>
    </Screen>
  );
}
