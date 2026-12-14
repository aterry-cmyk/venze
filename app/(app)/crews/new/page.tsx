import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { createCrew } from "@/app/actions/crew";
import { requireMe } from "@/lib/me";
import { Screen } from "@/components/motion/Screen";
import { AreaPicker } from "@/components/AreaPicker";
import { isCountry } from "@/lib/areas/countries";
import { getT } from "@/lib/i18n/server";
export default async function NewCrew() {
  const me = await requireMe();
  const t = await getT();
  return (
    <Screen>
      <Top title={t("NUEVO EQUIPO")} back="/crew" />
      <Form action={createCrew}>
        <div className="field"><label htmlFor="name">{t("Nombre del equipo")}</label><input className="input" id="name" name="name" minLength={3} maxLength={30} placeholder={t("Los Cracks de Surco")} required /></div>
        <div className="field"><label htmlFor="tag">{t("Sigla (2–3 letras)")}</label><input className="input" id="tag" name="tag" pattern="[A-Za-z0-9]{2,3}" maxLength={3} placeholder="LCS" style={{ textTransform: "uppercase" }} required /></div>
        <div className="field"><label>{t("Dónde juega")}</label><AreaPicker value={{ country: isCountry(me.profile.country) ? me.profile.country : "PE", state: me.profile.state ?? "", area: me.profile.area ?? "" }} required /></div>
        <div className="field"><label>{t("Quién puede entrar")}</label>
          <div className="seg"><label><input type="radio" name="open" value="1" defaultChecked /><span>{t("Cualquiera puede pedir")}</span></label><label><input type="radio" name="open" value="0" /><span>{t("Solo con enlace")}</span></label></div></div>
        {me.profile.is_minor && <p className="t13 mut">{t("Será un equipo juvenil: solo menores de 16.")}</p>}
        <Submit pending={t("Creando…")}>{t("Crear equipo")}</Submit>
      </Form>
    </Screen>
  );
}
