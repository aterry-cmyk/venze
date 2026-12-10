import { Logo } from "@/components/Logo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getSession } from "@/lib/me";
import { Bg } from "@/components/ui";
import { EventBoard, EventHero } from "@/components/EventBoard";
import { registrationOpen, type PublicEvent } from "@/lib/events";
import { getT } from "@/lib/i18n/server";

async function load(slug: string) {
  const supabase = await db();
  const { data, error } = await supabase.rpc("public_event", { p_slug: slug.slice(0, 40) });
  if (error) throw new Error(`No se pudo cargar el evento (${error.code}).`);
  return data as unknown as PublicEvent | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await load((await params).slug);
  if (!e) return { title: "Event · Venze" };
  const t = await getT();
  const description = [e.prize, t("fútbol {f}", { f: e.format }), t("{n} equipos", { n: e.size }), e.venue.name].filter(Boolean).join(" · ");
  return { title: `${e.name} · Venze`, description, openGraph: { title: e.name, description, images: ["/brand/trophy.png"] } };
}

/** The public poster for an official event: anyone can open it, no account needed. */
export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const user = await getSession();
  const open = registrationOpen(e);
  const t = await getT();
  return (
    <div className="app t-graphite ev-public">
      <Bg />
      <main className="page rise">
        <div className="top">
          <span className="mega" aria-hidden>{e.status === "finished" ? "CHAMPS" : "VENZE"}</span>
          <Link href={user ? "/feed" : "/welcome"} className="row g8" aria-label="Venze">
            <Logo size={34} /><span className="bt" style={{ fontSize: 26 }}>VENZE</span>
          </Link>
          <span className="sp" />
          <span className="mono">{t("Evento oficial")}</span>
        </div>
        <EventHero e={e} />
        {e.entry === "draft" && (
          <Link href={`/e/${e.slug}/draft`} className={`btn ${e.draft_state === "live" ? "pri" : "sec"} mt12`}>
            {e.draft_state === "live" ? t("El draft está en vivo · míralo") : e.draft_state === "done" ? t("Ver resultados del draft") : t("Sala del draft")}
          </Link>
        )}
        {open && e.entry === "draft" && (
          <div className="card paper pad mt12 stack">
            <div className="b t15">Cómo inscribirte</div>
            <ol className="t14 lh155" style={{ paddingLeft: 18 }}>
              <li>{t("No necesitas equipo. Únete a Venze e inscríbete al draft desde la página del evento. Debes tener {n} años o más. Es gratis.", { n: e.min_age })}</li>
              <li>{t("Venze nombra {n} capitanes. En la noche del draft eligen a sus jugadores en vivo, uno por uno.", { n: e.size })}</li>
              <li>{t("Si te eligen, ven a jugar: escanea el QR en la cancha para hacer check-in.")}</li>
            </ol>
            <p className="t12 mut">{t("{n} jugadores inscritos hasta ahora.", { n: e.pool })}</p>
          </div>
        )}
        {open && e.entry !== "draft" && (
          <div className="card paper pad mt12 stack">
            <div className="b t15">Cómo inscribirte</div>
            <ol className="t14 lh155" style={{ paddingLeft: 18 }}>
              <li>{t("Tu equipo en Venze: de {a} a {b} jugadores, todos de {n} años o más.", { a: e.format.split("v")[0], b: Number(e.format.split("v")[0]) * 2, n: e.min_age })}</li>
              <li>{t("El capitán inscribe al equipo desde la página del evento en la app. Es gratis.")}</li>
              <li>{t("Cada jugador acepta el deslinde en la app antes del inicio.")}</li>
              <li>{t("Ese día, escanea el QR en la cancha para hacer check-in.")}</li>
            </ol>
            <p className="t12 mut">{t("{n} cupos, por orden de llegada.", { n: e.size })}</p>
          </div>
        )}
        <EventBoard e={e} />
        <p className="mut2 t12 center mt24"><Link href="/terms" className="ul">{t("Términos")}</Link> · <Link href="/privacy" className="ul">{t("Privacidad")}</Link></p>
      </main>
      <div className="ev-cta">
        {user ? <Link href={`/championships/${e.id}`} className="btn pri">{open ? (e.entry === "draft" ? t("Inscribirme al draft") : t("Inscribir a mi equipo")) : t("Abrir en Venze")}</Link>
          : <Link href={`/signup?next=${encodeURIComponent(`/championships/${e.id}`)}`} className="btn pri">{open ? (e.entry === "draft" ? t("Únete a Venze e inscríbete") : t("Únete a Venze e inscribe a tu equipo")) : t("Únete a Venze")}</Link>}
      </div>
    </div>
  );
}
