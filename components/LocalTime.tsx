"use client";
import { useSyncExternalStore } from "react";
import { when } from "@/lib/format";
import { useLang, useT } from "./I18n";
const noop = () => () => {};
/** Times are stored in UTC and shown in the player's own time zone. */
export function LocalTime({ iso }: { iso: string }) {
  const lang = useLang();
  const text = useSyncExternalStore(noop, () => when(iso, lang), () => "");
  return <span suppressHydrationWarning>{text}</span>;
}
export function TzField() {
  const tz = useSyncExternalStore(noop, () => String(new Date().getTimezoneOffset()), () => "0");
  return <input type="hidden" name="tz" value={tz} />;
}

function localParts(minutesAhead: number) {
  const d = new Date(Date.now() + minutesAhead * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
/** Day + kick-off in the player's own time zone (the server can't know it). */
export function WhenFields({ dateLabel = "Día", timeLabel = "Hora", ahead = 60, row = false }: { dateLabel?: string; timeLabel?: string; ahead?: number; row?: boolean }) {
  const t = useT();
  const today = useSyncExternalStore(noop, () => localParts(0).date, () => "");
  const def = useSyncExternalStore(noop, () => JSON.stringify(localParts(ahead)), () => "");
  const d = def ? (JSON.parse(def) as { date: string; time: string }) : { date: "", time: "" };
  // as one row of a settings list: the two inputs side by side, labelled for screen readers
  if (row) return (
    <span className="rv-pair">
      <input className="rv-in rv-date" id="date" name="date" type="date" aria-label={t(dateLabel)} min={today || undefined} defaultValue={d.date} key={`d${d.date}`} required />
      <input className="rv-in rv-time" id="time" name="time" type="time" aria-label={t(timeLabel)} defaultValue={d.time} key={`t${d.time}`} required />
    </span>
  );
  return (
    <div className="grid2">
      <div className="field"><label htmlFor="date">{t(dateLabel)}</label><input className="input" id="date" name="date" type="date" min={today || undefined} defaultValue={d.date} key={d.date} required /></div>
      <div className="field"><label htmlFor="time">{t(timeLabel)}</label><input className="input" id="time" name="time" type="time" defaultValue={d.time} key={d.time} required /></div>
    </div>
  );
}

/** "Check-in opens …" in the player's own time zone, so it matches the game header. */
export function CheckinNote({ startsAt }: { startsAt: string }) {
  const t = useT();
  const lang = useLang();
  const iso = new Date(new Date(startsAt).getTime() - 30 * 60000).toISOString();
  const time = useSyncExternalStore(noop, () => when(iso, lang), () => "");
  return <p className="t13 mut center" suppressHydrationWarning>{time ? t("El check-in abre 30 minutos antes: {time}", { time }) : null}</p>;
}
