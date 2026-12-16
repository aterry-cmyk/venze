"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/motion/Go";
import { guideFor, nextInTour } from "@/lib/demo-guide";
import { useT } from "./I18n";

const KEY = "venze-demo-seen";

// which sections this browser has already been shown (kept on the device only)
function parseSeen(raw: string): string[] {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
const readSeen = () => parseSeen(localStorage.getItem(KEY) ?? "[]");
const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
const snapshot = () => localStorage.getItem(KEY) ?? "[]";
const serverSnapshot = () => null;

/** Demo accounts only: a "what is this section for" card on every screen, opened by itself the first time. */
export function DemoGuide() {
  const path = usePathname();
  const t = useT();
  const guide = guideFor(path);
  const seenRaw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const [open, setOpen] = useState<string | null>(null);   // the section id whose card is open
  const [closed, setClosed] = useState<string[]>([]);      // closed in this visit

  const seenHere = seenRaw === null ? null : parseSeen(seenRaw);
  const unseen = !!guide && seenHere !== null && !seenHere.includes(guide.id) && !closed.includes(guide.id);
  const showing = !!guide && (open === guide.id || unseen);

  function close() {
    if (!guide) return;
    const seen = readSeen();
    if (!seen.includes(guide.id)) {
      try { localStorage.setItem(KEY, JSON.stringify([...seen, guide.id])); } catch { /* private mode: it just shows again */ }
    }
    setClosed((c) => [...c, guide.id]);
    setOpen(null);
  }

  useEffect(() => {
    if (!showing) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });

  const next = nextInTour(path);
  const nextGuide = next ? guideFor(next) : null;

  return (
    <>
      <div className="demo-strip" role="note">
        <span>{t("DEMO · Datos de ejemplo")}</span>
        {guide && (
          <button type="button" onClick={() => setOpen(guide.id)} aria-label={t("¿Para qué sirve esta sección?")}>
            <b>?</b> {t("¿Para qué sirve?")}
          </button>
        )}
      </div>
      {guide && showing && (
        <div className="demo-sheet-wrap" onClick={close}>
          <section className="demo-sheet" role="dialog" aria-modal="true" aria-labelledby="demo-title" onClick={(e) => e.stopPropagation()}>
            <div className="demo-tag">{t("DEMO · Para qué sirve")}</div>
            <h2 id="demo-title">{t(guide.title)}</h2>
            <p>{t(guide.what)}</p>
            <div className="demo-can">{t("Aquí puedes")}</div>
            <ul>{guide.can.map((c) => <li key={c}>{t(c)}</li>)}</ul>
            <div className="demo-actions">
              <button type="button" className="btn sec" onClick={close}>{t("Entendido")}</button>
              {next && nextGuide && (
                <Link href={next} className="btn pri" onClick={close}>{t("Siguiente: {x}", { x: t(nextGuide.title) })}</Link>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
