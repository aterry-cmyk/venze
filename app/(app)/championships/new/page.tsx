import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { CourtPicker } from "@/components/CourtPicker";
import { createTournament } from "@/app/actions/compete";
import { effectiveLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function NewChampionship() {
  const me = await requireMe();
  const supabase = await db();
  const { data: courts } = must(await supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60), "courts");
  const t = await getT();
  const lvl = effectiveLevel(me.stats.level, me.stats.platinum);
  return (
    <Screen>
      <Top title={t("NUEVO TORNEO")} back="/championships" />
      <Form action={createTournament}>
        <div className="field"><label htmlFor="name">{t("Nombre")}</label><input className="input" id="name" name="name" minLength={3} maxLength={50} placeholder="Copa Surco" required /></div>
        <div className="field"><label>{t("Nivel")}</label><div className="seg">
          <label><input type="radio" name="mode" value="championship" defaultChecked /><span>{t("Torneo")}</span></label>
          <label style={{ opacity: lvl < 50 ? 0.4 : 1 }}><input type="radio" name="mode" value="championship_pro" disabled={lvl < 50} /><span>{t("Pro · Nivel 50")}</span></label>
        </div></div>
        <div className="grid2">
          <div className="field"><label htmlFor="format">{t("Formato")}</label><select className="input" id="format" name="format" defaultValue="5v5">{["3v3", "5v5", "7v7", "11v11"].map((f) => <option key={f}>{f}</option>)}</select></div>
          <div className="field"><label htmlFor="size">{t("Equipos")}</label><select className="input" id="size" name="size" defaultValue="8">{[4, 8, 16].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
        </div>
        <CourtPicker fallback={courts ?? []} />
        <div className="field"><label htmlFor="date">{t("Empieza")}</label><input className="input" id="date" name="date" type="date" required /></div>
        <Submit pending={t("Creando…")}>{t("Crear torneo")}</Submit>
      </Form>
    </Screen>
  );
}
