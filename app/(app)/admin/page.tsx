import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { createEvent } from "@/app/actions/events";
import { CourtPicker } from "@/components/CourtPicker";
import { TzField, WhenFields } from "@/components/LocalTime";
import { Screen } from "@/components/motion/Screen";

export default async function Admin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const q = (await searchParams).q?.toLowerCase().replace(/[^a-z0-9_.]/g, "");
  const [disputes, reports, player, events, courts] = await Promise.all([
    supabase.from("disputes").select("id,reason,game_id,games(id,home_score,away_score,mode,tournament_id,score_reports(role,home_score,away_score))").is("resolved_at", null).order("created_at").limit(30),
    supabase.from("reports").select("id,reason,post_id,user_id,created_at").is("handled_at", null).order("created_at").limit(50),
    q ? supabase.from("profiles").select("id,handle,display_name,player_stats(level,verified,platinum)").eq("handle", q).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("tournaments").select("id,name,status,kickoff_at,prize_paid_at,tournament_entries(count)").eq("official", true).order("kickoff_at", { ascending: false }).limit(20),
    supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60),
  ]);
  return (
    <Screen>
      <Top title="STAFF" back="/me" />
      <div className="sec">Official events</div>
      {(events.data ?? []).length > 0 && (
        <div className="card list">{events.data!.map((t) => (
          <Link key={t.id} href={`/championships/${t.id}`} className="li">
            <div className="grow"><div className="b t15 ell">{t.name}</div><div className="t12 mut">{t.tournament_entries?.[0]?.count ?? 0}/8 crews · {t.status}{t.status === "finished" ? (t.prize_paid_at ? " · prize paid" : " · prize not paid") : ""}</div></div>
          </Link>
        ))}</div>
      )}
      <details className="card pad mt12">
        <summary className="b t15">Create an official event</summary>
        <Form action={createEvent} className="stack mt12">
          <p className="t13 mut">8 teams, two groups of four, top two to the semi-finals, then a final. Free entry; you fund the prize. Teams are either crews that register, or drafted live by 8 captains from players who enter solo.</p>
          <div className="field"><label htmlFor="ev-name">Name</label><input className="input" id="ev-name" name="name" minLength={3} maxLength={50} placeholder="Venze Launch Cup · Miami" required /></div>
          <div className="field"><label htmlFor="ev-slug">Public link</label><input className="input" id="ev-slug" name="slug" pattern="[a-z0-9-]{3,40}" placeholder="launch-cup-miami" required /><small className="t12 mut">venze-app.vercel.app/e/&lt;this&gt; · lowercase letters, numbers, dashes</small></div>
          <div className="grid2">
            <div className="field"><label htmlFor="ev-format">Format</label><select className="input" id="ev-format" name="format" defaultValue="5v5">{["3v3", "5v5", "7v7"].map((f) => <option key={f}>{f}</option>)}</select></div>
            <div className="field"><label htmlFor="ev-age">Minimum age</label><input className="input" id="ev-age" name="min_age" type="number" min={16} max={30} defaultValue={18} required /></div>
          </div>
          <CourtPicker fallback={courts.data ?? []} />
          <TzField />
          <WhenFields dateLabel="Event day" timeLabel="First kick-off" ahead={60 * 24 * 14} />
          <div className="field"><label htmlFor="ev-close">Registration closes</label><select className="input" id="ev-close" name="close_hours" defaultValue="24">
            <option value="2">2 hours before</option><option value="24">1 day before</option><option value="72">3 days before</option><option value="168">1 week before</option>
          </select></div>
          <div className="field"><label htmlFor="ev-prize">Prize</label><input className="input" id="ev-prize" name="prize" maxLength={80} defaultValue="$500 + trophy" /></div>
          <div className="field"><label htmlFor="ev-desc">About</label><textarea className="input" id="ev-desc" name="description" maxLength={600} rows={3} placeholder="Eight crews. One night. Groups, semis, final." /></div>
          <div className="field"><label htmlFor="ev-venue">At the venue</label><input className="input" id="ev-venue" name="venue_note" maxLength={120} placeholder="Gate on 5th St · bring flats · arrive 30 min early" /></div>
          <div className="field"><label>How teams form</label><div className="seg">
            <label><input type="radio" name="entry" value="crews" defaultChecked /><span>Crews register</span></label>
            <label><input type="radio" name="entry" value="draft" /><span>Player draft</span></label>
          </div></div>
          <details className="card pad">
            <summary className="b t14">Draft settings (player draft only)</summary>
            <div className="stack mt12">
              <div className="field"><label htmlFor="ev-draft">Draft night</label><select className="input" id="ev-draft" name="draft_hours" defaultValue="72">
                <option value="2">2 hours before kick-off</option><option value="24">1 day before</option><option value="72">3 days before</option><option value="168">1 week before</option>
              </select><small className="t12 mut">Entries close when you start the draft. Registration closing (above) doesn&apos;t apply.</small></div>
              <div className="grid2">
                <div className="field"><label htmlFor="ev-rounds">Rounds</label><select className="input" id="ev-rounds" name="rounds" defaultValue="6">{[2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} (team of {n + 1})</option>)}</select></div>
                <div className="field"><label htmlFor="ev-clock">Pick clock</label><select className="input" id="ev-clock" name="pick_seconds" defaultValue="90">{[45, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n}s</option>)}</select></div>
              </div>
            </div>
          </details>
          <label className="row g8 t14"><input type="checkbox" name="invite_only" className="check" /> Invite only (crew events: staff register the crews, e.g. the Final Four)</label>
          <Submit pending="Creating…">Create event</Submit>
        </Form>
      </details>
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
          <div key={r.id} className="li"><div className="grow"><div className="b t14">{r.reason}</div><div className="t12 mut">{r.post_id ? <Link href={`/p/${r.post_id}`}>Clip</Link> : "Player"}</div></div>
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
