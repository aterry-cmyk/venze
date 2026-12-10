import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getSession } from "@/lib/me";
import { Bg } from "@/components/ui";
import { EventBoard, EventHero } from "@/components/EventBoard";
import { registrationOpen, type PublicEvent } from "@/lib/events";

async function load(slug: string) {
  const supabase = await db();
  const { data, error } = await supabase.rpc("public_event", { p_slug: slug.slice(0, 40) });
  if (error) throw new Error(`No se pudo cargar el evento (${error.code}).`);
  return data as unknown as PublicEvent | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await load((await params).slug);
  if (!e) return { title: "Event · Venze" };
  const description = [e.prize, `fútbol ${e.format}`, `${e.size} equipos`, e.venue.name].filter(Boolean).join(" · ");
  return { title: `${e.name} · Venze`, description, openGraph: { title: e.name, description, images: ["/brand/trophy.png"] } };
}

/** The public poster for an official event: anyone can open it, no account needed. */
export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const user = await getSession();
  const open = registrationOpen(e);
  return (
    <div className="app t-graphite ev-public">
      <Bg />
      <main className="page rise">
        <div className="top">
          <span className="mega" aria-hidden>{e.status === "finished" ? "CHAMPS" : "VENZE"}</span>
          <Link href={user ? "/feed" : "/welcome"} className="row g8" aria-label="Venze">
            <img src="/brand/tier-fire.png" alt="" width={30} height={30} /><span className="bt" style={{ fontSize: 26 }}>VENZE</span>
          </Link>
          <span className="sp" />
          <span className="mono">Evento oficial</span>
        </div>
        <EventHero e={e} />
        {e.entry === "draft" && (
          <Link href={`/e/${e.slug}/draft`} className={`btn ${e.draft_state === "live" ? "pri" : "sec"} mt12`}>
            {e.draft_state === "live" ? "El draft está en vivo · míralo" : e.draft_state === "done" ? "Ver resultados del draft" : "Sala del draft"}
          </Link>
        )}
        {open && e.entry === "draft" && (
          <div className="card paper pad mt12 stack">
            <div className="b t15">Cómo inscribirte</div>
            <ol className="t14 lh155" style={{ paddingLeft: 18 }}>
              <li>No necesitas equipo. Únete a Venze e inscríbete al draft desde la página del evento. Debes tener {e.min_age} años o más. Es gratis.</li>
              <li>Venze nombra {e.size} capitanes. En la noche del draft eligen a sus jugadores en vivo, uno por uno.</li>
              <li>Si te eligen, ven a jugar: escanea el QR en la cancha para hacer check-in.</li>
            </ol>
            <p className="t12 mut">{e.pool} jugadores inscritos hasta ahora.</p>
          </div>
        )}
        {open && e.entry !== "draft" && (
          <div className="card paper pad mt12 stack">
            <div className="b t15">Cómo inscribirte</div>
            <ol className="t14 lh155" style={{ paddingLeft: 18 }}>
              <li>Tu equipo en Venze: de {e.format.split("v")[0]} a {Number(e.format.split("v")[0]) * 2} jugadores, todos de {e.min_age} años o más.</li>
              <li>El capitán inscribe al equipo desde la página del evento en la app. Es gratis.</li>
              <li>Cada jugador acepta el deslinde en la app antes del inicio.</li>
              <li>Ese día, escanea el QR en la cancha para hacer check-in.</li>
            </ol>
            <p className="t12 mut">{e.size} cupos, por orden de llegada.</p>
          </div>
        )}
        <EventBoard e={e} />
        <p className="mut2 t12 center mt24"><Link href="/terms" className="ul">Términos</Link> · <Link href="/privacy" className="ul">Privacidad</Link></p>
      </main>
      <div className="ev-cta">
        {user ? <Link href={`/championships/${e.id}`} className="btn pri">{open ? (e.entry === "draft" ? "Inscribirme al draft" : "Inscribir a mi equipo") : "Abrir en Venze"}</Link>
          : <Link href={`/signup?next=${encodeURIComponent(`/championships/${e.id}`)}`} className="btn pri">{open ? (e.entry === "draft" ? "Únete a Venze e inscríbete" : "Únete a Venze e inscribe a tu equipo") : "Únete a Venze"}</Link>}
      </div>
    </div>
  );
}
