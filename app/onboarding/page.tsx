import { redirect } from "next/navigation";
import { BT, Bg } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { onboard } from "@/app/actions/auth";
import { getMe, getSession } from "@/lib/me";
import { DISTRICTS } from "@/lib/districts";
import { safeNext } from "@/lib/safe-next";

const seg = (name: string, options: [string, string][], def: string) => (
  <div className="seg">
    {options.map(([v, l]) => (
      <label key={v}><input type="radio" name={name} value={v} defaultChecked={v === def} /><span>{l}</span></label>
    ))}
  </div>
);

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/welcome");
  const next = safeNext((await searchParams).next, "");
  if (await getMe()) redirect(next || "/feed");
  // Google and Apple share the player's name; prefill it
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const name = (meta?.full_name ?? meta?.name ?? "").slice(0, 40);
  return (
    <div className="app t-fire">
      <Bg plate="tunnel" />
      <main className="page bare">
        <BT size={44}>TU JUEGO</BT>
        <p className="mut t14 mt8">Con esto armamos tu tarjeta de jugador y te mostramos pichangas cerca.</p>
        <Form action={onboard} className="stack mt16">
          {next && <input type="hidden" name="next" value={next} />}
          <div className="field"><label htmlFor="name">Nombre</label><input className="input" id="name" name="name" maxLength={40} autoComplete="name" defaultValue={name} required /></div>
          <div className="field"><label htmlFor="handle">Usuario</label><input className="input" id="handle" name="handle" pattern="[a-zA-Z0-9_.]{3,20}" placeholder="ej. kairo.10" autoCapitalize="none" required /></div>
          <div className="field"><label>Posición</label>{seg("position", [["GK", "Arquero"], ["DF", "Defensa"], ["MF", "Medio"], ["FW", "Delantero"]], "MF")}</div>
          <div className="field"><label>Pierna hábil</label>{seg("foot", [["left", "Zurdo"], ["right", "Derecho"], ["both", "Ambas"]], "right")}</div>
          <div className="field"><label htmlFor="area">¿Dónde juegas?</label>
            <select className="input" id="area" name="area" defaultValue="" required>
              <option value="" disabled>Elige tu distrito</option>
              <optgroup label="Lima">{DISTRICTS.filter((d) => !d.callao).map((d) => <option key={d.name}>{d.name}</option>)}</optgroup>
              <optgroup label="Callao">{DISTRICTS.filter((d) => d.callao).map((d) => <option key={d.name}>{d.name}</option>)}</optgroup>
            </select>
            <span className="t12 mut2">Solo tu distrito. Nunca compartimos tu ubicación exacta.</span></div>
          <div className="field"><label htmlFor="birth">Fecha de nacimiento</label><input className="input" id="birth" name="birth" type="date" required />
            <span className="t12 mut2">Menores de 16: su perfil y videos solo los ve su equipo. Necesitas 13 años o más.</span></div>
          <Submit pending="Guardando…">A jugar</Submit>
        </Form>
      </main>
    </div>
  );
}
