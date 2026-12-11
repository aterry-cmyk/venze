"use client";
import { useActionState, useMemo, useRef, useState } from "react";
import { BusyLabel, Submit, type FormState } from "./Form";
import { useT } from "./I18n";
import { useUpload } from "./Upload";
import { Icon } from "./Icon";
import { LangSwitch } from "./LangSwitch";
import { DISTRICTS } from "@/lib/districts";

type Step = { key: string; title: string; sub?: string; optional?: boolean };
const CATEGORIES = [["beginner", "Principiante", "Recién empiezo o juego de vez en cuando."], ["amateur", "Amateur", "Juego seguido con amigos o en liga de barrio."],
  ["semipro", "Semi pro", "Compito en ligas organizadas y entreno."], ["pro", "Profesional", "Juego en un club profesional o en divisiones menores."]] as const;
const POSITIONS = [["GK", "Arquero"], ["DF", "Defensa"], ["MF", "Medio"], ["FW", "Delantero"]] as const;
const FEET = [["right", "Derecho"], ["left", "Zurdo"], ["both", "Ambas"]] as const;

function age(birth: string) {
  const b = new Date(birth); if (Number.isNaN(b.getTime())) return null;
  const n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
function nearest(lat: number, lng: number) {
  return DISTRICTS.reduce((best, d) => (Math.hypot(d.lat - lat, d.lng - lng) < Math.hypot(best.lat - lat, best.lng - lng) ? d : best)).name;
}

/** New players: one question per screen, everything posted together at the end. */
export function OnboardingFlow({ userId, name: initialName, action, teams, areaLabel, invitedBy }: {
  userId: string; name: string; action: (s: FormState, f: FormData) => Promise<FormState>; teams: React.ReactNode; areaLabel: string; invitedBy?: string;
}) {
  const t = useT();
  const [state, run] = useActionState(action, undefined);
  const [i, setI] = useState(0);
  const [name, setName] = useState(initialName);
  const [birth, setBirth] = useState("");
  const [area, setArea] = useState("");
  const [photo, setPhoto] = useState<{ path: string; url: string } | null>(null);
  const [plays, setPlays] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const { upload, progress, error: upErr } = useUpload(userId);
  const form = useRef<HTMLFormElement>(null);
  const years = age(birth);
  const steps: Step[] = useMemo(() => {
    const s: Step[] = [
      { key: "name", title: "¿Cómo te llamamos?", sub: "Tu nombre completo o tu apodo de cancha." },
      { key: "birth", title: "¿Cuándo naciste?", sub: "Menores de 16 tienen una cuenta protegida. Necesitas 13 años o más." },
      { key: "area", title: "¿Dónde vives?", sub: "Solo tu zona. Nunca compartimos tu ubicación exacta." },
      { key: "photo", title: "Tu foto", sub: "Sale en tu tarjeta de jugador. Si no subes una, te damos un avatar.", optional: true },
      { key: "category", title: "¿Cuál es tu nivel?" },
      { key: "position", title: "¿Tu posición?" },
      { key: "foot", title: "¿Tu pierna buena?" },
    ];
    if (years != null && years < 20) s.push({ key: "school", title: "¿Juegas en algún equipo o colegio?", sub: "Opcional. Ayuda a que te encuentren tus compañeros.", optional: true });
    s.push({ key: "teams", title: "¿De qué equipo eres?", sub: "Tu feed empieza con sus goles y resúmenes.", optional: true },
      { key: "players", title: "¿Jugadores favoritos?", sub: "Hasta tres. Opcional.", optional: true },
      { key: "plays", title: "Toca dónde juegas", sub: "Hasta tres zonas. Te mostramos partidos y canchas ahí." });
    return s;
  }, [years]);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;

  function valid() {
    const box = form.current?.querySelector<HTMLElement>(`[data-step="${step.key}"]`);
    for (const el of box?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select") ?? []) {
      if (!el.checkValidity()) { el.reportValidity(); return false; }
    }
    if (step.key === "birth" && (years == null || years < 13)) return false;
    if (step.key === "plays" && plays.length === 0) return false;
    return true;
  }
  const next = () => { if (valid()) setI((x) => Math.min(x + 1, steps.length - 1)); };
  const toggle = (d: string) => setPlays((p) => (p.includes(d) ? p.filter((x) => x !== d) : p.length >= 3 ? p : [...p, d]));
  const sorted = useMemo(() => [...DISTRICTS].sort((a, b) => (a.name === area ? -1 : b.name === area ? 1 : a.name.localeCompare(b.name))), [area]);
  const show = (k: string) => ({ "data-step": k, hidden: step.key !== k });

  return (
    <form ref={form} action={run} className="ob" onKeyDown={(e) => { if (e.key === "Enter" && !last && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); next(); } }}>
      <div className="ob-top">
        {i > 0 ? <button type="button" className="iconbtn" aria-label={t("Volver")} onClick={() => setI((x) => x - 1)}><Icon name="back" /></button> : <span style={{ width: 42 }} />}
        <div className="ob-bar"><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
        {i === 0 ? <LangSwitch /> : <span className="t13 mut b">{i + 1}/{steps.length}</span>}
      </div>
      <h1 className="bt ob-title" key={step.key}>{t(step.title)}</h1>
      {step.sub && <p className="t14 mut mt8">{t(step.sub)}</p>}
      {invitedBy && <input type="hidden" name="ref" value={invitedBy} />}

      <div className="ob-body">
        <div {...show("name")}><input className="input" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} minLength={2} autoComplete="name" placeholder={t("ej. Diego Ramos o Chito")} required /></div>
        <div {...show("birth")}>
          <input className="input" name="birth" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} max={new Date().toISOString().slice(0, 10)} required />
          {birth && years != null && years < 13 && <p className="err mt8">{t("Necesitas 13 años o más para usar Venze.")}</p>}
        </div>
        <div {...show("area")} className="stack">
          <select className="input" name="area" value={area} onChange={(e) => setArea(e.target.value)} required>
            <option value="" disabled>{t("Elige tu {area}", { area: t(areaLabel).toLowerCase() })}</option>
            {DISTRICTS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
          </select>
          <button type="button" className="btn sec" disabled={locating} aria-busy={locating || undefined} onClick={() => {
            if (!navigator.geolocation) return;
            setLocating(true);
            navigator.geolocation.getCurrentPosition((p) => { setArea(nearest(p.coords.latitude, p.coords.longitude)); setLocating(false); }, () => setLocating(false), { timeout: 10000 });
          }}><BusyLabel busy={locating} text={t("Buscando…")}><Icon name="locate" /> {t("Usar mi ubicación")}</BusyLabel></button>
        </div>
        <div {...show("photo")} className="stack">
          {photo && <input type="hidden" name="avatar" value={photo.path} />}
          <label className="ob-photo">
            {photo ? <img src={photo.url} alt="" /> : <span className="ob-auto">{(name.trim() || "?").split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}</span>}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const path = await upload(f, "avatar");
              if (path) setPhoto({ path, url: URL.createObjectURL(f) });
            }} />
            <span className="btn sec sm inline mt12" aria-busy={progress === "uploading" || undefined}><BusyLabel busy={progress === "uploading"} text={t("Subiendo…")}>{photo ? t("Cambiar foto") : t("Subir una foto")}</BusyLabel></span>
          </label>
          {upErr && <p className="err">{t(upErr)}</p>}
          <p className="t12 mut2 center">{t("Usa una foto tuya, no de otra persona.")}</p>
        </div>
        <div {...show("category")} className="stack">
          {CATEGORIES.map(([v, l, d]) => (
            <label key={v} className="ob-pick"><input type="radio" name="category" value={v} required /><span><b>{t(l)}</b><small>{t(d)}</small></span></label>
          ))}
        </div>
        <div {...show("position")} className="grid2">
          {POSITIONS.map(([v, l]) => <label key={v} className="ob-pick"><input type="radio" name="position" value={v} required /><span><b>{t(l)}</b></span></label>)}
        </div>
        <div {...show("foot")} className="stack">
          {FEET.map(([v, l]) => <label key={v} className="ob-pick"><input type="radio" name="foot" value={v} required /><span><b>{t(l)}</b></span></label>)}
        </div>
        {years != null && years < 20 && <div {...show("school")}><input className="input" name="school_team" maxLength={60} placeholder={t("ej. Colegio San Andrés o Sporting Surco Sub-17")} /></div>}
        <div {...show("teams")}>{teams}</div>
        <div {...show("players")} className="stack">
          {[1, 2, 3].map((n) => <input key={n} className="input" name="fav_players" maxLength={40} placeholder={t(n === 1 ? "ej. Messi" : n === 2 ? "ej. Paolo Guerrero" : "Otro")} />)}
        </div>
        <div {...show("plays")}>
          {plays.map((p) => <input key={p} type="hidden" name="play_areas" value={p} />)}
          <div className="ob-areas">
            {sorted.map((d) => <button type="button" key={d.name} className={`chip${plays.includes(d.name) ? " on" : ""}`} onClick={() => toggle(d.name)}>{d.name}</button>)}
          </div>
        </div>
      </div>

      <div className="ob-foot">
        {state?.error && <p className="err" role="alert">{t(state.error)}</p>}
        {last ? <Submit pending={t("Guardando…")}>{t("Listo")}</Submit>
          : <button type="button" className="btn pri" onClick={next}>{t("Siguiente")}</button>}
        {step.optional && !last && <button type="button" className="center t14 mut b ob-skip" onClick={() => setI((x) => x + 1)}>{t("Saltar")}</button>}
      </div>
    </form>
  );
}
