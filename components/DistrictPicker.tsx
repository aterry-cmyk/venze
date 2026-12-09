"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DISTRICTS, nearestDistrict } from "@/lib/districts";

/** Pick a district, or let the phone guess it once (the position isn't stored). */
export function DistrictPicker({ value, base }: { value: string; base: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const go = (d: string) => {
    const u = new URL(base, "http://x");
    if (d) u.searchParams.set("d", d); else u.searchParams.delete("d");
    router.push(u.pathname + u.search);
  };
  return (
    <div className="stack">
      <div className="row g8">
        <select className="input grow" aria-label="Distrito" value={value} onChange={(e) => go(e.target.value)}>
          <option value="">Toda Lima y Callao</option>
          <optgroup label="Lima">{DISTRICTS.filter((d) => !d.callao).map((d) => <option key={d.name}>{d.name}</option>)}</optgroup>
          <optgroup label="Callao">{DISTRICTS.filter((d) => d.callao).map((d) => <option key={d.name}>{d.name}</option>)}</optgroup>
        </select>
        <button type="button" className="iconbtn glass dark" aria-label="Usar mi ubicación" onClick={() => {
          if (!navigator.geolocation) return setNote("Este celular no comparte ubicación.");
          setNote("Buscando…");
          navigator.geolocation.getCurrentPosition((p) => { setNote(""); go(nearestDistrict(p.coords.latitude, p.coords.longitude).name); },
            () => setNote("Permite la ubicación o elige tu distrito."), { timeout: 10000 });
        }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/></svg>
        </button>
      </div>
      {note && <p className="t12 mut">{note}</p>}
    </div>
  );
}
