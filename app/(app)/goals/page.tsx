import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { effectiveLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";

export default async function Goals({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const [{ data: goals }, { data: subs }] = await Promise.all([
    supabase.from("goals").select("*").eq("active", true).order("sort"),
    supabase.from("goal_submissions").select("goal_id,status,created_at").eq("user_id", me.id).order("created_at", { ascending: false }),
  ]);
  const lvl = effectiveLevel(me.stats.level, me.stats.platinum);
  const status = (id: string) => subs?.find((s) => s.goal_id === id)?.status;
  const levelGoals = (goals ?? []).filter((g) => g.level_up), regular = (goals ?? []).filter((g) => !g.level_up);
  const row = (g: NonNullable<typeof goals>[number]) => {
    const locked = lvl < g.tier_min, st = status(g.id);
    return (
      <Link key={g.id} href={locked ? "#" : `/goals/${g.id}`} className="li" style={{ opacity: locked ? 0.5 : 1 }}>
        <span className="iconbtn glass dark" style={{ width: 40, height: 40 }}><Icon name={locked ? "lock" : st === "approved" ? "check" : "camera"} size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}><div className="b t15 ell">{g.title}</div><div className="t12 mut ell">{locked ? `Unlocks at LVL ${g.tier_min}` : st === "pending" ? "In review" : st === "approved" ? "Done" : st === "rejected" ? "Not approved · try again" : g.details}</div></div>
        <span className="h acc" style={{ fontSize: 18 }}>{g.level_up ? "+1 LVL" : `+${g.points}`}</span>
      </Link>
    );
  };
  return (
    <Screen>
      <Top title="GOALS" back="/play" />
      {(await searchParams).sent && <p className="okmsg">Sent. Three verified players review it; points land when it&apos;s approved.</p>}
      <p className="t14 mut">Record yourself: one take, whole body in frame, no cuts. Three verified players review each video.</p>
      <div className="sec">Level goals · one a week</div>
      <div className="card tier list">{levelGoals.map(row)}</div>
      <div className="sec">Goals</div>
      <div className="card list">{regular.map(row)}</div>
    </Screen>
  );
}
