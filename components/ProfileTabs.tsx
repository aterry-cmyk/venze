"use client";
import { useState } from "react";
import { useT } from "./I18n";

/** Resumen · Destacados · Vitrina · Estadísticas, with a lime underline under the open one. */
export function ProfileTabs({ overview, clips, trophies, stats }: { overview: React.ReactNode; clips: React.ReactNode; trophies: React.ReactNode; stats: React.ReactNode }) {
  const t = useT();
  const [tab, setTab] = useState(0);
  const tabs = [t("Resumen"), t("Destacados"), t("Vitrina"), t("Estadísticas")];
  return (
    <>
      <div className="ptabs" role="tablist" style={{ "--n": tab } as React.CSSProperties}>
        {tabs.map((x, i) => <button key={x} type="button" role="tab" aria-selected={tab === i} className={tab === i ? "on" : ""} onClick={() => setTab(i)}>{x}</button>)}
        <i aria-hidden />
      </div>
      <div className="ptab-body" key={tab}>{[overview, clips, trophies, stats][tab]}</div>
    </>
  );
}
