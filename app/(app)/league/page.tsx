import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function League() {
  const me = await requireMe();
  if (!me.stats.platinum) redirect("/league/invite");
  const supabase = await db();
  const tr = await getT();
  const { data } = must(await supabase.from("tournaments").select("id,name,status,starts_on").eq("mode", "league").order("starts_on", { ascending: false }).limit(20), "tournaments");
  return (
    <Screen>
      <Top title={tr("MAJOR LEAGUE")} back="/play" />
      <p className="t14 mut">{tr("La Major League Venze abre en 2028: torneos locales, regionales e internacionales con árbitros verificados. Tu equipo se inscribe aquí cuando abra.")}</p>
      {(data ?? []).length === 0 ? <Empty prop="trophy">{tr("La primera temporada aún no abre. Te avisaremos.")}</Empty> : (
        <div className="card list mt16">{data!.map((t) => <Link key={t.id} href={`/championships/${t.id}`} className="li"><span className="b t15 grow">{t.name}</span><span className="pill acc">{t.status}</span></Link>)}</div>
      )}
    </Screen>
  );
}
