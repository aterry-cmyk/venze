import Link from "@/components/motion/Go";
import { Crest } from "@/components/ui";
import { LocalTime } from "@/components/LocalTime";
import { Icon } from "@/components/Icon";
import { Countdown } from "@/components/Countdown";
import { STAGE_NAME, STATUS_NAME, mapsLink, type EventGame, type PublicEvent, type Standing } from "@/lib/events";

/** The event's poster: name, prize, when and where, countdown, champions. */
export function EventHero({ e, prizePaid }: { e: PublicEvent; prizePaid?: boolean }) {
  const map = mapsLink(e.venue);
  return (
    <>
      <div className="card tier ev-hero">
        <img className="ev-trophy" src="/brand/trophy.png" alt="" />
        <span className={`pill ${e.status === "bracket" ? "live" : "acc"}`}>{STATUS_NAME[e.status]}</span>
        <h1 className="ev-name mt12">{e.name}</h1>
        {e.prize && <div className="ev-prize"><Icon name="trophy" size={18} /> {e.prize}</div>}
        <div className="ev-facts">
          <div><small>Kick-off</small><LocalTime iso={e.kickoff_at} /></div>
          <div><small>Venue</small>{map ? <a href={map} className="ul" target="_blank" rel="noreferrer">{e.venue.name}</a> : e.venue.name}</div>
          <div><small>Format</small>{e.format} · {e.size} crews</div>
          <div><small>Players</small>{e.min_age}+ only</div>
        </div>
      </div>
      {e.status === "registration" && <div className="mt12"><Countdown to={e.kickoff_at} /></div>}
      {e.winner && (
        <div className="card pad mt12 row g12">
          <Crest tag={e.winner.tag} size={48} />
          <div className="grow"><div className="mono">Champions</div><div className="h fs30">{e.winner.name}</div></div>
          {prizePaid && <span className="pill acc">Prize paid</span>}
        </div>
      )}
      {(e.description || e.venue.note) && (
        <div className="card pad mt12 stack">
          {e.description && <p className="t14 lh155">{e.description}</p>}
          {e.venue.note && <p className="t13 mut"><b>At the venue:</b> {e.venue.note}</p>}
        </div>
      )}
    </>
  );
}

/** Crews, group tables, bracket and schedule of an official event. Same board signed in or out; links only inside the app. */
export function EventBoard({ e, gameHref }: { e: PublicEvent; gameHref?: (id: string) => string }) {
  const groups = (["A", "B"] as const).map((g) => ({ g, rows: e.standings.filter((s) => s.group_name === g) })).filter((x) => x.rows.length);
  const stages = (["group", "round", "semi", "final"] as const).map((s) => ({ s, games: e.games.filter((g) => (g.stage ?? "round") === s) })).filter((x) => x.games.length);
  return (
    <>
      <div className="sec">Crews · {e.crews.length}/{e.size}</div>
      <div className="ev-crews">
        {Array.from({ length: e.size }, (_, i) => e.crews[i]).map((c, i) => c ? (
          <div key={c.tag + i} className="card ev-crew">
            <Crest tag={c.tag} size={34} />
            <div className="grow" style={{ minWidth: 0 }}><div className="b t14 ell">{c.name}</div><div className="mono">{c.group ? `Group ${c.group} · ` : ""}{c.players} signed</div></div>
          </div>
        ) : <div key={i} className="ev-crew empty-slot"><span className="mono">Open spot</span></div>)}
      </div>
      {groups.map(({ g, rows }) => <Table key={g} group={g} rows={rows} />)}
      {stages.map(({ s, games }) => (
        <div key={s}>
          <div className="sec">{STAGE_NAME[s]}</div>
          <div className="card list">{games.map((g) => <GameRow key={g.id} g={g} href={gameHref?.(g.id)} />)}</div>
        </div>
      ))}
    </>
  );
}

function Table({ group, rows }: { group: string; rows: Standing[] }) {
  return (
    <>
      <div className="sec">Group {group}</div>
      <div className="card ev-table" role="table" aria-label={`Group ${group}`}>
        <div className="ev-tr head" role="row"><span>#</span><span className="grow">Crew</span><span>P</span><span>W</span><span>D</span><span>L</span><span>GD</span><span>Pts</span></div>
        {rows.map((r, i) => (
          <div key={r.crew_id} className={`ev-tr${i < 2 ? " up" : ""}`} role="row">
            <span>{i + 1}</span><span className="grow b ell">{r.name}</span><span>{r.played}</span><span>{r.won}</span><span>{r.drawn}</span><span>{r.lost}</span>
            <span>{r.gd > 0 ? `+${r.gd}` : r.gd}</span><span className="b">{r.pts}</span>
          </div>
        ))}
      </div>
      <p className="mono mt8">Top two go to the semi-finals · 3 pts a win, 1 a draw</p>
    </>
  );
}

function GameRow({ g, href }: { g: EventGame; href?: string }) {
  const done = g.status === "confirmed";
  const body = (
    <>
      <div className="ev-time mono">{g.group ? `${g.group} · ` : ""}<LocalTime iso={g.starts_at} /></div>
      <div className="ev-vs grow">
        <span className={`b t14 ell${done && (g.home_score ?? 0) < (g.away_score ?? 0) ? " mut" : ""}`}>{g.home?.name ?? "TBD"}</span>
        <span className="h fs22 ev-score">{done ? `${g.home_score}–${g.away_score}` : "vs"}</span>
        <span className={`b t14 ell${done && (g.away_score ?? 0) < (g.home_score ?? 0) ? " mut" : ""}`}>{g.away?.name ?? "TBD"}</span>
      </div>
      {done && g.tiebreak && <span className="pill">Pens</span>}
    </>
  );
  return href ? <Link href={href} className="li ev-game">{body}</Link> : <div className="li ev-game">{body}</div>;
}
