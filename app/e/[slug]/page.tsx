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
  if (error) throw new Error(`Couldn't load the event (${error.code}).`);
  return data as unknown as PublicEvent | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await load((await params).slug);
  if (!e) return { title: "Event · Venze" };
  const description = [e.prize, `${e.format} street football`, `${e.size} crews`, e.venue.name].filter(Boolean).join(" · ");
  return { title: `${e.name} · Venze`, description, openGraph: { title: e.name, description, images: ["/brand/trophy.png"] } };
}

/** The public poster for an official event: anyone can open it, no account needed. */
export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const e = await load((await params).slug);
  if (!e) notFound();
  const user = await getSession();
  const open = registrationOpen(e);
  return (
    <div className="app t-fire ev-public">
      <Bg />
      <main className="page rise">
        <div className="top">
          <span className="mega" aria-hidden>{e.status === "finished" ? "CHAMPS" : "VENZE"}</span>
          <Link href={user ? "/play" : "/welcome"} className="row g8" aria-label="Venze">
            <img src="/brand/tier-fire.png" alt="" width={30} height={30} /><span className="bt" style={{ fontSize: 26 }}>VENZE</span>
          </Link>
          <span className="sp" />
          <span className="mono">Official event</span>
        </div>
        <EventHero e={e} />
        {open && (
          <div className="card paper pad mt12 stack">
            <div className="b t15">How to enter</div>
            <ol className="t14 lh155" style={{ paddingLeft: 18 }}>
              <li>Get your crew on Venze: {e.format === "5v5" ? "5" : e.format.split("v")[0]} to {Number(e.format.split("v")[0]) * 2} players, all {e.min_age}+.</li>
              <li>Your captain registers the crew from the event page in the app. Entry is free.</li>
              <li>Every player accepts the waiver in the app before kick-off.</li>
              <li>On the day, scan the QR at the venue to check in.</li>
            </ol>
            <p className="t12 mut">{e.size} spots, first come first served.</p>
          </div>
        )}
        <EventBoard e={e} />
        <p className="mut2 t12 center mt24"><Link href="/terms" className="ul">Terms</Link> · <Link href="/privacy" className="ul">Privacy</Link></p>
      </main>
      <div className="ev-cta">
        {user ? <Link href={`/championships/${e.id}`} className="btn pri">{open ? "Register in the app" : "Open in Venze"}</Link>
          : <Link href={`/signup`} className="btn pri">{open ? "Join Venze to enter your crew" : "Join Venze"}</Link>}
      </div>
    </div>
  );
}
