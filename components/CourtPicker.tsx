"use client";
import { useEffect, useState } from "react";
import Link from "@/components/motion/Go";
import { browserDb } from "@/lib/supabase/browser";
import { km } from "@/lib/format";

type Court = { id: string; name: string; distance_m?: number };

/** Courts sorted by distance when the phone shares its location (used once, never stored). */
export function CourtPicker({ fallback, selected }: { fallback: Court[]; selected?: string }) {
  const [courts, setCourts] = useState<Court[]>(fallback);
  const [note, setNote] = useState("Finding courts near you…");
  useEffect(() => {
    if (!navigator.geolocation) { const t = setTimeout(() => setNote(""), 0); return () => clearTimeout(t); }
    navigator.geolocation.getCurrentPosition(async (p) => {
      const { data } = await browserDb().rpc("nearby_courts", { p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_km: 30 });
      if (data?.length) setCourts(data);
      setNote(data?.length ? "" : "No courts within 30 km yet. Add yours.");
    }, () => setNote(""), { timeout: 8000 });
  }, []);
  const list = selected && !courts.some((c) => c.id === selected) ? [...fallback.filter((c) => c.id === selected), ...courts] : courts;
  return (
    <div className="field">
      <label htmlFor="court">Court</label>
      <select className="input" id="court" name="court" defaultValue={selected} required key={list.length}>
        {!selected && <option value="">Pick a court</option>}
        {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.distance_m != null ? ` · ${km(c.distance_m)}` : ""}</option>)}
      </select>
      <span className="t12 mut2">{note} <Link href="/courts/new" className="acc b">Add a court</Link></span>
    </div>
  );
}
