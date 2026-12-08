import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { Screen } from "@/components/motion/Screen";

export default async function Admin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const q = (await searchParams).q?.toLowerCase().replace(/[^a-z0-9_.]/g, "");
  const [disputes, reports, player] = await Promise.all([
    supabase.from("disputes").select("id,reason,game_id,games(id,home_score,away_score,mode,tournament_id,score_reports(role,home_score,away_score))").is("resolved_at", null).order("created_at").limit(30),
    supabase.from("reports").select("id,reason,post_id,user_id,created_at").is("handled_at", null).order("created_at").limit(50),
    q ? supabase.from("profiles").select("id,handle,display_name,player_stats(level,verified,platinum)").eq("handle", q).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return (
    <Screen>
      <Top title="STAFF" back="/me" />
      <div className="sec">Disputed games</div>
      {(disputes.data ?? []).length === 0 ? <Empty>No open disputes.</Empty> : disputes.data!.map((d) => (
        <div key={d.id} className="card pad mt8">
          <Link href={`/games/${d.game_id}`} className="b t15">Game · {d.games?.mode}</Link>
          <div className="t13 mut">{d.reason}</div>
          <div className="t13 mt8">{d.games?.score_reports?.map((r) => `${r.role}: ${r.home_score}–${r.away_score}`).join(" · ")}</div>
          <Form action={staffAction} className="row g8 mt12"><input type="hidden" name="a" value="resolve" /><input type="hidden" name="game" value={d.game_id} />
            <input className="input" name="home" type="number" min={0} placeholder="Home" required /><input className="input" name="away" type="number" min={0} placeholder="Away" required />
            <Submit small>Confirm</Submit></Form>
        </div>
      ))}
      <div className="sec">Reports</div>
      {(reports.data ?? []).length === 0 ? <Empty>No open reports.</Empty> : (
        <div className="card list">{reports.data!.map((r) => (
          <div key={r.id} className="li"><div style={{ flex: 1 }}><div className="b t14">{r.reason}</div><div className="t12 mut">{r.post_id ? <Link href={`/p/${r.post_id}`}>Clip</Link> : "Player"}</div></div>
            {r.post_id && <Form action={staffAction} className=""><input type="hidden" name="a" value="hide" /><input type="hidden" name="post" value={r.post_id} /><Submit small kind="sec">Hide clip</Submit></Form>}
          </div>
        ))}</div>
      )}
      <div className="sec">Player</div>
      <form className="row g8"><input className="input" name="q" defaultValue={q} placeholder="username" /><button className="btn sec inline">Find</button></form>
      {player.data && (
        <div className="card pad mt8">
          <div className="b t15">{player.data.display_name} · @{player.data.handle} · LVL {player.data.player_stats?.level}</div>
          <div className="grid2 mt12">
            <Form action={staffAction}><input type="hidden" name="a" value="verify" /><input type="hidden" name="user" value={player.data.id} /><input type="hidden" name="v" value={player.data.player_stats?.verified ? "0" : "1"} /><Submit small kind="sec">{player.data.player_stats?.verified ? "Unverify" : "Verify"}</Submit></Form>
            {!player.data.player_stats?.platinum && <Form action={staffAction}><input type="hidden" name="a" value="invite" /><input type="hidden" name="user" value={player.data.id} /><Submit small kind="sec">Invite to Platinum</Submit></Form>}
          </div>
        </div>
      )}
    </Screen>
  );
}
