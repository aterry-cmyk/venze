import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { modeName } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function Championships() {
  const me = await requireMe();
  const supabase = await db();
  const { data } = must(await supabase.from("tournaments").select("id,name,mode,format,size,status,starts_on,tournament_entries(count),courts(name)").neq("mode", "league").order("starts_on", { ascending: false }).limit(40), "tournaments");
  return (
    <Screen>
      <Top title="CHAMPIONSHIPS" back="/play" right={me.crew?.role === "captain" ? <Link href="/championships/new" className="iconbtn glass dark" aria-label="New"><Icon name="plus" /></Link> : undefined} />
      <p className="t14 mut">Crew brackets. A captain enters the crew; winners move on until one crew lifts it.</p>
      {(data ?? []).length === 0 ? <Empty>No championships yet.{me.crew?.role === "captain" ? " Start one for your area." : " Crew captains can start one."}</Empty> : (
        <div className="card list mt16">
          {data!.map((t) => (
            <Link key={t.id} href={`/championships/${t.id}`} className="li">
              <Icon name="trophy" />
              <div className="grow"><div className="b t15 ell">{t.name}</div><div className="t12 mut">{modeName(t.mode)} · {t.format} · {t.tournament_entries?.[0]?.count ?? 0}/{t.size} crews · {t.courts?.name ?? ""}</div></div>
              <span className={`pill ${t.status === "registration" ? "acc" : ""}`}>{t.status === "registration" ? "Open" : t.status === "bracket" ? "Live" : t.status}</span>
            </Link>
          ))}
        </div>
      )}
    </Screen>
  );
}
