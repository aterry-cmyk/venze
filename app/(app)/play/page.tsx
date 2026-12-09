import Link from "@/components/motion/Go";
import { cookies } from "next/headers";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT, Empty, Lvl, Tile } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { Hero, type Slide } from "@/components/motion/Hero";
import { FirstSteps } from "@/components/FirstSteps";
import { Screen } from "@/components/motion/Screen";
import { myGames } from "@/lib/games";
import { capacity, upcomingSince } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import {isDistrict, perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
import { liveCutoff } from "@/lib/events";
import { must } from "@/lib/must";

/** Hoy: what matters to you today — your next game, events, open games in your district, first steps. */
export default async function Hoy() {
  const me = await requireMe();
  const supabase = await db();
  const d = isDistrict(me.profile.area) ? me.profile.area : null;
  let openQ = supabase.from("games").select("id,mode,starts_at,cost_total,courts!inner(name,district),game_players(user_id)")
    .eq("status", "scheduled").is("tournament_id", null).is("home_crew", null).gte("starts_at", upcomingSince()).order("starts_at").limit(8);
  if (d) openQ = openQ.eq("courts.district", d);
  const [mine, open, unread, clips, event, results] = await Promise.all([
    myGames(supabase, me.id),
    openQ,
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    supabase.from("tournaments").select("id,name,slug,prize,status,kickoff_at,size,entry,draft_state,tournament_entries(count)").eq("official", true).in("status", ["registration", "bracket"])
      .gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(1).maybeSingle(),
    supabase.from("games").select("winner,courts(name)").in("status", ["confirmed"]).is("tournament_id", null).not("winner", "is", null)
      .order("settled_at", { ascending: false }).limit(8),
  ]);
  must(open, "open games"); must(event, "events");
  const next = mine.find((g) => ["scheduled", "awaiting"].includes(g.status));
  const openOne = (open.data ?? []).find((g) => !g.game_players.some((p) => p.user_id === me.id));

  const slides: Slide[] = [];
  if (next) slides.push({ key: "next", href: `/games/${next.id}`, kicker: next.status === "scheduled" ? "Tu próximo partido" : "Falta votar el resultado",
    title: next.courts?.name ?? "Partido", sub: modeName(next.mode), plate: "stadium", prop: "ball", ghost: "PARTIDO",
    countdown: next.status === "scheduled" ? next.starts_at : undefined, cta: next.status === "scheduled" ? "Check-in" : "Votar", live: true });
  const ev = event.data;
  const drafting = ev?.entry === "draft" && ev.draft_state === "live";
  if (ev?.kickoff_at) slides.push({ key: "event", href: drafting ? `/e/${ev.slug}/draft` : `/championships/${ev.id}`,
    kicker: drafting ? "El draft está en vivo" : ev.status === "bracket" ? "Evento oficial · en vivo" : "Evento oficial de Venze",
    title: ev.name, sub: `${ev.prize ?? "Entrada libre"} · ${ev.entry === "draft" ? "inscríbete solo, te eligen en el draft" : `${ev.tournament_entries?.[0]?.count ?? 0}/${ev.size} equipos`}`,
    plate: "stadium", prop: "trophy", ghost: ev.entry === "draft" ? "DRAFT" : "COPA",
    countdown: ev.status === "registration" && !drafting ? ev.kickoff_at : undefined,
    cta: drafting ? "Ver el draft" : ev.status === "registration" ? (ev.entry === "draft" ? "Inscribirme" : "Inscribir equipo") : "Seguirlo", live: ev.status === "bracket" || drafting });
  if (openOne) slides.push({ key: "open", href: `/games/${openOne.id}`, kicker: "Partido abierto · apúntate", title: openOne.courts?.name ?? "Cancha",
    sub: `${modeName(openOne.mode)}${perPlayer(openOne.cost_total, capacity(sideSize(openOne.mode), openOne.mode)) ? ` · ${money(perPlayer(openOne.cost_total, capacity(sideSize(openOne.mode), openOne.mode)))} c/u` : " · gratis"}`,
    plate: "tunnel", prop: "ball", ghost: "ABIERTA", countdown: openOne.starts_at, cta: "Me apunto" });
  if (!next && !openOne) slides.push({ key: "create", href: "/games/new", kicker: d ? `No hay partidos en ${d} todavía` : "Aún no hay partidos", title: "Organiza el primero",
    sub: "Elige la cancha, pon la hora y compártelo por WhatsApp.", plate: "tunnel", prop: "ball", ghost: "A JUGAR", cta: "Organizar" });

  const steps = [
    { key: "tour", label: "Mira cómo funciona Venze", why: "Dos minutos: partidos, check-in, votos y puntos.", href: "/how", done: (await cookies()).get("venze_tour")?.value === "1" },
    { key: "court", label: "Encuentra tu cancha", why: "Pagadas y gratis, cerca de ti.", href: "/nearby", done: !!next || me.stats.games > 0 },
    { key: "game", label: "Juega tu primer partido", why: "Haz check-in en la cancha y vota al final.", href: openOne ? `/games/${openOne.id}` : "/games/new", done: me.stats.games > 0 },
    { key: "crew", label: "Arma o únete a un equipo", why: "Con un enlace de WhatsApp entran todos.", href: "/crew", done: !!me.crew },
    { key: "clip", label: "Sube tu primer video", why: "Un gol en video cuenta en tu perfil.", href: "/post/new", done: (clips.count ?? 0) > 0 },
  ];
  const ticker = (results.data ?? []).map((r) => `${r.courts?.name ?? "Partido"} · ${r.winner === "draw" ? "empate" : `ganó ${r.winner === "home" ? "A" : "B"}`}`);

  return (
    <Screen>
      <div className="top playtop">
        <span className="mega" aria-hidden>HOY</span>
        <BT>HOY</BT>
        <span className="sp" />
        <Link href="/me"><Lvl tier={me.tier} level={me.stats.level} /></Link>
        <Link href="/notifications" className="iconbtn glass dark" aria-label="Notificaciones">
          <Icon name="bell" />{!!unread.count && <span className="badge pop">{unread.count}</span>}
        </Link>
      </div>
      {ticker.length > 0 && (
        <div className="ticker">
          <div className="tk-track">{[...ticker, ...ticker].map((t, i) => <span key={i} className="tk-item"><b>FINAL</b>{t}</span>)}</div>
        </div>
      )}
      <Hero slides={slides} />
      <FirstSteps steps={steps} />

      <div className="row sec-row">
        <span className="sec">Partidos abiertos{d ? ` en ${d}` : ""}</span><span className="sp" />
        <Link href="/games/new" className="t13 acc b">+ Organizar</Link>
      </div>
      {(open.data ?? []).length === 0 ? <Empty>No hay partidos abiertos por ahora. Organiza uno y compártelo en tu grupo.</Empty> : (
        <div className="card list rise">
          {open.data!.map((g) => {
            const cap = capacity(sideSize(g.mode), g.mode), each = perPlayer(g.cost_total, cap);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="crest alt gamerow-mode">{modeName(g.mode).replace(" vs ", "v")}</span>
                <div className="grow ell">
                  <div className="b t15 ell">{g.courts?.name}</div>
                  <div className="t12 mut"><LocalTime iso={g.starts_at} />{each ? ` · ${money(each)} c/u` : " · gratis"}</div>
                </div>
                <span className="t13 b">{cap ? `${g.game_players.length}/${cap}` : g.game_players.length}</span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="sec">Competencias</div>
      <div className="stack">
        <Tile href="/nearby?tab=events" title="Eventos" sub="Oficiales de Venze · premio en efectivo" prop="trophy" ghost="COPA" h={150} />
        <div className="grid2">
          <Tile href="/goals" title="Retos" sub="Grábalo · sube de nivel" prop="ball" h={140} />
          <Tile href={me.stats.platinum ? "/league" : "/path"} title="La Liga" sub={me.stats.platinum ? "Tu temporada" : "Solo Platinum"} ghost="LIGA" h={140}
            locked={!me.stats.platinum} lockLabel="Platinum" />
        </div>
      </div>
    </Screen>
  );
}
