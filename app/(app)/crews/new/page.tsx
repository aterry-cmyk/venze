import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { createCrew } from "@/app/actions/crew";
import { requireMe } from "@/lib/me";
import { Screen } from "@/components/motion/Screen";
import { REGION } from "@/lib/region";
import { AreaOptions } from "@/components/AreaOptions";
export default async function NewCrew() {
  const me = await requireMe();
  return (
    <Screen>
      <Top title="NUEVO EQUIPO" back="/crew" />
      <Form action={createCrew}>
        <div className="field"><label htmlFor="name">Nombre del equipo</label><input className="input" id="name" name="name" minLength={3} maxLength={30} placeholder="Los Cracks de Surco" required /></div>
        <div className="field"><label htmlFor="tag">Sigla (2–3 letras)</label><input className="input" id="tag" name="tag" pattern="[A-Za-z0-9]{2,3}" maxLength={3} placeholder="LCS" style={{ textTransform: "uppercase" }} required /></div>
        <div className="field"><label htmlFor="area">{REGION.areaLabel}</label><select className="input" id="area" name="area" defaultValue={me.profile.area ?? ""}><option value="">Elige</option><AreaOptions /></select></div>
        <div className="field"><label>Quién puede entrar</label>
          <div className="seg"><label><input type="radio" name="open" value="1" defaultChecked /><span>Cualquiera puede pedir</span></label><label><input type="radio" name="open" value="0" /><span>Solo con enlace</span></label></div></div>
        {me.profile.is_minor && <p className="t13 mut">Será un equipo juvenil: solo menores de 16.</p>}
        <Submit pending="Creando…">Crear equipo</Submit>
      </Form>
    </Screen>
  );
}
