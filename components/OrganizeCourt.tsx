"use client";
import { useState } from "react";
import Link from "@/components/motion/Go";
import {perPlayer } from "@/lib/districts";
import { currencySign, money } from "@/lib/region";
import { useT } from "@/components/I18n";
import { Icon } from "@/components/Icon";
import { WhenFields } from "@/components/LocalTime";

type Court = { id: string; name: string; district: string | null; kind: string; price_hour: number | null };

/** Court, length and what it costs: the per-player share updates as you type. */
export function OrganizeCourt({ courts, selected, myDistrict, players, startMode }: { courts: Court[]; selected?: string; myDistrict: string; players: Record<string, number>; startMode?: string }) {
  const t = useT();
  const [court, setCourt] = useState(selected ?? "");
  const [minutes, setMinutes] = useState(60);
  const [mode, setMode] = useState(startMode && startMode in players ? startMode : "5v5");
  const [visibility, setVisibility] = useState<"public" | "invite">("public");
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
  const ORDER = ["5v5", "7v7", "11v11", "3v3", "1v1", "training"].filter((m) => m in players);
  return (
    <>
      <div className="fmt-row" role="radiogroup" aria-label={t("Formato")}>
        {ORDER.map((m) => (
          <label key={m} className="fmt">
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
            <Icon name="users" size={18} />{m === "training" ? t("Entreno") : m}
          </label>
        ))}
      </div>
      <div className="rows">
        <label className="rowi" htmlFor="court">
          <Icon name="pin" />
          <span className="rv"><small>{t("Cancha")}</small>
            <select className="rv-in" id="court" name="court" value={court} onChange={(e) => { setCourt(e.target.value); setCost(""); }} required>
              <option value="">{t("Elige la cancha")}</option>
              {order.map((g) => (
                <optgroup key={g} label={g}>
                  {groups.get(g)!.map((c) => <option key={c.id} value={c.id}>{c.name}{c.kind === "paid" ? (c.price_hour ? ` · ${money(c.price_hour)}/h` : ` · ${t("pagada")}`) : ` · ${t("gratis")}`}</option>)}
                </optgroup>
              ))}
            </select></span>
          <Icon name="chev" size={18} />
        </label>
        <div className="rowi">
          <Icon name="calendar" />
          <span className="rv"><small>{t("Día y hora")}</small><WhenFields row /></span>
          <span />
        </div>
        <label className="rowi" htmlFor="game_type">
          <Icon name="trophy" />
          <span className="rv"><small>{t("Tipo de partido")}</small>
            <select className="rv-in" id="game_type" name="game_type" defaultValue="competitive" disabled={mode === "training"}>
              <option value="competitive">{t("Competitivo")}</option>
              <option value="friendly">{t("Amistoso")}</option>
            </select></span>
          <Icon name="chev" size={18} />
        </label>
        <div className="rowi vis">
          <Icon name="globe" />
          <span className="vis-seg" role="radiogroup" aria-label={t("Quién puede verlo")}>
            <label className={visibility === "public" ? "on" : ""}><input type="radio" name="visibility" value="public" checked={visibility === "public"} onChange={() => setVisibility("public")} />{t("Público")}</label>
            <label className={visibility === "invite" ? "on" : ""}><input type="radio" name="visibility" value="invite" checked={visibility === "invite"} onChange={() => setVisibility("invite")} />{t("Por invitación")}</label>
          </span>
          <span />
        </div>
      </div>
      <p className="t12 mut2 vis-note">{mode === "training" ? t("Un entreno no tiene ganador: suma por las horas que juegas.")
        : visibility === "invite" ? t("No aparece en las listas: solo entran los que tengan tu enlace.")
        : t("Competitivo: el que gana suma puntos extra. Amistoso: todos suman por jugar, sin bono por ganar.")}</p>
      <div className="rows">
        <label className="rowi" htmlFor="duration">
          <Icon name="timer" />
          <span className="rv"><small>{t("Duración")}</small>
            <select className="rv-in" id="duration" name="duration" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[60, 90, 120].map((m) => <option key={m} value={m}>{t("{n} minutos", { n: m })}</option>)}
            </select></span>
          <Icon name="chev" size={18} />
        </label>
        <label className="rowi" htmlFor="cost">
          <Icon name="wallet" />
          <span className="rv"><small>{t("Costo total")} ({currencySign()})</small>
            <input className="rv-in" id="cost" name="cost" inputMode="decimal" value={shown} onChange={(e) => setCost(e.target.value)} placeholder={picked?.kind === "free" ? t("Gratis") : "0"} /></span>
          <span />
        </label>
      </div>
      <p className="t13 mut">
        {t("¿No está tu cancha?")} <Link href="/courts/new" className="acc b">{t("Agrégala")}</Link>
        {mode !== "training" && <> · {each ? <>{t("Cada jugador paga")} <b className="acc">{money(each)}</b> {t("si son {n}.", { n: players[mode] })}</> : t("Si la cancha es gratis, deja el costo vacío.")}</>}
      </p>
    </>
  );
}
