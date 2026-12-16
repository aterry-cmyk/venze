"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/motion/Go";
import { guideFor, nextInTour } from "@/lib/demo-guide";
import { useT } from "./I18n";

/** Demo accounts only: a DEMO strip on every screen; its "¿Para qué sirve?" button opens a card about the section. */
export function DemoGuide() {
  const path = usePathname();
  const t = useT();
  const guide = guideFor(path);
  const [open, setOpen] = useState<string | null>(null);   // the section id whose card is open
  const showing = !!guide && open === guide.id;
  const close = () => setOpen(null);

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
                <Link href={next} className="btn pri" onClick={() => setOpen(nextGuide.id)}>{t("Siguiente: {x}", { x: t(nextGuide.title) })}</Link>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
