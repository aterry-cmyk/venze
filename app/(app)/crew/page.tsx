import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, Crest, Empty, Lvl, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { crewRecord } from "@/lib/crews";
import { tierFor } from "@/lib/tiers";
import { answerRequest, leaveCrew, requestCrew, setRole } from "@/app/actions/crew";
import { Screen } from "@/components/motion/Screen";

export default async function CrewHome({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const { q } = await searchParams;

  if (!me.crew) {
    let query = supabase.from("crews").select("id,name,tag,area,open,youth").eq("youth", me.profile.is_minor).order("created_at", { ascending: false }).limit(30);
    if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
    const [{ data: crews }, { data: reqs }] = await Promise.all([query, supabase.from("crew_requests").select("crew_id").eq("user_id", me.id)]);
    const asked = new Set((reqs ?? []).map((r) => r.crew_id));
    return (
      <Screen>
        <Top title="CREW" />
        <div className="card tier pad">
          <div className="h" style={{ fontSize: 28 }}>Find your crew</div>
          <p className="t14 mut mt8">Crews play together, hold zones on the map and enter championships.{me.profile.is_minor ? " You'll see youth crews (under 16) only." : ""}</p>
          <Link href="/crews/new" className="btn pri mt12">Start your own crew</Link>
        </div>
        <form className="row g8 mt16"><input className="input" name="q" defaultValue={q} placeholder="Search crews" /><button className="btn sec inline">Search</button></form>
        <div className="card list mt12">
          {(crews ?? []).map((c) => (
            <div key={c.id} className="li">
              <Crest tag={c.tag} size={42} />
              <Link href={`/crews/${c.id}`} style={{ flex: 1, minWidth: 0 }}><div className="b t15 ell">{c.name}</div><div className="t12 mut">{c.area ?? "—"}{c.open ? "" : " · Invite only"}</div></Link>
              {asked.has(c.id) ? <span className="pill acc">Sent</span> : c.open && (
                <Form action={requestCrew} className=""><input type="hidden" name="crew" value={c.id} /><Submit small>Join</Submit></Form>
              )}
            </div>
          ))}
          {(crews ?? []).length === 0 && <div className="li t14 mut">No crews yet{q ? " with that name" : ""}. Start one.</div>}
        </div>
      </Screen>
    );
  }

  const crew = me.crew;
  const captain = crew.role === "captain";
  const [members, requests, rec] = await Promise.all([
    supabase.from("crew_members").select("user_id,role,profiles(display_name,handle,player_stats(level,platinum))").eq("crew_id", crew.id)
      .order("role").limit(30),
    captain ? supabase.from("crew_requests").select("user_id,profiles(display_name,handle)").eq("crew_id", crew.id) : Promise.resolve({ data: [] }),
    crewRecord(supabase, crew.id),
  ]);
  return (
    <Screen>
      <Top title="CREW" right={<Link href="/crew/chat" className="iconbtn glass dark" aria-label="Crew chat"><Icon name="chat" /></Link>} />
      <div className="card tier pad row g12">
        <Crest tag={crew.tag} size={64} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="h ell" style={{ fontSize: 30 }}>{crew.name}</div>
          <div className="t13 mut">{crew.area ?? ""}{crew.youth ? " · Youth crew" : ""} · {captain ? "Captain" : "Member"}</div>
        </div>
      </div>
      <div className="grid3 mt12">
        {[["Wins", rec.w], ["Draws", rec.d], ["Losses", rec.l]].map(([l, v]) => (
          <div key={l} className="card pad center"><div className="num" style={{ fontSize: 30 }}>{v}</div><div className="t12 mut">{l}</div></div>
        ))}
      </div>
      <div className="grid2 mt12">
        <Link href="/games/new?mode=5v5" className="btn pri">{captain ? "Challenge a crew" : "New game"}</Link>
        <Link href="/zones" className="btn sec">Zones</Link>
      </div>

      {rec.zones.length > 0 && (
        <><div className="sec">Zones you hold</div>
          <div className="card list">{rec.zones.map((z) => (
            <div key={z.zone_id} className="li"><Icon name="flag" /><span className="b t15" style={{ flex: 1 }}>{z.name}</span><span className="h acc" style={{ fontSize: 22 }}>{z.share}%</span></div>
          ))}</div></>
      )}

      {captain && (requests.data ?? []).length > 0 && (
        <><div className="sec">Requests</div>
          <div className="card list">{requests.data!.map((r) => (
            <div key={r.user_id} className="li">
              <Avatar name={r.profiles?.display_name ?? "Player"} size={36} />
              <span className="b t15" style={{ flex: 1 }}>{r.profiles?.display_name}</span>
              <Form action={answerRequest} className=""><input type="hidden" name="crew" value={crew.id} /><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="accept" value="1" /><Submit small>Accept</Submit></Form>
              <Form action={answerRequest} className=""><input type="hidden" name="crew" value={crew.id} /><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="accept" value="0" /><Submit small kind="sec">No</Submit></Form>
            </div>
          ))}</div></>
      )}

      <div className="sec">Members · {members.data?.length ?? 0}</div>
      {(members.data ?? []).length === 0 ? <Empty>Just you so far.</Empty> : (
        <div className="card list">
          {members.data!.map((m) => {
            const st = m.profiles?.player_stats;
            const t = tierFor(st?.level ?? 0, st?.platinum ?? false);
            return (
              <div key={m.user_id} className="li">
                <Avatar name={m.profiles?.display_name ?? "Player"} size={38} />
                <Link href={m.profiles ? `/u/${m.profiles.handle}` : "#"} style={{ flex: 1, minWidth: 0 }}>
                  <div className="b t15 ell">{m.profiles?.display_name ?? "Player"}{m.user_id === me.id ? " (you)" : ""}</div>
                  <Lvl tier={t} level={st?.level ?? 0} />
                </Link>
                {m.role === "captain" && <span className="pill acc">Captain</span>}
                {captain && m.user_id !== me.id && (
                  <details style={{ position: "relative" }}><summary className="iconbtn" aria-label="More"><Icon name="more" /></summary>
                    <div className="card pad stack" style={{ position: "absolute", right: 0, zIndex: 5, width: 180 }}>
                      <Form action={setRole} className=""><input type="hidden" name="user" value={m.user_id} /><input type="hidden" name="role" value={m.role === "captain" ? "member" : "captain"} /><Submit small kind="sec">{m.role === "captain" ? "Make member" : "Make captain"}</Submit></Form>
                      <Form action={setRole} className=""><input type="hidden" name="user" value={m.user_id} /><input type="hidden" name="role" value="remove" /><Submit small kind="sec">Remove</Submit></Form>
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
      <Form action={leaveCrew} className="mt24"><Submit kind="sec" small>Leave crew</Submit></Form>
    </Screen>
  );
}
