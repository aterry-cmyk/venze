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
import { Screen } from "@/components/motion/Screen";
import { myGames } from "@/lib/games";
import { capacity, upcomingSince } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import {isDistrict, perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
import { liveCutoff } from "@/lib/events";
import { must } from "@/lib/must";

/** Inicio: what matters to you today — your next game, events, open games in your district, first steps. */
export default async function Hoy() {
  const me = await requireMe();
  const supabase = await db();
  const d = isDistrict(me.profile.area) ? me.profile.area : null;
  let openQ = supabase.from("games").select("id,mode,starts_at,cost_total,courts!inner(name,district),game_players(user_id)")
    .eq("status", "scheduled").is("tournament_id", null).is("home_crew", null).gte("starts_at", upcomingSince()).order("starts_at").limit(8);
  if (d) openQ = openQ.eq("courts.district", d);
  const [mine, open, unread, clips, event, results, trending] = await Promise.all([
    myGames(supabase, me.id),
    openQ,
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    supabase.from("tournaments").select("id,name,slug,prize,status,kickoff_at,size,entry,draft_state,tournament_entries(count)").eq("official", true).in("status", ["registration", "bracket"])
      .gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(1).maybeSingle(),
    supabase.from("games").select("winner,courts(name)").in("status", ["confirmed"]).is("tournament_id", null).not("winner", "is", null)
      .order("settled_at", { ascending: false }).limit(8),
    loadFeed(supabase, me.id, { limit: 10, district: d ?? undefined }),
  ]);
  const clipsRail = trending.filter((p) => p.kind === "video" || p.kind === "image").slice(0, 8);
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
        <Wordmark size={30} />
        <span className="sp" />
        <Link href="/notifications" className="iconbtn" aria-label="Notificaciones">
          <Icon name="bell" />{!!unread.count && <span className="badge pop">{unread.count}</span>}
        </Link>
        <Link href="/me" aria-label="Tu perfil"><Avatar name={me.profile.display_name} size={42} ring /></Link>
      </div>
      <Hero slides={slides} />
      <FirstSteps steps={steps} />

      <div className="row sec-row">
        <span className="sec">Próximos partidos{d ? ` en ${d}` : ""}</span><span className="sp" />
        <Link href="/nearby?tab=games" className="seeall">Ver todos <Icon name="arrow" /></Link>
      </div>
      {(open.data ?? []).length === 0 ? <Empty>No hay partidos abiertos por ahora. Organiza uno y compártelo en tu grupo.</Empty> : (
        <div className="stack rise">
          {open.data!.map((g, i) => {
            const cap = capacity(sideSize(g.mode), g.mode), each = perPlayer(g.cost_total, cap);
            const inIt = g.game_players.some((p) => p.user_id === me.id);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="card grow-row">
                <span className={`thumb${i % 3 === 1 ? " alt" : i % 3 === 2 ? " alt2" : ""}`}><b>{modeName(g.mode)}</b></span>
                <div className="grow ell">
                  <div className="t12 mut"><LocalTime iso={g.starts_at} /></div>
                  <div className="b t15 ell" style={{ marginTop: 2 }}>{g.courts?.name}</div>
                  <div className="t12 mut ell" style={{ marginTop: 2 }}>{each ? `${money(each)} c/u` : "Gratis"} · <Icon name="users" size={13} /> {cap ? `${g.game_players.length}/${cap}` : g.game_players.length}</div>
                </div>
                <span className={`joinpill${inIt ? " ghost" : ""}`}>{inIt ? "Dentro" : "Unirme"}</span>
              </Link>
            );
          })}
        </div>
      )}

      {clipsRail.length > 0 && (
        <>
          <div className="row sec-row">
            <span className="sec">Clips del momento</span><span className="sp" />
            <Link href="/feed" className="seeall">Ver todos <Icon name="arrow" /></Link>
          </div>
          <div className="rail-x">
            {clipsRail.map((p) => (
              <Link key={p.id} href={`/p/${p.id}`} className="clip">
                {p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}
                <span className="p"><Icon name="feed" size={18} /></span>
                <span className="n"><Icon name="heart" size={14} />{compact(p.likes)}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="sec">Competencias</div>
      <div className="stack">
        {ev ? (
          <Link href={drafting ? `/e/${ev.slug}/draft` : `/championships/${ev.id}`} className="card cup glow-edge">
            <img src="/brand/trophy.png" alt="" />
            <div className="grow"><div className="ttl">{ev.name}</div><div className="prize">{ev.prize ?? "Entrada libre"}</div>
              <div className="t12 mut" style={{ marginTop: 2 }}>{ev.status === "bracket" ? "En juego" : "Inscripciones abiertas"}</div></div>
            <Icon name="chev" />
          </Link>
        ) : (
          <Tile href="/nearby?tab=events" title="Eventos" sub="Oficiales de Venze · con premio" prop="trophy" h={130} />
        )}
        <div className="grid2">
          <Tile href="/goals" title="Retos" sub="Grábalo · sube de nivel" prop="ball" h={140} />
          <Tile href={me.stats.platinum ? "/league" : "/path"} title="La Liga" sub={me.stats.platinum ? "Tu temporada" : "Solo Platinum"} h={140}
            locked={!me.stats.platinum} lockLabel="Platinum" />
        </div>
      </div>
    </Screen>
  );
}
