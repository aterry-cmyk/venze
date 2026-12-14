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
import { money, regionOf } from "@/lib/region";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";
import { bookingLink } from "@/lib/share";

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
  const t = await getT();
  const { data: c } = must(await supabase.from("courts").select("*, zones(id,name)").eq("id", id).maybeSingle(), "courts");
  if (!c) notFound();
  const [games, control] = await Promise.all([
    supabase.from("games").select(GAME_SELECT).eq("court_id", id).eq("private", false).in("status", ["scheduled", "awaiting"]).order("starts_at").limit(20),
    c.zone_id ? supabase.from("zone_control").select("share,wins,crew_id").eq("zone_id", c.zone_id).order("share", { ascending: false }).limit(3) : Promise.resolve({ data: [] }),
  ]);
  const crewIds = (control.data ?? []).map((z) => z.crew_id).filter((x): x is string => !!x);
  const crews = crewIds.length ? (await supabase.from("crews").select("id,name,tag").in("id", crewIds)).data ?? [] : [];
  const contact = c.contact ? contactLink(c.contact) : null;
  const book = bookingLink(c.contact, t("Hola, vi la cancha {name} en Venze. Quisiera reservar para el día ___ a las ___ (fútbol ___). ¿Está disponible y cuánto sería?", { name: c.name }));
  const surface = SURFACE[c.surface];
  return (
    <Screen>
      <Top title={t("CANCHA")} back={`/nearby${c.district ? `?d=${encodeURIComponent(c.district)}` : ""}`} />
      <div className="card tier pad">
        <div className="row g8" style={{ flexWrap: "wrap" }}>
          <span className={`kind ${c.kind}`}>{c.kind === "paid" ? t("Pagada") : t("Gratis")}</span>
          <span className={`pill ${c.verified ? "acc" : ""}`}>{c.verified ? t("Confirmada por Venze") : t("Por confirmar")}</span>
        </div>
        <div className="h fs30 mt12">{c.name}</div>
        <div className="t13 mut mt8">{[c.district, surface ? t(surface) : c.surface, c.lit ? t("con luz") : null, c.sizes?.length ? c.sizes.map((s) => s.replace("v", " vs ")).join(", ") : null].filter(Boolean).join(" · ")}</div>
        {c.address && <div className="t13 mt8">{c.address}</div>}
        {c.kind === "paid" && <div className="b t15 mt12">{c.price_hour ? `${t("{x} por hora", { x: money(c.price_hour, regionOf(c.country)) ?? "" })}${c.verified ? "" : ` ${t("(precio por confirmar)")}`}` : t("Precio por confirmar")}</div>}
        <div className="grid2 mt12">
          <Link href={`/games/new?court=${id}`} className={`btn ${book ? "sec" : "pri"}`}>{t("Organizar aquí")}</Link>
          <a className="btn sec" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">{t("Cómo llegar")}</a>
        </div>
        {book ? <a className="btn pri mt8 book-wa" href={book} target="_blank" rel="noreferrer"><Icon name="chat" size={18} /> {t("Reservar por WhatsApp")}</a>
          : contact && <a className="btn sec mt8" href={contact.href} target="_blank" rel="noreferrer">{t("{x} para reservar", { x: t(contact.label) })} · {c.contact}</a>}
        {book && <p className="t12 mut mt8 center">{t("Se abre WhatsApp con el mensaje listo. El pago se hace directo con la cancha.")}</p>}
        {c.kind === "paid" && !contact && <p className="t12 mut mt8">{t("Aún no tenemos el contacto para reservar.")}</p>}
        {me.staff && <Link href={`/admin/courts?edit=${id}`} className="t13 acc b mt12" style={{ display: "block" }}>{t("Editar o confirmar (equipo Venze)")}</Link>}
      </div>
      <div className="sec">{t("Partidos aquí")}</div>
      {(games.data ?? []).length === 0 ? <Empty prop="cleat">{t("No hay partidos programados aquí. Organiza uno.")}</Empty> : (
        <div className="card list">
          {games.data!.map((g) => {
            const cap = capacity(sideSize(g.mode), g.mode), each = perPlayer(g.cost_total, cap);
            return (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="crest alt" style={{ width: 44, height: 44, fontSize: 12 }}>{t(modeName(g.mode)).replace(" vs ", "v")}</span>
                <div className="grow"><div className="b t15">{g.home && g.away ? `${g.home.name} vs ${g.away.name}` : g.mode === "training" ? t("Entrenamiento") : t("Partido abierto")}</div>
                  <div className="t12 mut"><LocalTime iso={g.starts_at} /> · {g.game_players.length}{cap ? `/${cap}` : ""} {t("apuntados")}{each ? ` · ${t("{x} c/u", { x: money(each) ?? "" })}` : ""}</div></div>
                <Icon name="back" size={16} className="flip" />
              </Link>
            );
          })}
        </div>
      )}
      {crews.length > 0 && (
        <>
          <div className="sec">{t("Quién domina esta zona")}</div>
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
