import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { PinMap } from "@/components/Map";
import { addCourt } from "@/app/actions/crew";
import { Screen } from "@/components/motion/Screen";
import { DISTRICTS, district, isDistrict } from "@/lib/districts";

const SURFACES: [string, string][] = [["turf", "Grass sintético"], ["concrete", "Losa (cemento)"], ["grass", "Grass natural"], ["futsal", "Futsal / parquet"], ["sand", "Arena"], ["indoor", "Techada"]];

export default async function NewCourt({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const me = await requireMe();
  const q = await searchParams;
  const d = isDistrict(q.d) ? q.d : isDistrict(me.profile.area) ? me.profile.area : "";
  const c = district(d);
  return (
    <Screen>
      <Top title="AGREGAR CANCHA" back="/nearby" />
      <p className="t14 mut">Comparte una cancha donde se juega. Aparece como «por confirmar» hasta que el equipo de Venze verifique precio y contacto.</p>
      <Form action={addCourt} className="stack mt12">
        <PinMap center={c ? { lat: c.lat, lng: c.lng } : undefined} />
        <div className="field"><label htmlFor="name">Nombre</label><input className="input" id="name" name="name" minLength={3} maxLength={50} placeholder="Complejo La Bombonera" required /></div>
        <div className="field"><label>¿Pagada o gratis?</label><div className="seg">
          <label><input type="radio" name="kind" value="paid" defaultChecked /><span>Pagada (se alquila)</span></label>
          <label><input type="radio" name="kind" value="free" /><span>Gratis (losa / parque)</span></label>
        </div></div>
        <div className="grid2">
          <div className="field"><label htmlFor="district">Distrito</label>
            <select className="input" id="district" name="district" defaultValue={d} required>
              <option value="">Elige</option>{DISTRICTS.map((x) => <option key={x.name}>{x.name}</option>)}
            </select></div>
          <div className="field"><label htmlFor="price">Precio por hora (S/)</label><input className="input" id="price" name="price" inputMode="decimal" placeholder="Si es pagada" /></div>
        </div>
        <div className="field"><label>Tamaños</label><div className="chips">
          {[["5v5", "5 vs 5"], ["7v7", "7 vs 7"], ["11v11", "11 vs 11"]].map(([v, l]) => (
            <label key={v} className="chip"><input type="checkbox" name="sizes" value={v} className="check" /> {l}</label>
          ))}
        </div></div>
        <div className="field"><label htmlFor="surface">Superficie</label>
          <select className="input" id="surface" name="surface" defaultValue="turf">{SURFACES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="field"><label htmlFor="contact">WhatsApp o teléfono para reservar</label><input className="input" id="contact" name="contact" type="tel" maxLength={40} placeholder="999 888 777" /></div>
        <div className="field"><label htmlFor="address">Dirección o referencia</label><input className="input" id="address" name="address" maxLength={120} placeholder="Av. Benavides 1234, frente al parque" /></div>
        <label className="row g8 t15 b"><input type="checkbox" name="lit" value="1" className="check" /> Tiene luz para jugar de noche</label>
        <Submit pending="Agregando…">Agregar cancha</Submit>
      </Form>
    </Screen>
  );
}
