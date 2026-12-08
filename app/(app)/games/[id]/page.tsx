import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, BT, Crest, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { CheckIn } from "@/components/CheckIn";
import { Chat } from "@/components/Chat";
import { LocalTime } from "@/components/LocalTime";
import { MatchdayIntro, ResultMoment } from "@/components/motion/Moments";
import { CountUp } from "@/components/motion/CountUp";
import { GAME_SELECT, STATUS_LABEL, scoreReportsOpen } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import { cancelGame, disputeGame, joinGame, leaveGame, reportScore } from "@/app/actions/game";
import { Screen } from "@/components/motion/Screen";

export default async function Game({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const { data: g } = await supabase.from("games").select(GAME_SELECT).eq("id", id).maybeSingle();
  if (!g) notFound();
  const ids = g.game_players.map((p) => p.user_id);
  const [profiles, reports, ledger, msgs, banked] = await Promise.all([
    supabase.from("profiles").select("id,display_name,handle").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]),
    supabase.from("score_reports").select("*").eq("game_id", id),
    supabase.from("points_ledger").select("amount,kind").eq("game_id", id).eq("user_id", me.id),
    supabase.from("messages").select("id,user_id,body,created_at").eq("game_id", id).order("id").limit(100),
    supabase.from("participation_bank").select("game_id").eq("game_id", id).eq("user_id", me.id).maybeSingle(),
  ]);
  const names = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.display_name]));
  const handles = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.handle]));
  const mine = g.game_players.find((p) => p.user_id === me.id);
  const side = (s: string) => g.game_players.filter((p) => p.side === s);
  const keeper = side("scorekeeper")[0];
  const size = sideSize(g.mode);
  const kicked = scoreReportsOpen(g.starts_at);
  const open = g.status === "scheduled";
  const canReport = !!mine?.checked_in_at && (mine.captain || mine.side === "scorekeeper") && kicked && (open || g.status === "awaiting") && g.mode !== "training";
  const first = reports.data?.[0];
  const myReport = reports.data?.find((r) => r.reporter === me.id);
  const earned = (ledger.data ?? []).reduce((s, r) => s + r.amount, 0);
  const canHome = !g.home_crew;
  const canAway = g.mode !== "training" && !g.away_crew;
  const myCrewSide = me.crew && (me.crew.id === g.home_crew || me.crew.id === g.away_crew);
  const final = g.status === "confirmed" && g.mode !== "training";
  const homeName = g.home?.name ?? "Home", awayName = g.away?.name ?? (g.mode === "training" ? "" : "Away");

  const roster = (s: "home" | "away") => (
    <div className="card list">
      {side(s).map((p) => (
        <Link key={p.user_id} href={handles[p.user_id] ? `/u/${handles[p.user_id]}` : "#"} className="li">
          <Avatar name={names[p.user_id] ?? "Player"} size={34} />
          <span className="t14 b ell" style={{ flex: 1 }}>{names[p.user_id] ?? "Player"}</span>
          {p.captain && <span className="pill acc">C</span>}
          {p.checked_in_at && <span style={{ color: "var(--a)" }} title="Checked in"><Icon name="check" size={18} /></span>}
        </Link>
      ))}
      {side(s).length === 0 && <div className="li t13 mut">No one yet</div>}
    </div>
  );

  const result = g.home_score == null || g.away_score == null ? null : g.home_score > g.away_score ? "home" : g.away_score > g.home_score ? "away" : g.tiebreak ?? "draw";
  return (
    <Screen>
      <MatchdayIntro game={id} play={!!mine?.checked_in_at && open} home={homeName} away={awayName || "Training"}
        homeTag={g.home?.tag ?? "H"} awayTag={g.away?.tag ?? "A"} mode={modeName(g.mode)} court={g.courts?.name ?? ""} />
      <ResultMoment game={id} play={final && !!mine && mine.side !== "scorekeeper"} home={homeName} away={awayName}
        homeScore={g.home_score ?? 0} awayScore={g.away_score ?? 0} points={earned} banked={!!banked.data}
        won={result === "draw" ? null : mine?.side === result} />
      <Top title={modeName(g.mode).toUpperCase()} back="/play" right={<span className={`pill ${g.status === "scheduled" ? "acc" : g.status === "disputed" ? "live" : ""}`}>{STATUS_LABEL[g.status]}</span>} />

      <div className="card tier pad center">
        <div className="row" style={{ justifyContent: "space-around" }}>
          <div className="stack" style={{ alignItems: "center", gap: 6, width: 110 }}>
            <Crest tag={g.home?.tag ?? "H"} size={58} />
            <span className="t13 b ell" style={{ maxWidth: 110 }}>{homeName}</span>
          </div>
          {final ? <span className="score gradtext">{g.home_score}–{g.away_score}</span> : <BT size={34}>{g.mode === "training" ? "TRAIN" : "VS"}</BT>}
          {g.mode !== "training" && (
            <div className="stack" style={{ alignItems: "center", gap: 6, width: 110 }}>
              <Crest tag={g.away?.tag ?? "A"} size={58} alt />
              <span className="t13 b ell" style={{ maxWidth: 110 }}>{awayName}</span>
            </div>
          )}
        </div>
        {g.tiebreak && <div className="t12 mut mt8">Won on penalties by {g.tiebreak === "home" ? homeName : awayName}</div>}
        <div className="t13 mut mt12 row g6" style={{ justifyContent: "center" }}>
          <Icon name="clock" size={14} /><LocalTime iso={g.starts_at} /> · {g.duration_min} min · <Icon name="pin" size={14} />{g.courts?.name}
        </div>
        <div className="t12 mut2 mt8">{g.ranked ? "Ranked" : "Friendly"} · LVL {g.level_min}–{g.level_max}{g.notes ? ` · ${g.notes}` : ""}</div>
        {g.status === "confirmed" && mine && <div className="mt12 h gradtext" style={{ fontSize: 26 }}>{earned > 0 ? <><CountUp to={earned} prefix="+" /> points{banked.data ? " · +25 banked" : ""}</> : banked.data ? "+25 banked for playing" : g.mode === "training" ? "No points (needs 2 checked in, 1 hour)" : "No points this game"}</div>}
      </div>

      {/* actions */}
      <div className="stack mt12">
        {!mine && open && (myCrewSide ? (
          <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="crew" /><Submit>Join with {me.crew!.name}</Submit></Form>
        ) : (canHome || canAway) && (
          <div className={canHome && canAway ? "grid2" : "stack"}>
            {canHome && <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="home" /><Submit>{g.mode === "training" ? "Join training" : `Join ${homeName}`}</Submit></Form>}
            {canAway && <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="away" /><Submit kind={canHome ? "sec" : "pri"}>Join {awayName}</Submit></Form>}
          </div>
        ))}
        {!mine && open && g.ranked && g.mode !== "training" && !keeper && (
          <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="scorekeeper" />
            <Submit kind="sec"><Icon name="whistle" /> Keep score · +25</Submit></Form>
        )}
        {mine && !mine.checked_in_at && (open || g.status === "awaiting") && <CheckIn game={id} />}
        {mine?.checked_in_at && open && !kicked && <p className="okmsg center">You&apos;re checked in. Report the score after kick-off.</p>}
        {canReport && (
          <div className="card pad">
            {g.status === "awaiting" && first && !myReport ? (
              <>
                <div className="b t15">{first.role === "scorekeeper" ? "The scorekeeper" : "The other captain"} reported {first.home_score}–{first.away_score}</div>
                <Form action={reportScore} className="stack mt12">
                  <input type="hidden" name="game" value={id} /><input type="hidden" name="home" value={first.home_score} /><input type="hidden" name="away" value={first.away_score} />
                  {first.tiebreak && <input type="hidden" name="tiebreak" value={first.tiebreak} />}
                  <Submit>Confirm {first.home_score}–{first.away_score}</Submit>
                </Form>
                <p className="t12 mut mt12">Wrong score? Report what really happened:</p>
              </>
            ) : <div className="b t15">{myReport ? `You reported ${myReport.home_score}–${myReport.away_score}. Change it?` : "Report the final score"}</div>}
            <Form action={reportScore} className="stack mt12">
              <input type="hidden" name="game" value={id} />
              <div className="row g10">
                <div className="field" style={{ flex: 1 }}><label htmlFor="home">{homeName}</label><input className="input" id="home" name="home" type="number" min={0} max={99} required style={{ fontSize: 24, textAlign: "center" }} /></div>
                <BT size={24}>–</BT>
                <div className="field" style={{ flex: 1 }}><label htmlFor="away">{awayName}</label><input className="input" id="away" name="away" type="number" min={0} max={99} required style={{ fontSize: 24, textAlign: "center" }} /></div>
              </div>
              {g.tournament_id && (
                <div className="field"><label>If level, who won on penalties?</label>
                  <div className="seg"><label><input type="radio" name="tiebreak" value="home" /><span>{homeName}</span></label><label><input type="radio" name="tiebreak" value="away" /><span>{awayName}</span></label></div>
                </div>
              )}
              <Submit kind={g.status === "awaiting" ? "sec" : "pri"}>Send score</Submit>
            </Form>
          </div>
        )}
        {g.status === "awaiting" && mine && (mine.captain || mine.side === "scorekeeper") && (
          <details className="card pad"><summary className="b t14">Dispute this result</summary>
            <Form action={disputeGame} className="stack mt12">
              <input type="hidden" name="game" value={id} />
              <textarea className="input" name="reason" minLength={3} maxLength={300} placeholder="What happened? Add a clip on the feed if you have one." required />
              <Submit kind="sec">Send dispute</Submit>
            </Form>
          </details>
        )}
        {g.status === "awaiting" && <p className="t12 mut center">Counts automatically 2 hours after the first report unless someone disputes.</p>}
        {g.status === "disputed" && <p className="t13 mut center">The reports don&apos;t match. The Venze team reviews it and confirms the real score. False reports cost fair-play points.</p>}
        {mine && open && !mine.checked_in_at && (
          <div className="grid2">
            <Form action={leaveGame}><input type="hidden" name="game" value={id} /><Submit kind="sec" small>Leave game</Submit></Form>
            {g.created_by === me.id && !g.tournament_id && <Form action={cancelGame}><input type="hidden" name="game" value={id} /><Submit kind="sec" small>Cancel game</Submit></Form>}
          </div>
        )}
      </div>

      <div className="sec">{homeName} · {side("home").length}/{g.mode === "training" ? "∞" : size}</div>
      {roster("home")}
      {g.mode !== "training" && <><div className="sec">{awayName} · {side("away").length}/{size}</div>{roster("away")}</>}
      {keeper && <p className="t13 mut mt12 row g6"><Icon name="whistle" size={16} /> Scorekeeper: {names[keeper.user_id] ?? "Player"}{keeper.checked_in_at ? " · checked in" : ""}</p>}

      {mine && !me.profile.is_minor && (
        <>
          <div className="sec">Game chat</div>
          <Chat gameId={id} me={me.id} initial={msgs.data ?? []} names={names} bar={false} />
        </>
      )}
    </Screen>
  );
}
