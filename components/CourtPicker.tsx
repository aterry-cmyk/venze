"use client";
import { useEffect, useState } from "react";
import Link from "@/components/motion/Go";
import { browserDb } from "@/lib/supabase/browser";
import { km } from "@/lib/format";
import { useT } from "@/components/I18n";

type Court = { id: string; name: string; distance_m?: number };

/** Courts sorted by distance when the phone shares its location (used once, never stored). */
export function CourtPicker({ fallback, selected }: { fallback: Court[]; selected?: string }) {
  const tr = useT();
  const [courts, setCourts] = useState<Court[]>(fallback);
  const [note, setNote] = useState("Buscando canchas cerca…");
  useEffect(() => {
    if (!navigator.geolocation) { const t = setTimeout(() => setNote(""), 0); return () => clearTimeout(t); }
    navigator.geolocation.getCurrentPosition(async (p) => {
      const { data } = await browserDb().rpc("nearby_courts", { p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_km: 30 });
      if (data?.length) setCourts(data);
      setNote(data?.length ? "" : "No hay canchas a 30 km. Agrega la tuya.");
    }, () => setNote(""), { timeout: 8000 });
  }, []);
  const list = selected && !courts.some((c) => c.id === selected) ? [...fallback.filter((c) => c.id === selected), ...courts] : courts;
  return (
    <div className="field">
      <label htmlFor="court">{tr("Cancha")}</label>
      <select className="input" id="court" name="court" defaultValue={selected} required key={list.length}>
        {!selected && <option value="">{tr("Elige una cancha")}</option>}
        {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.distance_m != null ? ` · ${km(c.distance_m)}` : ""}</option>)}
      </select>
      <span className="t12 mut2">{tr(note)} <Link href="/courts/new" className="acc b">{tr("Agregar cancha")}</Link></span>
    </div>
  );
}
