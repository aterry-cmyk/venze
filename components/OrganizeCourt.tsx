"use client";
import { useState } from "react";
import Link from "@/components/motion/Go";
import {perPlayer } from "@/lib/districts";
import { currencySign, money } from "@/lib/region";

type Court = { id: string; name: string; district: string | null; kind: string; price_hour: number | null };

/** Court, length and what it costs: the per-player share updates as you type. */
export function OrganizeCourt({ courts, selected, myDistrict, players }: { courts: Court[]; selected?: string; myDistrict: string; players: Record<string, number> }) {
  const [court, setCourt] = useState(selected ?? "");
  const [minutes, setMinutes] = useState(60);
  const [mode, setMode] = useState("5v5");
  const picked = courts.find((c) => c.id === court);
  const suggested = picked?.kind === "paid" && picked.price_hour ? Math.round(Number(picked.price_hour) * (minutes / 60) * 100) / 100 : null;
  const [cost, setCost] = useState<string>("");
  const shown = cost !== "" ? cost : suggested != null ? String(suggested) : "";
  const each = perPlayer(shown, players[mode] ?? 10);
  const groups = new Map<string, Court[]>();
  for (const c of courts) {
    const k = c.district ?? "Sin zona";
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const order = [...groups.keys()].sort((a, b) => (a === myDistrict ? -1 : b === myDistrict ? 1 : a.localeCompare(b)));
  return (
    <>
      <div className="field"><label>Formato</label>
        <div className="grid3">
          {Object.keys(players).map((m) => (
            <label key={m} className="modepick rel">
              <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
              {m === "training" ? "Entreno" : m.replace("v", " vs ")}
              <small>{m === "training" ? "sin rival" : `${players[m]} jugadores`}</small>
            </label>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="court">Cancha</label>
        <select className="input" id="court" name="court" value={court} onChange={(e) => { setCourt(e.target.value); setCost(""); }} required>
          <option value="">Elige la cancha</option>
          {order.map((g) => (
            <optgroup key={g} label={g}>
              {groups.get(g)!.map((c) => <option key={c.id} value={c.id}>{c.name}{c.kind === "paid" ? (c.price_hour ? ` · ${money(c.price_hour)}/h` : " · pagada") : " · gratis"}</option>)}
            </optgroup>
          ))}
        </select>
        <span className="t12 mut2">¿No está? <Link href="/courts/new" className="acc b">Agrégala</Link></span>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="duration">Minutos</label>
          <select className="input" id="duration" name="duration" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[60, 90, 120].map((m) => <option key={m} value={m}>{m}</option>)}
          </select></div>
        <div className="field"><label htmlFor="cost">Costo total ({currencySign()})</label>
          <input className="input" id="cost" name="cost" inputMode="decimal" value={shown} onChange={(e) => setCost(e.target.value)} placeholder={picked?.kind === "free" ? "Gratis" : "0"} /></div>
      </div>
      {mode !== "training" && <p className="t13 mut">{each ? <>Cada jugador paga <b className="acc">{money(each)}</b> si son {players[mode]}.</> : "Si la cancha es gratis, deja el costo vacío."}{suggested != null && cost === "" ? " Calculado con el precio por hora." : ""}</p>}
    </>
  );
}
