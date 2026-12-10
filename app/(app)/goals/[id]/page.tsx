import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { GoalUpload } from "@/components/GoalUpload";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function Goal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const { data: g } = must(await supabase.from("goals").select("*").eq("id", id).maybeSingle(), "goals");
  if (!g) notFound();
  return (
    <Screen>
      <Top title={t("RETO")} back="/goals" />
      <div className="card tier pad">
        <div className="h fs30">{t(g.title)}</div>
        <div className="h gradtext mt8 fs22">{g.level_up ? t("+1 nivel") : t("+{n} puntos", { n: g.points })}</div>
        <p className="t14 mut mt8">{t(g.details)}</p>
        <ul className="t13 mt12" style={{ paddingLeft: 18, lineHeight: 1.6 }}>
          <li>{t("Una sola toma, sin cortes ni edición.")}</li><li>{t("Cuerpo entero en cuadro todo el tiempo.")}</li><li>{t("Lo revisan tres jugadores verificados. Con dos rechazos puedes grabarlo de nuevo.")}</li>
        </ul>
      </div>
      <div className="mt16"><GoalUpload userId={me.id} goal={g.id} /></div>
    </Screen>
  );
}
