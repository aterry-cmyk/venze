"use client";
import { useEffect, useState } from "react";
import { FX_DEFAULT, FX_KEY, type Fx } from "@/lib/fx";
import { useT } from "./I18n";

const LEVELS: { id: Fx; label: string; sub: string }[] = [
  { id: "off", label: "Quieto", sub: "Nada se mueve" },
  { id: "soft", label: "Suave", sub: "El fondo se mueve despacio" },
  { id: "full", label: "Completo", sub: "Destellos y luces en los bordes" },
];

/** Ajustes: how much light and motion. Applies at once and stays on this phone. */
export function FxPicker() {
  const t = useT();
  const [fx, setFx] = useState<Fx>(FX_DEFAULT);
  useEffect(() => {
    const f = document.documentElement.getAttribute("data-fx");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the page, after hydration
    if (f === "off" || f === "soft" || f === "full") setFx(f);
  }, []);
  const pick = (f: Fx) => {
    setFx(f);
    document.documentElement.setAttribute("data-fx", f);
    try { localStorage.setItem(FX_KEY, f); } catch { /* private mode: applies until the page closes */ }
  };
  return (
    <div className="fxpick" role="radiogroup" aria-label={t("Luces y movimiento")}>
      {LEVELS.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={fx === l.id} className={fx === l.id ? "on" : ""} onClick={() => pick(l.id)}>
          <b>{t(l.label)}</b><small>{t(l.sub)}</small>
        </button>
      ))}
    </div>
  );
}
