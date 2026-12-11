"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Crest } from "@/components/ui";
import { Countdown } from "@/components/Countdown";
import { LocalTime } from "@/components/LocalTime";
import { draftPick } from "@/app/actions/draft";
import { useT } from "@/components/I18n";
import { BusyLabel } from "@/components/Form";
import { POSITIONS, roundPick, secondsLeft, upNext, type DraftBoard, type DraftPick, type DraftTeam } from "@/lib/draft";

type Tab = "available" | "board" | "teams";
const POS = ["All", "GK", "DF", "MF", "FW"] as const;

/** The live draft: who's on the clock, every pick as it lands, and the pick button for the captain on the clock. */
export function DraftRoom({ initial, signedIn, eventHref }: { initial: DraftBoard; signedIn: boolean; eventHref: string }) {
  const tr = useT();
  const [b, setB] = useState(initial);
  const [fetchedAt, setFetchedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>(initial.state === "done" ? "teams" : "available");
  const [pos, setPos] = useState<(typeof POS)[number]>("All");
  const [reveal, setReveal] = useState<DraftPick | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; name: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picking, startPick] = useTransition();
  const seen = useRef(initial.picks.length);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      const res = await fetch(`/api/draft/${initial.slug}`, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as DraftBoard;
      if (next.picks.length > seen.current) setReveal(next.picks[next.picks.length - 1]);
      seen.current = next.picks.length;
      setB(next); setFetchedAt(Date.now());
    } catch {
      // offline for a moment: the next poll catches up
    } finally {
      loading.current = false;
    }
  }, [initial.slug]);

  // poll fast while live, slowly before, not at all once done or when the tab is hidden
  useEffect(() => {
    if (b.state === "done") return;
    const every = b.state === "live" ? 2000 : 10000;
    const i = setInterval(() => { if (document.visibilityState === "visible") load(); }, every);
    const onShow = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", onShow); };
  }, [b.state, load]);

  const left = secondsLeft(b.deadline, b.now, fetchedAt, now);
  const expired = b.state === "live" && left === 0;
  // the clock: a quick tick, and an immediate refresh when it hits zero (the server makes the auto-pick)
  useEffect(() => {
    if (b.state !== "live") return;
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, [b.state]);
  useEffect(() => {
    if (!expired) return;
    const tm = setTimeout(load, 600);
    return () => clearTimeout(tm);
  }, [expired, load]);
  useEffect(() => {
    if (!reveal) return;
    const tm = setTimeout(() => setReveal(null), 5200);
    return () => clearTimeout(tm);
  }, [reveal]);

  const team = (id: string | null) => b.teams.find((t) => t.id === id) ?? null;
  const bySeed = (s: number) => b.teams.find((t) => t.seed === s) ?? null;
  const clock = team(b.on_clock);
  const total = b.size * b.rounds;
  const rp = roundPick(b.pick_no, b.size);
  const mine = b.state === "live" && !!b.my_team && b.my_team === b.on_clock;
  const pool = b.pool.filter((p) => pos === "All" || p.position === pos);

  function pick(id: string) {
    setErr(null);
    startPick(async () => {
      const r = await draftPick(b.id, id);
      setConfirm(null);
      if (r.error) setErr(r.error);
      await load();
    });
  }

  return (
    <>
      <div className="dr-head">
        <span className={`pill ${b.state === "live" ? "live" : "acc"}`}>{b.state === "live" ? <><i className="dr-dot" /> {tr("En vivo")}</> : b.state === "done" ? tr("Draft terminado") : tr("Noche del draft")}</span>
        <h1 className="dr-title">{b.name}</h1>
        <div className="mono">{b.format} · {tr("{n} equipos", { n: b.size })} · {tr("{n} rondas", { n: b.rounds })} · {b.prize ?? tr("Evento oficial")}</div>
      </div>

      {b.state === "pool" && (
        <div className="card tier pad mt12 stack">
          <div className="mono">{tr("El draft empieza")}</div>
          {b.draft_at && <div className="b t15"><LocalTime iso={b.draft_at} /></div>}
          {b.draft_at && <Countdown to={b.draft_at} done={tr("En cualquier momento")} />}
          <p className="t13 mut">{tr("{n} jugadores inscritos.", { n: b.pool.length })} {tr("{a}/{b} capitanes nombrados.", { a: b.teams.length, b: b.size })} {tr("El orden se sortea al empezar; las elecciones van en serpiente (1→{n}, luego {n}→1).", { n: b.size })}</p>
          {signedIn && !b.in_pool && !b.my_team && <Link href={eventHref} className="btn pri">{tr("Inscribirme al draft")}</Link>}
          {!signedIn && <Link href="/signup" className="btn pri">{tr("Únete a Venze para inscribirte")}</Link>}
          {b.in_pool && <span className="pill acc">{tr("Estás inscrito")}</span>}
        </div>
      )}

      {b.state === "live" && clock && (
        <div className={`dr-clock card mt12${mine ? " mine" : ""}${left <= 10 ? " hot" : ""}`} aria-live="polite">
          <div className="dr-clock-top">
            <span className="mono">{mine ? tr("Es tu turno") : tr("En turno")}</span>
            <span className="mono">{tr("Ronda {r} · Elección {p}", { r: rp.round, p: rp.inRound })} · #{b.pick_no + 1}</span>
          </div>
          <div className="dr-clock-team">
            <Crest tag={clock.tag} size={58} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="dr-team-name">{clock.name}</div>
              {clock.captain && <div className="t13 mut">{tr("Capitán {name}", { name: clock.captain.name })}</div>}
            </div>
            <div className="dr-secs" aria-label={tr("Quedan {n} segundos", { n: left })}>{String(Math.floor(left / 60))}:{String(left % 60).padStart(2, "0")}</div>
          </div>
          <div className="dr-bar"><i style={{ width: `${Math.min(100, (left / b.pick_seconds) * 100)}%` }} /></div>
          {upNext(b.pick_no, b.size, total).length > 0 && (
            <div className="dr-next">
              <span className="mono">{tr("Siguen")}</span>
              {upNext(b.pick_no, b.size, total).map((n) => { const t = bySeed(n.seed); return t ? <span key={n.pick} className="dr-next-t"><Crest tag={t.tag} size={22} /><small>#{n.pick}</small></span> : null; })}
            </div>
          )}
        </div>
      )}
      {mine && <p className="okmsg mt8">{tr("Te toca. Elige un jugador abajo. Si se acaba el tiempo, se elige por ti al de mejor nivel disponible.")}</p>}
      {err && <p className="err mt8" role="alert">{tr(err)}</p>}

      {b.picks.length > 0 && (
        <div className="dr-ticker mt12" aria-hidden>
          <div className="dr-ticker-in">
            {[...b.picks].reverse().slice(0, 12).map((p) => <span key={p.pick}>#{p.pick} {team(p.team)?.tag} · {p.player.name}</span>)}
          </div>
        </div>
      )}

      <div className="seg mt16" role="tablist">
        {(["available", "board", "teams"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
            {t === "available" ? `${tr("Disponibles")} · ${b.pool.length}` : t === "board" ? `${tr("Tablero")} · ${b.picks.length}/${total}` : tr("Equipos")}
          </button>
        ))}
      </div>

      {tab === "available" && (
        <>
          <div className="dr-chips mt12">
            {POS.map((p) => <button key={p} className={`chip${pos === p ? " on" : ""}`} onClick={() => setPos(p)}>{p === "All" ? tr("Todos") : tr(POSITIONS[p])}</button>)}
          </div>
          {pool.length === 0 ? <div className="empty card mt12">{b.pool.length === 0 ? tr("Aún no hay inscritos.") : tr("No queda nadie en esa posición.")}</div> : (
            <div className="card list mt12">
              {pool.map((p, i) => (
                <div key={p.id} className="li dr-player">
                  <span className="dr-rank mono">{i + 1}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="b t15 ell">{p.name}</div>
                    <div className="t12 mut ell">{p.position ? tr(POSITIONS[p.position]) : tr("Cualquier posición")} · {tr("Nivel {n}", { n: p.level })} · {tr("{n} partidos", { n: p.games })}{p.pitch ? ` · “${p.pitch}”` : ""}</div>
                  </div>
                  {mine && <button className="btn pri sm inline" disabled={picking} onClick={() => setConfirm({ id: p.id, name: p.name })}>{tr("Elegir")}</button>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "board" && (
        b.picks.length === 0 ? <div className="empty card mt12">{tr("Aún no hay elecciones.")}</div> : (
          Array.from({ length: Math.max(...b.picks.map((p) => p.round)) }, (_, r) => r + 1).map((r) => (
            <div key={r}>
              <div className="sec">{tr("Ronda {r}", { r })}</div>
              <div className="card list">
                {b.picks.filter((p) => p.round === r).map((p) => (
                  <div key={p.pick} className="li">
                    <span className="dr-rank mono">{r}.{String(((p.pick - 1) % b.size) + 1).padStart(2, "0")}</span>
                    <Crest tag={team(p.team)?.tag ?? "?"} size={28} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="b t14 ell">{p.player.name}</div>
                      <div className="t12 mut ell">{team(p.team)?.name} · {p.player.position ? tr(POSITIONS[p.player.position]) : tr("Cualquiera")} · {tr("Nivel {n}", { n: p.player.level })}</div>
                    </div>
                    {p.auto && <span className="pill">{tr("Auto")}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))
        )
      )}

      {tab === "teams" && (
        <div className="stack mt12">
          {b.teams.length === 0 && <div className="empty card">{tr("Aún no se nombran los capitanes.")}</div>}
          {b.teams.map((t) => <TeamCard key={t.id} t={t} picks={b.picks.filter((p) => p.team === t.id)} onClock={t.id === b.on_clock} />)}
        </div>
      )}

      {b.state === "done" && b.status === "registration" && <p className="t13 mut mt16 center">{tr("Equipos listos. Inicio:")} <LocalTime iso={b.kickoff_at} />.</p>}
      <Link href={eventHref.startsWith("/championships") ? eventHref : `/e/${b.slug}`} className="btn sec mt16">{tr("Página del evento")}</Link>

      {confirm && (
        <div className="dr-sheet" role="dialog" aria-modal aria-label={tr("Confirmar elección")} onClick={() => !picking && setConfirm(null)}>
          <div className="card pad stack" onClick={(e) => e.stopPropagation()}>
            <div className="mono">{tr("Ronda {r} · Elección {p}", { r: rp.round, p: rp.inRound })}</div>
            <div className="dr-team-name">{tr("¿Elegir a {name}?", { name: confirm.name })}</div>
            <button className="btn pri" disabled={picking} aria-busy={picking || undefined} onClick={() => pick(confirm.id)}><BusyLabel busy={picking} text={tr("Enviando…")}>{tr("Confirmar elección")}</BusyLabel></button>
            <button className="btn sec" disabled={picking} onClick={() => setConfirm(null)}>{tr("Todavía no")}</button>
          </div>
        </div>
      )}

      {reveal && <Reveal p={reveal} team={team(reveal.team)} size={b.size} onDone={() => setReveal(null)} />}
    </>
  );
}

function TeamCard({ t, picks, onClock }: { t: DraftTeam; picks: DraftPick[]; onClock: boolean }) {
  const tr = useT();
  return (
    <div className={`card pad${onClock ? " tier" : ""}`}>
      <div className="row g12">
        <Crest tag={t.tag} size={40} />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="b t15 ell">{t.name}</div>
          <div className="mono">{t.seed ? tr("Orden #{n}", { n: t.seed }) : tr("Orden por sortear")}{onClock ? ` · ${tr("en turno")}` : ""}</div>
        </div>
      </div>
      <div className="dr-roster mt12">
        {t.captain && <span className="dr-slot cap">{t.captain.name}<small>{tr("Capitán")}</small></span>}
        {picks.map((p) => <span key={p.pick} className="dr-slot">{p.player.name}<small>#{p.pick} · {p.player.position ?? "—"}</small></span>)}
      </div>
    </div>
  );
}

/** The broadcast moment: "the pick is in", then the player's card. */
function Reveal({ p, team, size, onDone }: { p: DraftPick; team: DraftTeam | null; size: number; onDone: () => void }) {
  const tr = useT();
  const rp = roundPick(p.pick - 1, size);
  return (
    <div className="dr-reveal" role="status" onClick={onDone}>
      <div className="dr-reveal-in">
        <div className="dr-pickin">{tr("Ya eligieron")}</div>
        <div className="dr-card">
          <div className="mono">{tr("Ronda {r} · Elección {p}", { r: rp.round, p: rp.inRound })}{p.auto ? ` · ${tr("automática")}` : ""}</div>
          {team && <div className="row g8 mt12" style={{ justifyContent: "center" }}><Crest tag={team.tag} size={34} /><span className="b t15">{team.name}</span></div>}
          <div className="dr-reveal-name">{p.player.name}</div>
          <div className="mono">{p.player.position ? tr(POSITIONS[p.player.position]) : tr("Cualquier posición")} · {tr("Nivel {n}", { n: p.player.level })}</div>
        </div>
        <span className="mono dr-tap">{tr("Toca para cerrar")}</span>
      </div>
    </div>
  );
}
