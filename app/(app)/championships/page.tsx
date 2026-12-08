import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Tile, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { modeName } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function Championships() {
  const me = await requireMe();
  const supabase = await db();
  const { data } = must(await supabase.from("tournaments").select("id,name,mode,format,size,status,starts_on,official,prize,kickoff_at,tournament_entries(count),courts(name)").neq("mode", "league").order("official", { ascending: false }).order("starts_on", { ascending: false }).limit(40), "tournaments");
  const official = (data ?? []).filter((t) => t.official);
  const rest = (data ?? []).filter((t) => !t.official);
  return (
    <Screen>
      <Top title="CHAMPIONSHIPS" back="/play" right={me.crew?.role === "captain" ? <Link href="/championships/new" className="iconbtn glass dark" aria-label="New"><Icon name="plus" /></Link> : undefined} />
      <p className="t14 mut">Crew brackets. A captain enters the crew; winners move on until one crew lifts it.</p>
      {official.length > 0 && <div className="sec">Official Venze events</div>}
      <div className="stack">
        {official.map((t) => (
          <Tile key={t.id} href={`/championships/${t.id}`} title={t.name} prop="trophy" ghost="VENZE" h={150}
            sub={`${t.prize ?? "Official"} · ${t.tournament_entries?.[0]?.count ?? 0}/${t.size} crews · ${t.status === "registration" ? "Open" : t.status === "bracket" ? "Live" : "Finished"}`} />
        ))}
      </div>
      {rest.length === 0 ? official.length > 0 ? null : <Empty>No championships yet.{me.crew?.role === "captain" ? " Start one for your area." : " Crew captains can start one."}</Empty> : (
        <>{official.length > 0 && <div className="sec">Crew championships</div>}<div className="card list mt16">
          {rest.map((t) => (
            <Link key={t.id} href={`/championships/${t.id}`} className="li">
              <Icon name="trophy" />
              <div className="grow"><div className="b t15 ell">{t.name}</div><div className="t12 mut">{modeName(t.mode)} · {t.format} · {t.tournament_entries?.[0]?.count ?? 0}/{t.size} crews · {t.courts?.name ?? ""}</div></div>
              <span className={`pill ${t.status === "registration" ? "acc" : ""}`}>{t.status === "registration" ? "Open" : t.status === "bracket" ? "Live" : t.status}</span>
            </Link>
          ))}
        </div></>
      )}
    </Screen>
  );
}
