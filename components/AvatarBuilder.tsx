"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AvatarStage } from "./AvatarStage";
import { AvatarBust } from "./AvatarBust";
import { saveAvatar } from "@/app/actions/avatar";
import { BOOT_COLORS, HAIR_COLORS, HAIRS, KIT_COLORS, PATTERNS, SKINS, type AvatarCfg } from "@/lib/avatar";
import { BusyLabel } from "./Form";
import { useT } from "./I18n";

type Tab = "skin" | "hair" | "shirt" | "shorts" | "boots" | "number";
const HAIR_NAMES: Record<AvatarCfg["hair"], string> = { none: "Sin pelo", buzz: "Rapado", short: "Corto", curly: "Rizado", long: "Largo", mohawk: "Cresta", afro: "Afro" };
const PATTERN_NAMES: Record<AvatarCfg["pattern"], string> = { plain: "Liso", stripes: "Rayas", hoops: "Franjas", half: "Mitades", sash: "Banda", sleeves: "Mangas" };

/** Build your block avatar: spin it, pick skin, hair, kit, boots and number, save. */
export function AvatarBuilder({ start, club }: { start: AvatarCfg; club: { name: string; color1: string; color2: string } | null }) {
  const [cfg, setCfg] = useState(start);
  const [tab, setTab] = useState<Tab>("skin");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, go] = useTransition();
  const router = useRouter();
  const t = useT();
  const set = (p: Partial<AvatarCfg>) => { setCfg((c) => ({ ...c, ...p })); setSaved(false); };
  const swatches = (list: readonly string[], value: string, pick: (c: string) => void, label: string) => (
    <div className="av-sw" role="radiogroup" aria-label={label}>
      {list.map((c) => <button key={c} type="button" role="radio" aria-checked={value.toLowerCase() === c.toLowerCase()} aria-label={c} style={{ background: c }} onClick={() => pick(c)} />)}
    </div>
  );
  function save() {
    setErr("");
    go(async () => {
      const r = await saveAvatar(cfg);
      if (r.error) { setErr(t(r.error)); return; }
      setSaved(true); navigator.vibrate?.(15);
      router.refresh();
    });
  }
  return (
    <div className="av-build">
      <div className="av-stagewrap">
        <AvatarStage cfg={cfg} height={300} />
        <span className="av-hint">{t("Desliza para girarlo")}</span>
        <span className="av-mini"><AvatarBust cfg={cfg} size={52} /></span>
      </div>
      <div className="chips mt12 av-tabs" role="tablist">
        {(["skin", "hair", "shirt", "shorts", "boots", "number"] as Tab[]).map((x) => (
          <button key={x} type="button" role="tab" aria-selected={tab === x} className={`chip${tab === x ? " on" : ""}`} onClick={() => setTab(x)}>
            {t({ skin: "Piel", hair: "Pelo", shirt: "Camiseta", shorts: "Short", boots: "Botines", number: "Número" }[x])}
          </button>
        ))}
      </div>
      <div className="card mt12 av-panel">
        {tab === "skin" && swatches(SKINS, cfg.skin, (c) => set({ skin: c }), t("Piel"))}
        {tab === "hair" && <>
          <div className="chips">{HAIRS.map((h) => <button key={h} type="button" className={`chip${cfg.hair === h ? " on" : ""}`} onClick={() => set({ hair: h })}>{t(HAIR_NAMES[h])}</button>)}</div>
          {cfg.hair !== "none" && <div className="mt12">{swatches(HAIR_COLORS, cfg.hairColor, (c) => set({ hairColor: c }), t("Color del pelo"))}</div>}
        </>}
        {tab === "shirt" && <>
          {club && <button type="button" className="btn sec" onClick={() => set({ shirt: club.color1, shirt2: club.color2, socks: club.color1, shorts: club.color2 === "#FFFFFF" ? "#111111" : club.color1 })}>{t("Colores de {club}", { club: club.name })}</button>}
          <div className="chips mt12">{PATTERNS.map((p) => <button key={p} type="button" className={`chip${cfg.pattern === p ? " on" : ""}`} onClick={() => set({ pattern: p })}>{t(PATTERN_NAMES[p])}</button>)}</div>
          <div className="t12 mut mt12">{t("Color principal")}</div>{swatches(KIT_COLORS, cfg.shirt, (c) => set({ shirt: c }), t("Color principal"))}
          {cfg.pattern !== "plain" && <><div className="t12 mut mt12">{t("Segundo color")}</div>{swatches(KIT_COLORS, cfg.shirt2, (c) => set({ shirt2: c }), t("Segundo color"))}</>}
        </>}
        {tab === "shorts" && <>
          <div className="t12 mut">{t("Short")}</div>{swatches(KIT_COLORS, cfg.shorts, (c) => set({ shorts: c }), t("Short"))}
          <div className="t12 mut mt12">{t("Medias")}</div>{swatches(KIT_COLORS, cfg.socks, (c) => set({ socks: c }), t("Medias"))}
        </>}
        {tab === "boots" && swatches(BOOT_COLORS, cfg.boots, (c) => set({ boots: c }), t("Botines"))}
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
