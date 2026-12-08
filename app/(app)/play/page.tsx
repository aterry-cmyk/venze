import Link from "next/link";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT, Empty, Lvl, Tile } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { MODES, effectiveLevel, modeName, sideSize, unlockLabel } from "@/lib/tiers";
import { STATUS_LABEL, myGames, openGames } from "@/lib/games";
import { RedeemButton } from "@/components/Redeem";

export default async function Play() {
  const me = await requireMe();
  const supabase = await db();
  const [mine, open, bank, unread, results] = await Promise.all([
    myGames(supabase, me.id),
    openGames(supabase, 8),
    supabase.from("participation_bank").select("game_id", { count: "exact", head: true }).eq("user_id", me.id).is("redeemed_at", null),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null),
    supabase.from("games").select("home_score,away_score,mode,home:crews!games_home_crew_fkey(name),away:crews!games_away_crew_fkey(name),courts(name)")
      .eq("status", "confirmed").eq("ranked", true).order("settled_at", { ascending: false }).limit(8),
  ]);
  const lvl = effectiveLevel(me.stats.level, me.stats.platinum);
  const upcoming = mine.filter((g) => ["scheduled", "awaiting", "disputed"].includes(g.status));
  const next = upcoming[0];
  const banked = bank.count ?? 0;
  const ticker = (results.data ?? []).map((r) =>
    `${r.home?.name ?? "Home"} ${r.home_score}–${r.away_score} ${r.away?.name ?? "Away"} · ${r.courts?.name ?? ""}`);

  return (
    <main className="page">
      <div className="top">
        <BT size={44}>PLAY</BT>
        <span className="sp" />
        <Link href="/path"><Lvl tier={me.tier} level={me.stats.level} /></Link>
        <Link href="/notifications" className="iconbtn glass dark" aria-label="Notifications">
          <Icon name="bell" />{!!unread.count && <span className="badge">{unread.count}</span>}
        </Link>
      </div>

      {ticker.length > 0 && (
        <div className="ticker" style={{ marginBottom: 14 }}>
          <div className="tk-track">
            {[...ticker, ...ticker].map((t, i) => <span key={i} className="tk-item"><b>FT</b>{t}</span>)}
          </div>
        </div>
      )}

      {next ? (
        <Link href={`/games/${next.id}`} className="card tier pad" style={{ display: "block" }}>
          <div className="row g8"><span className="pill acc">{next.ranked ? "Ranked" : "Friendly"} · {modeName(next.mode)}</span><span className="sp" /><span className="t12 mut">{STATUS_LABEL[next.status]}</span></div>
          <div className="h mt8" style={{ fontSize: 30 }}>{next.home?.name ?? "Home"} <span className="mut2">vs</span> {next.away?.name ?? "Away"}</div>
          <div className="t13 mut mt8 row g6"><Icon name="clock" size={14} /><LocalTime iso={next.starts_at} /> · <Icon name="pin" size={14} />{next.courts?.name}</div>
        </Link>
      ) : (
        <div className="card tier pad">
          <div className="h" style={{ fontSize: 28 }}>No game on yet</div>
          <p className="t14 mut mt8">Join an open game below or start one at a court near you.</p>
          <div className="grid2 mt12">
            <Link href="/games/new" className="btn pri">Create game</Link>
            <Link href="/nearby" className="btn sec">Find courts</Link>
          </div>
        </div>
      )}

      <div className="card pad mt12 row g12">
        <div style={{ flex: 1 }}>
          <div className="b t15">Participation bank · {banked % 3}/3</div>
          <div className="t13 mut">+25 per game, win or lose. Redeem every 3 games.</div>
        </div>
        <RedeemButton disabled={banked < 3} />
      </div>

      <div className="sec">Modes</div>
      <div className="grid2">
        {MODES.filter((m) => m.pickup).map((m, i) => (
          <Tile key={m.id} href={`/games/new?mode=${m.id}`} title={m.name} sub={m.sub} plate={(["stadium", "tunnel", "bokeh"] as const)[i % 3]}
            h={112} locked={lvl < m.min} lockLabel={unlockLabel(m.min)} />
        ))}
      </div>

      <div className="sec">Competitions</div>
      <div className="stack">
        <Tile href="/championships" title="Championships" sub="Crew brackets · Pro, State, National" plate="stadium" h={120} />
        <div className="grid2">
          <Tile href="/goals" title="Goals" sub="Film it · level up" plate="tunnel" h={112} />
          <Tile href={me.stats.platinum ? "/league" : "/path"} title="The League" sub={me.stats.platinum ? "Your season" : "Platinum only"} plate="bokeh" h={112}
            locked={!me.stats.platinum} lockLabel="Platinum" />
        </div>
      </div>

      <div className="row mt24" style={{ marginBottom: 10 }}>
        <span className="sec" style={{ margin: 0 }}>Open games</span><span className="sp" />
        <Link href="/games/new" className="t13 acc b">+ Create</Link>
      </div>
      {open.length === 0 ? <Empty>No open games right now. Be the first: create one at your court.</Empty> : (
        <div className="card list">
          {open.map((g) => {
            const h = g.game_players.filter((p) => p.side === "home").length, a = g.game_players.filter((p) => p.side === "away").length;
            const size = sideSize(g.mode);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="crest alt" style={{ width: 44, height: 44, fontSize: 14 }}>{modeName(g.mode)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b t15 ell">{g.courts?.name}</div>
                  <div className="t12 mut"><LocalTime iso={g.starts_at} /> · LVL {g.level_min}–{g.level_max} · {g.ranked ? "Ranked" : "Friendly"}</div>
                </div>
                <span className="t13 b">{g.mode === "training" ? h : `${h + a}/${size * 2}`}</span>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
