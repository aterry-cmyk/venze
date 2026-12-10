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
import { getT } from "@/lib/i18n/server";

export default async function CrewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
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
      <Top title={t("EQUIPO")} back="/crew" />
      <div className="card tier pad row g12">
        <Crest tag={c.tag} size={64} />
        <div className="grow"><div className="h fs30">{c.name}</div><div className="t13 mut">{c.area ?? ""} · {t("{w}G {d}E {l}P", { w: rec.w, d: rec.d, l: rec.l })}</div></div>
      </div>
      {(titles.data ?? []).length > 0 && (
        <div className="row g8 mt12" style={{ flexWrap: "wrap" }}>
          {titles.data!.map((x) => <Link key={x.id} href={`/championships/${x.id}`} className="title-chip">🏆 {x.name}{x.official ? ` · ${t("Oficial")}` : ""}</Link>)}
        </div>
      )}
      <div className="stack mt12">
        {isMine ? <Link href="/crew" className="btn sec">{t("Es tu equipo")}</Link> :
          me.crew?.role === "captain" && !c.event_id && c.youth === me.crew.youth ? <Link href={`/games/new?away=${id}`} className="btn pri">{t("Retar a {name}", { name: c.name })}</Link> :
          !me.crew && (req.data ? <span className="btn sec">{t("Solicitud enviada")}</span> : c.open && <Form action={requestCrew}><input type="hidden" name="crew" value={id} /><Submit>{t("Pedir entrar")}</Submit></Form>)}
      </div>
      {rec.zones.length > 0 && <><div className="sec">{t("Zonas que domina")}</div><div className="card list">{rec.zones.map((z) => <div key={z.zone_id} className="li"><span className="b t15 grow">{z.name}</span><span className="h acc fs22">{z.share}%</span></div>)}</div></>}
      {c.event_id && <p className="t13 mut mt12">{t("Equipo armado en el draft de un evento oficial de Venze.")} <Link href={`/championships/${c.event_id}`} className="ul">{t("Ver el evento")}</Link>.</p>}
      {!c.event_id && <div className="sec">{t("Jugadores")}</div>}
      {!c.event_id && <div className="card list">
        {(members.data ?? []).map((m) => (
          <Link key={m.user_id} href={m.profiles ? `/u/${m.profiles.handle}` : "#"} className="li">
            <Avatar name={m.profiles?.display_name ?? t("Jugador")} size={36} /><span className="b t15 grow">{m.profiles?.display_name ?? t("Jugador")}</span>{m.role === "captain" && <span className="pill acc">{t("Capitán")}</span>}
          </Link>
        ))}
        {(members.data ?? []).length === 0 && <div className="li t13 mut">{t("Los jugadores de equipos juveniles solo los ve su equipo.")}</div>}
      </div>}
    </Screen>
  );
}
