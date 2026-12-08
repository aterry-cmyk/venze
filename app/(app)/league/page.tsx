import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function League() {
  const me = await requireMe();
  if (!me.stats.platinum) redirect("/league/invite");
  const supabase = await db();
  const { data } = must(await supabase.from("tournaments").select("id,name,status,starts_on").eq("mode", "league").order("starts_on", { ascending: false }).limit(20), "tournaments");
  return (
    <Screen>
      <Top title="THE LEAGUE" back="/play" />
      <p className="t14 mut">League seasons are run by Venze with verified referees. Your crew enters from here when a season opens.</p>
      {(data ?? []).length === 0 ? <Empty>The first season hasn&apos;t opened yet. You&apos;ll get a notification.</Empty> : (
        <div className="card list mt16">{data!.map((t) => <Link key={t.id} href={`/championships/${t.id}`} className="li"><span className="b t15 grow">{t.name}</span><span className="pill acc">{t.status}</span></Link>)}</div>
      )}
    </Screen>
  );
}
