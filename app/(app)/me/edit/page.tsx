import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { updateProfile } from "@/app/actions/social";
import { AvatarUpload } from "@/components/AvatarUpload";
import { Screen } from "@/components/motion/Screen";
import { TeamPicker } from "@/components/TeamPicker";
import { teamGroups } from "@/lib/teams";
import { db } from "@/lib/supabase/server";
import { AreaPicker } from "@/components/AreaPicker";
import { isCountry } from "@/lib/areas/countries";
import { LangSwitch } from "@/components/LangSwitch";
import { FxPicker } from "@/components/FxPicker";
import { getT } from "@/lib/i18n/server";
import { AppPanel } from "@/components/AppSetup";

export default async function EditMe() {
  const me = await requireMe();
  const groups = await teamGroups(await db(), me.profile.country);
  const p = me.profile;
  const t = await getT();
  return (
    <Screen>
      <Top title={t("AJUSTES")} back="/me" />
      <Link href="/me/avatar" className="btn sec mt12">{t("Crear mi avatar 3D")}</Link>
      <AvatarUpload userId={me.id} has={!!p.avatar_path} />
      <div className="mt16" />
      <Form action={updateProfile}>
        <div className="field"><label htmlFor="name">{t("Nombre")}</label><input className="input" id="name" name="name" defaultValue={p.display_name} maxLength={40} required /></div>
        <div className="field"><label htmlFor="position">{t("Posición")}</label><select className="input" id="position" name="position" defaultValue={p.position ?? ""}><option value="GK">{t("Arquero")}</option><option value="DF">{t("Defensa")}</option><option value="MF">{t("Medio")}</option><option value="FW">{t("Delantero")}</option></select></div>
        <div className="field"><label htmlFor="foot">{t("Pierna hábil")}</label><select className="input" id="foot" name="foot" defaultValue={p.foot ?? ""}><option value="left">{t("Zurdo")}</option><option value="right">{t("Derecho")}</option><option value="both">{t("Ambas")}</option></select></div>
        <div className="field"><label>{t("Dónde vives")}</label><AreaPicker value={{ country: isCountry(p.country) ? p.country : "PE", state: p.state ?? "", area: p.area ?? "" }} required /></div>
        <TeamPicker groups={groups} club={p.fav_club} national={p.fav_national} />
        <div className="field"><label htmlFor="bio">{t("Sobre ti")}</label><textarea className="input" id="bio" name="bio" defaultValue={p.bio ?? ""} maxLength={160} /></div>
        <Submit pending={t("Guardando…")}>{t("Guardar")}</Submit>
      </Form>
      <div className="field mt16"><label>{t("Avisos y app")}</label><AppPanel /></div>
      <div className="field mt16"><label>{t("Idioma")}</label><LangSwitch full /></div>
      <div className="field mt16"><label>{t("Luces y movimiento")}</label><FxPicker /></div>
      <p className="t12 mut mt16">{t("Usuario")} @{p.handle}{me.email ? ` · ${me.email}` : ""}</p>
      <form action="/auth/signout" method="post" className="mt16"><button className="btn sec">{t("Cerrar sesión")}</button></form>
    </Screen>
  );
}
