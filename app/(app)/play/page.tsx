import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT, Empty, Lvl, Tile } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { Hero, type Slide } from "@/components/motion/Hero";
import { FirstSteps } from "@/components/FirstSteps";
import { Screen } from "@/components/motion/Screen";
import { RedeemButton } from "@/components/Redeem";
import { MODES, effectiveLevel, modeName, progress, sideSize, unlockLabel } from "@/lib/tiers";
import { myGames, openGames } from "@/lib/games";
import { must } from "@/lib/must";
import { liveCutoff } from "@/lib/events";
import { cookies } from "next/headers";


export default async function Play() {
  const me = await requireMe();
  const supabase = await db();
  const [mine, open, bank, unread, results, clips, goals, levelGoal, event] = await Promise.all([
    myGames(supabase, me.id),
    openGames(supabase, 8),
    supabase.from("participation_bank").select("game_id", { count: "exact", head: true }).eq("user_id", me.id).is("redeemed_at", null),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null),
    supabase.from("games").select("home_score,away_score,home:crews!games_home_crew_fkey(name),away:crews!games_away_crew_fkey(name),courts(name)")
      .eq("status", "confirmed").eq("ranked", true).order("settled_at", { ascending: false }).limit(8),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    supabase.from("goal_submissions").select("id", { count: "exact", head: true }).eq("user_id", me.id),
    supabase.from("goals").select("id,title").eq("level_up", true).eq("active", true).order("sort").limit(1).maybeSingle(),
    supabase.from("tournaments").select("id,name,slug,prize,status,kickoff_at,size,entry,draft_state,tournament_entries(count)").eq("official", true).in("status", ["registration", "bracket"])
      .gt("kickoff_at", liveCutoff()).order("kickoff_at").limit(1).maybeSingle(),
  ]);
  must(results, "recent results"); must(levelGoal, "level goal"); must(event, "events");
  const lvl = effectiveLevel(me.stats.level, me.stats.platinum);
  const next = mine.find((g) => ["scheduled", "awaiting", "disputed"].includes(g.status));
  const banked = bank.count ?? 0;
  const pr = progress(me.stats.points, me.stats.platinum);

  // the moving banner: what matters to this player right now
  const slides: Slide[] = [];
  if (next) slides.push({ key: "next", href: `/games/${next.id}`, kicker: next.status === "scheduled" ? "Your next game" : "Result pending",
    title: `${next.home?.name ?? "Home"} vs ${next.away?.name ?? "Away"}`, sub: `${modeName(next.mode)} · ${next.courts?.name ?? ""}`,
    plate: "stadium", prop: "ball", ghost: "MATCHDAY", countdown: next.status === "scheduled" ? next.starts_at : undefined, cta: next.status === "scheduled" ? "Check in" : "Confirm", live: true });
  const ev = event.data;
  const drafting = ev?.entry === "draft" && ev.draft_state === "live";
  if (ev?.kickoff_at) slides.push({ key: "event", href: drafting ? `/e/${ev.slug}/draft` : `/championships/${ev.id}`,
    kicker: drafting ? "The draft is live" : ev.status === "bracket" ? "Official event · live" : "Official Venze event",
    title: ev.name, sub: `${ev.prize ?? "Free entry"} · ${ev.entry === "draft" ? "enter solo, get drafted" : `${ev.tournament_entries?.[0]?.count ?? 0}/${ev.size} crews in`}`,
    plate: "stadium", prop: "trophy", ghost: ev.entry === "draft" ? "DRAFT" : "CUP",
    countdown: ev.status === "registration" && !drafting ? ev.kickoff_at : undefined,
    cta: drafting ? "Watch the draft" : ev.status === "registration" ? (ev.entry === "draft" ? "Enter the draft" : "Enter your crew") : "Follow it", live: ev.status === "bracket" || drafting });
  const openOne = open.find((g) => !g.game_players.some((p) => p.user_id === me.id));
  if (openOne) slides.push({ key: "open", href: `/games/${openOne.id}`, kicker: "Open game · join now", title: `${modeName(openOne.mode)} at ${openOne.courts?.name ?? "a court"}`,
    sub: `${openOne.ranked ? "Ranked" : "Friendly"} · LVL ${openOne.level_min}–${openOne.level_max}`, plate: "tunnel", prop: "ball", ghost: "OPEN", countdown: openOne.starts_at, cta: "I'm in" });
  if (!next && !openOne) slides.push({ key: "create", href: "/games/new", kicker: "No games near you yet", title: "Start the first game", sub: "Pick a court, set a time, your crew gets the call.", plate: "tunnel", prop: "ball", ghost: "KICKOFF", cta: "Create game" });
  slides.push(me.crew
    ? { key: "crew", href: "/zones", kicker: `${me.crew.name}`, title: "Take a zone", sub: "Win ranked crew games at a court to own its zone on the map.", plate: "bokeh", prop: "cleat", ghost: "ZONES", cta: "See zones" }
    : { key: "crew", href: "/crew", kicker: "Crews", title: "Find your crew", sub: "Play together, hold zones, enter championships.", plate: "bokeh", prop: "cleat", ghost: "CREW", cta: "Find crew" });
  if (levelGoal.data) slides.push({ key: "goal", href: `/goals/${levelGoal.data.id}`, kicker: "Level goal of the week", title: levelGoal.data.title, sub: "Film it in one take. Approved = +1 level instantly.", plate: "stadium", prop: "ball", ghost: "GOAL", cta: "+1 LVL" });
  if (!me.stats.platinum) slides.push({ key: "climb", href: "/path", kicker: `Level ${pr.level} → ${pr.level + 1}`, title: `${pr.need - pr.into} pts to go`, sub: "Win +100 · Draw +25 · Every game played +25", plate: "tunnel", prop: "trophy", ghost: "CLIMB", cta: "Your path" });

  const steps = [
    { key: "tour", label: "Learn how Venze works", why: "Two minutes: points, check-in, crews.", href: "/how", done: (await cookies()).get("venze_tour")?.value === "1" },
    { key: "crew", label: "Join or start a crew", why: "Crews hold zones and enter championships.", href: "/crew", done: !!me.crew },
    { key: "game", label: "Play your first ranked game", why: "Check in at the court, report the score, earn points.", href: openOne ? `/games/${openOne.id}` : "/games/new", done: me.stats.games > 0 },
    { key: "clip", label: "Post your first clip", why: "Your best moment from the court.", href: "/post/new", done: (clips.count ?? 0) > 0 },
    { key: "goal", label: "Film your first goal", why: "Skill challenges reviewed by 3 players.", href: "/goals", done: (goals.count ?? 0) > 0 },
  ];
  const ticker = (results.data ?? []).map((r) => `${r.home?.name ?? "Home"} ${r.home_score}–${r.away_score} ${r.away?.name ?? "Away"} · ${r.courts?.name ?? ""}`);

  return (
    <Screen>
      <div className="top playtop">
        <span className="mega" aria-hidden>PLAY</span>
        <BT>PLAY</BT>
        <span className="sp" />
        <Link href="/path"><Lvl tier={me.tier} level={me.stats.level} /></Link>
        <Link href="/notifications" className="iconbtn glass dark" aria-label="Notifications">
          <Icon name="bell" />{!!unread.count && <span className="badge pop">{unread.count}</span>}
        </Link>
      </div>

      {ticker.length > 0 && (
        <div className="ticker">
          <div className="tk-track">{[...ticker, ...ticker].map((t, i) => <span key={i} className="tk-item"><b>FT</b>{t}</span>)}</div>
        </div>
      )}

      <Hero slides={slides} />

      <FirstSteps steps={steps} />

      <div className="card pad bankrow">
        <div className="grow">
          <div className="b t15">Participation bank · {banked % 3}/3</div>
          <div className="t13 mut">+25 per ranked game, win or lose. Redeem every 3 games.</div>
        </div>
        <RedeemButton disabled={banked < 3} />
      </div>

      <div className="sec">Modes</div>
      <div className="grid2 rise">
        {MODES.filter((m) => m.pickup).map((m) => (
          <Tile key={m.id} href={`/games/new?mode=${m.id}`} title={m.name} sub={m.sub} h={104} locked={lvl < m.min} lockLabel={unlockLabel(m.min)} />
        ))}
      </div>

      <div className="sec">Competitions</div>
      <div className="stack">
        <Tile href="/championships" title="Championships" sub="Crew brackets · Pro · State · National" prop="trophy" ghost="CUP" h={150} />
        <div className="grid2">
          <Tile href="/goals" title="Goals" sub="Film it · level up" prop="ball" h={140} />
          <Tile href={me.stats.platinum ? "/league" : "/path"} title="The League" sub={me.stats.platinum ? "Your season" : "Platinum only"} ghost="LEAGUE" h={140}
            locked={!me.stats.platinum} lockLabel="Platinum" />
        </div>
      </div>

      <div className="row sec-row">
        <span className="sec">Open games</span><span className="sp" />
        <Link href="/games/new" className="t13 acc b">+ Create</Link>
      </div>
      {open.length === 0 ? <Empty>No open games right now. Be the first: create one at your court and your crew gets the call.</Empty> : (
        <div className="card list rise">
          {open.map((g) => {
            const players = g.game_players.filter((p) => p.side !== "scorekeeper").length;
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="crest alt gamerow-mode">{modeName(g.mode)}</span>
                <div className="grow ell">
                  <div className="b t15 ell">{g.courts?.name}</div>
                  <div className="t12 mut"><LocalTime iso={g.starts_at} /> · LVL {g.level_min}–{g.level_max} · {g.ranked ? "Ranked" : "Friendly"}</div>
                </div>
                <span className="t13 b">{g.mode === "training" ? players : `${players}/${sideSize(g.mode) * 2}`}</span>
              </Link>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
