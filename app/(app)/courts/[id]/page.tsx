import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Crest, Empty, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LocalTime } from "@/components/LocalTime";
import { GAME_SELECT, capacity } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import {perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

const SURFACE: Record<string, string> = { turf: "Sintético", grass: "Pasto natural", concrete: "Cemento", futsal: "Futsal", sand: "Arena", indoor: "Techada" };

/** A WhatsApp link for a Peruvian number (9 digits starting with 9), else a phone link. */
function contactLink(contact: string) {
  const digits = contact.replace(/\D/g, "");
  const pe = digits.length === 9 && digits.startsWith("9") ? `51${digits}` : digits.startsWith("51") && digits.length === 11 ? digits : null;
  return pe ? { href: `https://wa.me/${pe}`, label: "WhatsApp" } : digits.length >= 6 ? { href: `tel:${digits}`, label: "Llamar" } : null;
}

export default async function Court({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const { data: c } = must(await supabase.from("courts").select("*, zones(id,name)").eq("id", id).maybeSingle(), "courts");
  if (!c) notFound();
  const [games, control] = await Promise.all([
    supabase.from("games").select(GAME_SELECT).eq("court_id", id).in("status", ["scheduled", "awaiting"]).order("starts_at").limit(20),
    c.zone_id ? supabase.from("zone_control").select("share,wins,crew_id").eq("zone_id", c.zone_id).order("share", { ascending: false }).limit(3) : Promise.resolve({ data: [] }),
  ]);
  const crewIds = (control.data ?? []).map((z) => z.crew_id).filter((x): x is string => !!x);
  const crews = crewIds.length ? (await supabase.from("crews").select("id,name,tag").in("id", crewIds)).data ?? [] : [];
  const contact = c.contact ? contactLink(c.contact) : null;
  return (
    <Screen>
      <Top title="CANCHA" back={`/nearby${c.district ? `?d=${encodeURIComponent(c.district)}` : ""}`} />
      <div className="card tier pad">
        <div className="row g8" style={{ flexWrap: "wrap" }}>
          <span className={`kind ${c.kind}`}>{c.kind === "paid" ? "Pagada" : "Gratis"}</span>
          <span className={`pill ${c.verified ? "acc" : ""}`}>{c.verified ? "Confirmada por Venze" : "Por confirmar"}</span>
        </div>
        <div className="h fs30 mt12">{c.name}</div>
        <div className="t13 mut mt8">{[c.district, SURFACE[c.surface] ?? c.surface, c.lit ? "con luz" : null, c.sizes?.length ? c.sizes.map((s) => s.replace("v", " vs ")).join(", ") : null].filter(Boolean).join(" · ")}</div>
        {c.address && <div className="t13 mt8">{c.address}</div>}
        {c.kind === "paid" && <div className="b t15 mt12">{c.price_hour ? `${money(c.price_hour)} por hora${c.verified ? "" : " (precio por confirmar)"}` : "Precio por confirmar"}</div>}
        <div className="grid2 mt12">
          <Link href={`/games/new?court=${id}`} className="btn pri">Organizar aquí</Link>
          <a className="btn sec" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">Cómo llegar</a>
        </div>
        {contact && <a className="btn sec mt8" href={contact.href} target="_blank" rel="noreferrer">{contact.label} para reservar · {c.contact}</a>}
        {c.kind === "paid" && !contact && <p className="t12 mut mt8">Aún no tenemos el contacto para reservar.</p>}
        {me.staff && <Link href={`/admin/courts?edit=${id}`} className="t13 acc b mt12" style={{ display: "block" }}>Editar o confirmar (equipo Venze)</Link>}
      </div>
      <div className="sec">Partidos aquí</div>
      {(games.data ?? []).length === 0 ? <Empty>No hay partidos programados aquí. Organiza uno.</Empty> : (
        <div className="card list">
          {games.data!.map((g) => {
            const cap = capacity(sideSize(g.mode), g.mode), each = perPlayer(g.cost_total, cap);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="crest alt" style={{ width: 44, height: 44, fontSize: 12 }}>{modeName(g.mode).replace(" vs ", "v")}</span>
                <div className="grow"><div className="b t15">{g.home && g.away ? `${g.home.name} vs ${g.away.name}` : g.mode === "training" ? "Entrenamiento" : "Partido abierto"}</div>
                  <div className="t12 mut"><LocalTime iso={g.starts_at} /> · {g.game_players.length}{cap ? `/${cap}` : ""} apuntados{each ? ` · ${money(each)} c/u` : ""}</div></div>
                <Icon name="back" size={16} className="flip" />
              </Link>
            );
          })}
        </div>
      )}
      {crews.length > 0 && (
        <>
          <div className="sec">Quién domina esta zona</div>
          <div className="card list">
            {(control.data ?? []).map((z) => { const cr = crews.find((x) => x.id === z.crew_id); return cr && (
              <Link key={cr.id} href={`/crews/${cr.id}`} className="li"><Crest tag={cr.tag} size={36} /><span className="b t15 grow">{cr.name}</span><span className="h acc fs22">{z.share}%</span></Link>
            ); })}
          </div>
        </>
      )}
    </Screen>
  );
}
