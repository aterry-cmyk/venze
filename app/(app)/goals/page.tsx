import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { effectiveLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { getT } from "@/lib/i18n/server";

export default async function Goals({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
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
        <div className="grow"><div className="b t15 clamp2">{t(g.title)}</div><div className="t12 mut clamp2">{locked ? t("Se desbloquea en el nivel {n}", { n: g.tier_min }) : st === "pending" ? t("En revisión") : st === "approved" ? t("Hecho") : st === "rejected" ? t("No aprobado · inténtalo otra vez") : t(g.details)}</div></div>
        <span className="h acc fs18">{g.level_up ? t("+1 NIVEL") : `+${g.points}`}</span>
      </Link>
    );
  };
  return (
    <Screen>
      <Top title={t("RETOS")} back="/play" />
      {(await searchParams).sent && <p className="okmsg">{t("Enviado. Tres jugadores verificados lo revisan; los puntos llegan al aprobarse.")}</p>}
      <p className="t14 mut">{t("Grábate: una sola toma, cuerpo entero en cuadro, sin cortes. Tres jugadores verificados revisan cada video.")}</p>
      <div className="sec">{t("Retos de nivel · uno por semana")}</div>
      <div className="card tier list">{levelGoals.map(row)}</div>
      <div className="sec">{t("Retos")}</div>
      <div className="card list">{regular.map(row)}</div>
    </Screen>
  );
}
