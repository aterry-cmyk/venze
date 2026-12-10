"use client";
import { useState } from "react";
import Link from "@/components/motion/Go";
import {perPlayer } from "@/lib/districts";
import { currencySign, money } from "@/lib/region";
import { useT } from "@/components/I18n";

type Court = { id: string; name: string; district: string | null; kind: string; price_hour: number | null };

/** Court, length and what it costs: the per-player share updates as you type. */
export function OrganizeCourt({ courts, selected, myDistrict, players, startMode }: { courts: Court[]; selected?: string; myDistrict: string; players: Record<string, number>; startMode?: string }) {
  const t = useT();
  const [court, setCourt] = useState(selected ?? "");
  const [minutes, setMinutes] = useState(60);
  const [mode, setMode] = useState(startMode && startMode in players ? startMode : "5v5");
  const picked = courts.find((c) => c.id === court);
  const suggested = picked?.kind === "paid" && picked.price_hour ? Math.round(Number(picked.price_hour) * (minutes / 60) * 100) / 100 : null;
  const [cost, setCost] = useState<string>("");
  const shown = cost !== "" ? cost : suggested != null ? String(suggested) : "";
  const each = perPlayer(shown, players[mode] ?? 10);
  const groups = new Map<string, Court[]>();
  for (const c of courts) {
    const k = c.district ?? t("Sin zona");
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const order = [...groups.keys()].sort((a, b) => (a === myDistrict ? -1 : b === myDistrict ? 1 : a.localeCompare(b)));
  return (
    <>
      <div className="field"><label>{t("Formato")}</label>
        <div className="grid3">
          {Object.keys(players).map((m) => (
            <label key={m} className="modepick rel">
              <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
              {m === "training" ? t("Entreno") : m.replace("v", " vs ")}
              <small>{m === "training" ? t("sin rival") : t("{n} jugadores", { n: players[m] })}</small>
            </label>
          ))}
        </div>
      </div>
      <div className="card formcard">
      <div className="field">
        <label htmlFor="court">{t("Cancha")}</label>
        <select className="input" id="court" name="court" value={court} onChange={(e) => { setCourt(e.target.value); setCost(""); }} required>
          <option value="">{t("Elige la cancha")}</option>
          {order.map((g) => (
            <optgroup key={g} label={g}>
              {groups.get(g)!.map((c) => <option key={c.id} value={c.id}>{c.name}{c.kind === "paid" ? (c.price_hour ? ` · ${money(c.price_hour)}/h` : ` · ${t("pagada")}`) : ` · ${t("gratis")}`}</option>)}
            </optgroup>
          ))}
        </select>
        <span className="t12 mut2">{t("¿No está?")} <Link href="/courts/new" className="acc b">{t("Agrégala")}</Link></span>
      </div>
      <div className="grid2">
        <div className="field"><label htmlFor="duration">{t("Minutos")}</label>
          <select className="input" id="duration" name="duration" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[60, 90, 120].map((m) => <option key={m} value={m}>{m}</option>)}
          </select></div>
        <div className="field"><label htmlFor="cost">{t("Costo total")} ({currencySign()})</label>
          <input className="input" id="cost" name="cost" inputMode="decimal" value={shown} onChange={(e) => setCost(e.target.value)} placeholder={picked?.kind === "free" ? t("Gratis") : "0"} /></div>
      </div>
      </div>
      {mode !== "training" && <p className="t13 mut">{each ? <>{t("Cada jugador paga")} <b className="acc">{money(each)}</b> {t("si son {n}.", { n: players[mode] })}</> : t("Si la cancha es gratis, deja el costo vacío.")}{suggested != null && cost === "" ? ` ${t("Calculado con el precio por hora.")}` : ""}</p>}
    </>
  );
}
