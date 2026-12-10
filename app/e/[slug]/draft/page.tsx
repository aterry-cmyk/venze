import { Logo } from "@/components/Logo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getSession } from "@/lib/me";
import { Bg } from "@/components/ui";
import { DraftRoom } from "@/components/DraftRoom";
import type { DraftBoard } from "@/lib/draft";
import { getT } from "@/lib/i18n/server";

async function load(slug: string) {
  const supabase = await db();
  const { data, error } = await supabase.rpc("draft_board", { p_slug: slug.slice(0, 40) });
  if (error) throw new Error(`No se pudo cargar el draft (${error.code}).`);
  return data as unknown as DraftBoard | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const b = await load((await params).slug);
  const t = await getT();
  return b ? { title: `${t("El Draft")} · ${b.name} · Venze`, description: `${t("{n} capitanes eligen a sus equipos en vivo.", { n: b.size })} ${b.prize ?? ""}`.trim() } : { title: "Draft · Venze" };
}

/** The draft room: public, so anyone with the link can watch. Captains pick here when signed in. */
export default async function DraftPage({ params }: { params: Promise<{ slug: string }> }) {
  const b = await load((await params).slug);
  if (!b) notFound();
  const user = await getSession();
  const t = await getT();
  return (
    <div className="app t-graphite ev-public">
      <Bg />
      <main className="page rise">
        <div className="top">
          <span className="mega" aria-hidden>DRAFT</span>
          <Link href={user ? "/feed" : "/welcome"} className="row g8" aria-label="Venze">
            <Logo size={34} /><span className="bt" style={{ fontSize: 26 }}>VENZE</span>
          </Link>
          <span className="sp" />
          <span className="mono">{t("El Draft")}</span>
        </div>
        <DraftRoom initial={b} signedIn={!!user} eventHref={user ? `/championships/${b.id}` : `/e/${b.slug}`} />
      </main>
    </div>
  );
}
