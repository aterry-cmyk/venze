import Link from "@/components/motion/Go";
import { headers } from "next/headers";
import { Crest } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { LocalTime } from "@/components/LocalTime";
import { EventBoard, EventHero } from "@/components/EventBoard";
import { acceptWaiver, markPrizePaid, registerCrew, staffRegisterCrew, startEvent, withdrawCrew } from "@/app/actions/events";
import { addDraftTeam, enterDraft, leaveDraft, removeDraftTeam, startDraft } from "@/app/actions/draft";
import { POSITIONS } from "@/lib/draft";
import { WAIVER, registrationOpen, type PublicEvent } from "@/lib/events";
import { qrSvg } from "@/lib/qr";
import type { Me } from "@/lib/me";
import type { Row } from "@/lib/database.types";
import { db } from "@/lib/supabase/server";
import { must } from "@/lib/must";

type Supa = Awaited<ReturnType<typeof db>>;

/** An official Venze event, seen from inside the app: register, sign the waiver, run it. */
export async function EventView({ t, me, supabase, staffCrewTag }: { t: Row<"tournaments">; me: Me; supabase: Supa; staffCrewTag?: string }) {
  const { data } = must(await supabase.rpc("public_event", { p_slug: t.slug! }), "public_event");
  const e = data as unknown as PublicEvent;
  const myCrew = me.crew;
  const captain = myCrew?.role === "captain";
  const canRun = me.staff || t.created_by === me.id;
  const open = registrationOpen(e);
  const draft = t.entry === "draft";
  const entered = !draft && !!myCrew && e.crews.some((c) => c.tag === myCrew.tag);

  const [mine, roster, members, code, staffCrew, pool, teams] = await Promise.all([
    supabase.from("tournament_roster").select("crew_id,waiver_accepted_at,checked_in_at").eq("tournament_id", t.id).eq("user_id", me.id).maybeSingle(),
    myCrew ? supabase.from("tournament_roster").select("user_id,waiver_accepted_at,checked_in_at,profiles(display_name)").eq("tournament_id", t.id).eq("crew_id", myCrew.id) : null,
    captain && open && !t.invite_only ? supabase.from("crew_members").select("user_id,role,profiles(display_name,handle)").eq("crew_id", myCrew!.id).limit(40) : null,
    canRun && e.status !== "finished" ? supabase.rpc("event_code", { p_t: t.id }) : null,
    me.staff && staffCrewTag && !draft ? supabase.from("crews").select("id,name,tag,crew_members(user_id,profiles(display_name))").eq("tag", staffCrewTag.toUpperCase()).maybeSingle() : null,
    draft ? supabase.from("draft_pool").select("user_id").eq("tournament_id", t.id).eq("user_id", me.id).maybeSingle() : null,
    draft ? supabase.from("tournament_roster").select("crew_id,crews(name,tag),profiles(display_name,handle)").eq("tournament_id", t.id).eq("captain", true) : null,
  ]);
  const myTeam = draft && mine.data ? (teams?.data ?? []).find((x) => x.crew_id === mine.data!.crew_id)?.crews : null;
  const onRoster = new Set((roster?.data ?? []).map((r) => r.user_id));
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const checkInUrl = code?.data ? `${origin}/e/${e.slug}/in?code=${code.data}` : null;
  const qr = checkInUrl ? await qrSvg(checkInUrl) : null;

  return (
    <>
      <EventHero e={e} prizePaid={!!t.prize_paid_at} />
      <Link href={`/e/${e.slug}`} className="btn sec mt12"><Icon name="share" size={16} /> Public page to share</Link>

      {draft && (
        <>
          <Link href={`/e/${e.slug}/draft`} className={`btn ${t.draft_state === "live" ? "pri" : "sec"} mt12`}>
            {t.draft_state === "live" ? "The draft is live · watch now" : t.draft_state === "done" ? "See the draft results" : "Open the draft room"}
          </Link>
          <div className="card paper pad mt12 stack">
            <div className="b t15">How this event works</div>
            <p className="t14 lh155">Enter solo, no crew needed. Venze names {e.size} captains, and on draft night they pick their teams live, one player at a time{t.draft_at ? <>, from <LocalTime iso={t.draft_at} /></> : null}. {t.pick_seconds}s on the clock per pick, {t.draft_rounds} rounds, snake order.</p>
          </div>
          {myTeam && <div className="card pad mt12 row g12"><Crest tag={myTeam.tag} size={40} /><div className="grow t14"><b>You play for {myTeam.name}.</b> <span className="mut">{mine.data?.checked_in_at ? "Checked in." : "Scan the QR at the venue to check in."}</span></div></div>}
          {pool?.data && t.draft_state === "pool" && (
            <Form action={leaveDraft} className="card pad mt12 stack">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">You&apos;re in the draft pool</div>
              <p className="t13 mut">Captains will see your name, level and position. Watch the draft room on the night: you&apos;ll get a notification when you&apos;re picked.</p>
              <Submit kind="sec" small>Leave the draft</Submit>
            </Form>
          )}
          {!pool?.data && !mine.data && open && (
            <>
              <div className="sec">Enter the draft</div>
              <Form action={enterDraft} className="stack">
                <input type="hidden" name="t" value={t.id} />
                <div className="field"><label htmlFor="dr-pos">Position</label><select className="input" id="dr-pos" name="position" defaultValue={me.profile.position ?? ""}>
                  <option value="">Any</option>{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></div>
                <div className="field"><label htmlFor="dr-pitch">Your pitch to the captains</label><input className="input" id="dr-pitch" name="pitch" maxLength={140} placeholder="Left foot, never stops running." /></div>
                <div className="card paper waiver"><ol>{WAIVER.map((p) => <li key={p}>{p}</li>)}</ol></div>
                <label className="row g8 t14"><input type="checkbox" name="agree" className="check" required /> I agree to the waiver, and to my name, level and position being shown on the public draft board</label>
                <Submit pending="Entering…">Enter the draft</Submit>
              </Form>
            </>
          )}
        </>
      )}

      {/* the player */}
      {!draft && mine.data && !mine.data.waiver_accepted_at && (
        <>
          <div className="sec">Your waiver</div>
          <div className="card paper waiver"><ol>{WAIVER.map((p) => <li key={p}>{p}</li>)}</ol></div>
          <Form action={acceptWaiver} className="stack mt12">
            <input type="hidden" name="t" value={t.id} />
            <label className="row g8 t14"><input type="checkbox" name="agree" className="check" required /> I&apos;ve read it and I agree</label>
            <Submit pending="Saving…">Accept waiver</Submit>
          </Form>
        </>
      )}
      {!draft && mine.data?.waiver_accepted_at && (
        <div className="card pad mt12 row g12">
          <Icon name="check" />
          <div className="grow t14"><b>You&apos;re on the roster.</b> <span className="mut">Waiver signed{mine.data.checked_in_at ? " · checked in" : ". Scan the QR at the venue to check in."}</span></div>
        </div>
      )}

      {/* the captain */}
      {!draft && captain && open && !t.invite_only && members?.data && (
        <>
          <div className="sec">{entered ? "Your roster" : `Register ${myCrew!.name}`}</div>
          <Form action={registerCrew} className="stack">
            <input type="hidden" name="t" value={t.id} />
            <div className="card list">
              {members.data.map((m) => (
                <label key={m.user_id} className="ev-roster">
                  <input type="checkbox" name="u" value={m.user_id} className="check" defaultChecked={entered ? onRoster.has(m.user_id) : true} />
                  <span className="b t14 grow ell">{m.profiles?.display_name ?? "Player"}</span>
                  {m.role === "captain" && <span className="pill acc">Captain</span>}
                </label>
              ))}
            </div>
            <p className="t12 mut">Pick {t.roster_min}–{t.roster_max} players, all {e.min_age} or older on event day. Each one accepts the waiver in the app before they can play.</p>
            <Submit pending="Saving…">{entered ? "Update roster" : `Register ${myCrew!.name}`}</Submit>
          </Form>
          {entered && <Form action={withdrawCrew} className="mt8"><input type="hidden" name="t" value={t.id} /><Submit kind="sec">Withdraw the crew</Submit></Form>}
        </>
      )}
      {captain && entered && (roster?.data ?? []).length > 0 && (
        <>
          <div className="sec">Waivers · {(roster!.data ?? []).filter((r) => r.waiver_accepted_at).length}/{roster!.data!.length}</div>
          <div className="card list">
            {roster!.data!.map((r) => (
              <div key={r.user_id} className="li">
                <span className="b t14 grow ell">{r.profiles?.display_name ?? "Player"}</span>
                <span className={`pill ${r.waiver_accepted_at ? "acc" : ""}`}>{r.checked_in_at ? "Checked in" : r.waiver_accepted_at ? "Signed" : "Waiting"}</span>
              </div>
            ))}
          </div>
          <p className="t12 mut mt8">The crew needs {t.roster_min} signed waivers before kick-off to play.</p>
        </>
      )}
      {!draft && !myCrew && open && !t.invite_only && <p className="t13 mut mt12">Crew captains register their crew. <Link href="/crew" className="ul">Find or start a crew</Link>.</p>}
      {!draft && myCrew && !captain && !entered && open && !t.invite_only && <p className="t13 mut mt12">Ask your captain to register {myCrew.name}.</p>}
      {!draft && t.invite_only && e.status === "registration" && !entered && <p className="t13 mut mt12">Invite only: Venze registers the qualified crews.</p>}

      {/* the organiser */}
      {canRun && (
        <>
          <div className="sec">Run the event</div>
          {qr && (
            <div className="card pad stack">
              <div className="b t15">Check-in QR</div>
              <p className="t13 mut">Print it or show it at the venue. Players scan it, sign in and they&apos;re checked in for all their games. Opens 3 hours before kick-off.</p>
              <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
              <div className="center mono">Code {code!.data}</div>
            </div>
          )}
          {draft && me.staff && t.draft_state === "pool" && (
            <div className="card pad stack mt12">
              <div className="b t15">Captains · {(teams?.data ?? []).length}/{e.size}</div>
              <p className="t13 mut">Name {e.size} captains from the pool ({e.pool} entered). Each captain leads one team; the pick order is drawn at random when the draft starts.</p>
              {(teams?.data ?? []).length > 0 && (
                <div className="card list">
                  {teams!.data!.map((x) => (
                    <Form key={x.crew_id} action={removeDraftTeam} className="li">
                      <input type="hidden" name="t" value={t.id} /><input type="hidden" name="crew" value={x.crew_id} />
                      <Crest tag={x.crews?.tag ?? "?"} size={30} />
                      <div className="grow" style={{ minWidth: 0 }}><div className="b t14 ell">{x.crews?.name}</div><div className="t12 mut">@{x.profiles?.handle}</div></div>
                      <Submit small kind="sec">Remove</Submit>
                    </Form>
                  ))}
                </div>
              )}
              {(teams?.data ?? []).length < e.size && (
                <Form action={addDraftTeam} className="stack">
                  <input type="hidden" name="t" value={t.id} />
                  <div className="field"><label htmlFor="cap-h">Captain (username, must be in the pool)</label><input className="input" id="cap-h" name="captain" placeholder="@username" required /></div>
                  <div className="grid2">
                    <div className="field"><label htmlFor="cap-n">Team name</label><input className="input" id="cap-n" name="name" minLength={3} maxLength={30} required /></div>
                    <div className="field"><label htmlFor="cap-t">Tag</label><input className="input" id="cap-t" name="tag" pattern="[A-Za-z0-9]{2,3}" maxLength={3} placeholder="NS" required /></div>
                  </div>
                  <Submit small kind="sec">Name captain</Submit>
                </Form>
              )}
              <Form action={startDraft} className="stack"><input type="hidden" name="t" value={t.id} /><Submit pending="Starting…">Start the draft</Submit></Form>
            </div>
          )}
          {e.status === "registration" && (!draft || t.draft_state === "done") && (
            <Form action={startEvent} className="card pad stack mt12">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">Draw the groups</div>
              <p className="t13 mut">Needs all {e.size} crews, each with {t.roster_min} signed waivers. Groups A and B are drawn at random; group games run every 30 minutes on two pitches from kick-off, semis at +1h40, final at +2h20.</p>
              <Submit kind="sec" pending="Drawing…">Start the event</Submit>
            </Form>
          )}
          {me.staff && e.status === "finished" && !t.prize_paid_at && (
            <Form action={markPrizePaid} className="card pad stack mt12">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">Prize</div>
              <p className="t13 mut">Pay the winning captain outside the app, then record it here.</p>
              <Submit kind="sec">Mark prize as paid</Submit>
            </Form>
          )}
          {me.staff && e.status === "registration" && !draft && (
            <div className="card pad stack mt12">
              <div className="b t15">Register a crew for them</div>
              <p className="t13 mut">For invited or qualified crews. The players still accept the waiver themselves.</p>
              <form className="row g8"><input className="input" name="crew" defaultValue={staffCrewTag} placeholder="Crew tag" maxLength={4} /><button className="btn sec inline">Find</button></form>
              {staffCrewTag && !staffCrew?.data && <p className="t13 mut">No crew with that tag.</p>}
              {staffCrew?.data && (
                <Form action={staffRegisterCrew} className="stack">
                  <input type="hidden" name="t" value={t.id} /><input type="hidden" name="crew" value={staffCrew.data.id} />
                  <div className="row g8"><Crest tag={staffCrew.data.tag} size={30} /><span className="b">{staffCrew.data.name}</span></div>
                  <div className="card list">
                    {staffCrew.data.crew_members.map((m) => (
                      <label key={m.user_id} className="ev-roster"><input type="checkbox" name="u" value={m.user_id} className="check" defaultChecked /><span className="t14 grow ell">{m.profiles?.display_name ?? "Player"}</span></label>
                    ))}
                  </div>
                  <Submit kind="sec">Register {staffCrew.data.name}</Submit>
                </Form>
              )}
            </div>
          )}
        </>
      )}

      <EventBoard e={e} gameHref={(id) => `/games/${id}`} />
    </>
  );
}
