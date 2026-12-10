import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { PinMap } from "@/components/Map";
import { addCourt } from "@/app/actions/crew";
import { Screen } from "@/components/motion/Screen";
import { district, isDistrict } from "@/lib/districts";
import { REGION, currencySign } from "@/lib/region";
import { AreaOptions } from "@/components/AreaOptions";
import { getT } from "@/lib/i18n/server";

const SURFACES: [string, string][] = [["turf", "Sintético"], ["concrete", "Cemento"], ["grass", "Pasto natural"], ["futsal", "Futsal / parquet"], ["sand", "Arena"], ["indoor", "Techada"]];

export default async function NewCourt({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const me = await requireMe();
  const t = await getT();
  const q = await searchParams;
  const d = isDistrict(q.d) ? q.d : isDistrict(me.profile.area) ? me.profile.area : "";
  const c = district(d);
  return (
    <Screen>
      <Top title={t("AGREGAR CANCHA")} back="/nearby" />
      <p className="t14 mut">{t("Comparte una cancha donde se juega. Aparece como «por confirmar» hasta que el equipo de Venze verifique precio y contacto.")}</p>
      <Form action={addCourt} className="stack mt12">
        <PinMap center={c ? { lat: c.lat, lng: c.lng } : undefined} />
        <div className="field"><label htmlFor="name">{t("Nombre")}</label><input className="input" id="name" name="name" minLength={3} maxLength={50} placeholder={t("Complejo Deportivo Central")} required /></div>
        <div className="field"><label>{t("¿Pagada o gratis?")}</label><div className="seg">
          <label><input type="radio" name="kind" value="paid" defaultChecked /><span>{t("Pagada")}</span></label>
          <label><input type="radio" name="kind" value="free" /><span>{t("Gratis")}</span></label>
        </div><span className="t12 mut2">{t("Pagada: se alquila por hora. Gratis: pública o de parque.")}</span></div>
        <div className="grid2">
          <div className="field"><label htmlFor="district">{t(REGION.areaLabel)}</label>
            <select className="input" id="district" name="district" defaultValue={d} required>
              <option value="">{t("Elige")}</option><AreaOptions />
            </select></div>
          <div className="field"><label htmlFor="price">{t("Precio por hora")} ({currencySign()})</label><input className="input" id="price" name="price" inputMode="decimal" placeholder={t("Si es pagada")} /></div>
        </div>
        <div className="field"><label>{t("Tamaños")}</label><div className="chips">
          {[["5v5", "5 vs 5"], ["7v7", "7 vs 7"], ["11v11", "11 vs 11"]].map(([v, l]) => (
            <label key={v} className="chip"><input type="checkbox" name="sizes" value={v} className="check" /> {l}</label>
          ))}
        </div></div>
        <div className="field"><label htmlFor="surface">{t("Superficie")}</label>
          <select className="input" id="surface" name="surface" defaultValue="turf">{SURFACES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></div>
        <div className="field"><label htmlFor="contact">{t("WhatsApp o teléfono para reservar")}</label><input className="input" id="contact" name="contact" type="tel" maxLength={40} placeholder={t("Número con WhatsApp")} /></div>
        <div className="field"><label htmlFor="address">{t("Dirección o referencia")}</label><input className="input" id="address" name="address" maxLength={120} placeholder={t("Calle y número, o una referencia")} /></div>
        <label className="row g8 t15 b"><input type="checkbox" name="lit" value="1" className="check" /> {t("Tiene luz para jugar de noche")}</label>
        <Submit pending={t("Agregando…")}>{t("Agregar cancha")}</Submit>
      </Form>
    </Screen>
  );
}
