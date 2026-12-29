"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AvatarStage } from "./AvatarStage";
import { AvatarBust } from "./AvatarBust";
import { saveAvatar } from "@/app/actions/avatar";
import { BEARDS, BOOT_COLORS, COLLARS, EXTRA_COLORS, EYE_COLORS, FACES, HAIR_COLORS, HAIRS, KIT_COLORS, PATTERNS, SKINS, type AvatarCfg } from "@/lib/avatar";
import { BusyLabel } from "./Form";
import { useT } from "./I18n";

type Tab = "skin" | "hair" | "face" | "shirt" | "shorts" | "boots" | "extras" | "number";
const TABS: Tab[] = ["skin", "hair", "face", "shirt", "shorts", "boots", "extras", "number"];
const TAB_NAMES: Record<Tab, string> = { skin: "Piel", hair: "Pelo", face: "Cara", shirt: "Camiseta", shorts: "Short", boots: "Botines", extras: "Extras", number: "Número" };
const CLOSE: Tab[] = ["skin", "hair", "face"];
const HAIR_NAMES: Record<AvatarCfg["hair"], string> = { none: "Sin pelo", buzz: "Rapado", short: "Corto", curly: "Rizado", long: "Largo", mohawk: "Cresta", afro: "Afro" };
const PATTERN_NAMES: Record<AvatarCfg["pattern"], string> = { plain: "Liso", stripes: "Rayas", hoops: "Franjas", half: "Mitades", sash: "Banda", sleeves: "Mangas" };
const FACE_NAMES: Record<AvatarCfg["face"], string> = { smile: "Sonrisa", grin: "Feliz", serious: "Serio", focused: "Concentrado" };
const BEARD_NAMES: Record<AvatarCfg["beard"], string> = { none: "Sin barba", stubble: "Barba corta", moustache: "Bigote", goatee: "Candado", full: "Barba" };
const COLLAR_NAMES: Record<AvatarCfg["collar"], string> = { crew: "Cuello redondo", v: "Cuello en V", polo: "Cuello polo" };

/** Build your block avatar: spin it, pick face, hair, kit, boots, extras and number, save (it celebrates). */
export function AvatarBuilder({ start, club, name }: { start: AvatarCfg; club: { name: string; color1: string; color2: string } | null; name: string }) {
  const [cfg, setCfg] = useState(start);
  const [tab, setTab] = useState<Tab>("skin");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [cheer, setCheer] = useState(0);
  const [busy, go] = useTransition();
  const router = useRouter();
  const t = useT();
  const set = (p: Partial<AvatarCfg>) => { setCfg((c) => ({ ...c, ...p })); setSaved(false); };
  const swatches = (list: readonly string[], value: string | null, pick: (c: string) => void, label: string) => (
    <div className="av-sw" role="radiogroup" aria-label={label}>
      {list.map((c) => <button key={c} type="button" role="radio" aria-checked={(value ?? "").toLowerCase() === c.toLowerCase()} aria-label={c} style={{ background: c }} onClick={() => pick(c)} />)}
    </div>
  );
  const chips = <K extends string>(list: readonly K[], value: K, names: Record<K, string>, pick: (k: K) => void) => (
    <div className="chips av-chips">{list.map((k) => <button key={k} type="button" className={`chip${value === k ? " on" : ""}`} onClick={() => pick(k)}>{t(names[k])}</button>)}</div>
  );
  const toggle = (on: boolean, label: string, flip: () => void) => (
    <button type="button" className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={flip}>{t(label)}</button>
  );
  const label = (s: string) => <div className="t12 mut av-lbl">{t(s)}</div>;
  function save() {
    setErr("");
    go(async () => {
      const r = await saveAvatar(cfg);
      if (r.error) { setErr(t(r.error)); return; }
      setSaved(true); setTab((x) => (CLOSE.includes(x) ? "shirt" : x)); setCheer((n) => n + 1);
      router.refresh();
    });
  }
  return (
    <div className="av-build">
      <div className="av-stagewrap">
        <AvatarStage cfg={cfg} name={name} height={320} focus={CLOSE.includes(tab) ? "face" : "body"} cheer={cheer} />
        <span className="av-hint">{t("Desliza para girarlo")}</span>
        <span className="av-mini"><AvatarBust cfg={cfg} size={52} /></span>
      </div>
      <div className="chips mt12 av-tabs" role="tablist">
        {TABS.map((x) => <button key={x} type="button" role="tab" aria-selected={tab === x} className={`chip${tab === x ? " on" : ""}`} onClick={() => setTab(x)}>{t(TAB_NAMES[x])}</button>)}
      </div>
      <div className="card mt12 av-panel" key={tab}>
        {tab === "skin" && swatches(SKINS, cfg.skin, (c) => set({ skin: c }), t("Piel"))}
        {tab === "hair" && <>
          {chips(HAIRS, cfg.hair, HAIR_NAMES, (h) => set({ hair: h }))}
          {(cfg.hair !== "none" || cfg.beard !== "none") && <>{label("Color del pelo")}{swatches(HAIR_COLORS, cfg.hairColor, (c) => set({ hairColor: c }), t("Color del pelo"))}</>}
        </>}
        {tab === "face" && <>
          {label("Expresión")}{chips(FACES, cfg.face, FACE_NAMES, (f) => set({ face: f }))}
          {label("Barba")}{chips(BEARDS, cfg.beard, BEARD_NAMES, (b) => set({ beard: b }))}
          {label("Ojos")}{swatches(EYE_COLORS, cfg.eyes, (c) => set({ eyes: c }), t("Ojos"))}
        </>}
        {tab === "shirt" && <>
          {club && <button type="button" className="btn sec" onClick={() => set({ shirt: club.color1, shirt2: club.color2, socks: club.color1, shorts: club.color2 === "#FFFFFF" ? "#111111" : club.color1 })}>{t("Colores de {club}", { club: club.name })}</button>}
          {label("Diseño")}{chips(PATTERNS, cfg.pattern, PATTERN_NAMES, (p) => set({ pattern: p }))}
          {label("Color principal")}{swatches(KIT_COLORS, cfg.shirt, (c) => set({ shirt: c }), t("Color principal"))}
          {label("Segundo color")}{swatches(KIT_COLORS, cfg.shirt2, (c) => set({ shirt2: c }), t("Segundo color"))}
          {label("Cuello y mangas")}
          <div className="chips av-chips">
            {COLLARS.map((k) => <button key={k} type="button" className={`chip${cfg.collar === k ? " on" : ""}`} onClick={() => set({ collar: k })}>{t(COLLAR_NAMES[k])}</button>)}
            {toggle(cfg.longSleeves, "Manga larga", () => set({ longSleeves: !cfg.longSleeves }))}
          </div>
        </>}
        {tab === "shorts" && <>
          {label("Short")}{swatches(KIT_COLORS, cfg.shorts, (c) => set({ shorts: c }), t("Short"))}
          {label("Medias")}{swatches(KIT_COLORS, cfg.socks, (c) => set({ socks: c }), t("Medias"))}
        </>}
        {tab === "boots" && swatches(BOOT_COLORS, cfg.boots, (c) => set({ boots: c }), t("Botines"))}
        {tab === "extras" && <>
          <div className="chips av-chips">
            {toggle(cfg.armband, "Cinta de capitán", () => set({ armband: !cfg.armband }))}
            {toggle(cfg.gloves, "Guantes de arquero", () => set({ gloves: !cfg.gloves }))}
          </div>
          {label("Vincha")}
          <div className="av-sw"><button type="button" className="none" aria-checked={!cfg.headband} role="radio" aria-label={t("Sin vincha")} onClick={() => set({ headband: null })}>✕</button>{swatches(EXTRA_COLORS, cfg.headband, (c) => set({ headband: c }), t("Vincha"))}</div>
          {label("Muñequeras")}
          <div className="av-sw"><button type="button" className="none" aria-checked={!cfg.wrist} role="radio" aria-label={t("Sin muñequeras")} onClick={() => set({ wrist: null })}>✕</button>{swatches(EXTRA_COLORS, cfg.wrist, (c) => set({ wrist: c }), t("Muñequeras"))}</div>
        </>}
        {tab === "number" && <div className="av-num">
          <button type="button" className="iconbtn glass dark" onClick={() => set({ number: (cfg.number + 99) % 100 })} aria-label="−">−</button>
          <span className="av-big">{cfg.number}</span>
          <button type="button" className="iconbtn glass dark" onClick={() => set({ number: (cfg.number + 1) % 100 })} aria-label="+">+</button>
          <div className="chips">{[1, 7, 9, 10, 11, 23].map((n) => <button key={n} type="button" className={`chip${cfg.number === n ? " on" : ""}`} onClick={() => set({ number: n })}>{n}</button>)}</div>
        </div>}
      </div>
      {err && <p className="err mt8">{err}</p>}
      <button type="button" className="btn pri mt16" onClick={save} disabled={busy} aria-busy={busy || undefined}>
        <BusyLabel busy={busy} text={t("Guardando…")}>{saved ? t("¡Guardado!") : t("Guardar mi avatar")}</BusyLabel>
      </button>
    </div>
  );
}
