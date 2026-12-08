import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, Crest, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { crewRecord } from "@/lib/crews";
import { requestCrew } from "@/app/actions/crew";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function CrewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const { data: c } = must(await supabase.from("crews").select("*").eq("id", id).maybeSingle(), "crews");
  if (!c) notFound();
  const [members, rec, req, titles] = await Promise.all([
    supabase.from("crew_members").select("user_id,role,profiles(display_name,handle)").eq("crew_id", id).limit(30),
    crewRecord(supabase, id),
    supabase.from("crew_requests").select("crew_id").eq("crew_id", id).eq("user_id", me.id).maybeSingle(),
    supabase.from("tournaments").select("id,name,official").eq("winner_crew", id).eq("status", "finished").order("official", { ascending: false }).limit(12),
  ]);
  const isMine = me.crew?.id === id;
  return (
    <Screen>
      <Top title="CREW" back="/crew" />
      <div className="card tier pad row g12">
        <Crest tag={c.tag} size={64} />
        <div className="grow"><div className="h fs30">{c.name}</div><div className="t13 mut">{c.area ?? ""} · {rec.w}W {rec.d}D {rec.l}L</div></div>
      </div>
      {(titles.data ?? []).length > 0 && (
        <div className="row g8 mt12" style={{ flexWrap: "wrap" }}>
          {titles.data!.map((t) => <Link key={t.id} href={`/championships/${t.id}`} className="title-chip">🏆 {t.name}{t.official ? " · Official" : ""}</Link>)}
        </div>
      )}
      <div className="stack mt12">
        {isMine ? <Link href="/crew" className="btn sec">This is your crew</Link> :
          me.crew?.role === "captain" && !c.event_id && c.youth === me.crew.youth ? <Link href={`/games/new?away=${id}`} className="btn pri">Challenge {c.name}</Link> :
          !me.crew && (req.data ? <span className="btn sec">Request sent</span> : c.open && <Form action={requestCrew}><input type="hidden" name="crew" value={id} /><Submit>Ask to join</Submit></Form>)}
      </div>
      {rec.zones.length > 0 && <><div className="sec">Zones held</div><div className="card list">{rec.zones.map((z) => <div key={z.zone_id} className="li"><span className="b t15 grow">{z.name}</span><span className="h acc fs22">{z.share}%</span></div>)}</div></>}
      {c.event_id && <p className="t13 mut mt12">A team drafted for an official Venze event. <Link href={`/championships/${c.event_id}`} className="ul">See the event</Link>.</p>}
      {!c.event_id && <div className="sec">Members</div>}
      {!c.event_id && <div className="card list">
        {(members.data ?? []).map((m) => (
          <Link key={m.user_id} href={m.profiles ? `/u/${m.profiles.handle}` : "#"} className="li">
            <Avatar name={m.profiles?.display_name ?? "Player"} size={36} /><span className="b t15 grow">{m.profiles?.display_name ?? "Player"}</span>{m.role === "captain" && <span className="pill acc">Captain</span>}
          </Link>
        ))}
        {(members.data ?? []).length === 0 && <div className="li t13 mut">Members of youth crews are only visible to the crew.</div>}
      </div>}
    </Screen>
  );
}
