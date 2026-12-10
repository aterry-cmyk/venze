import { LOCALE, type Lang } from "./i18n";

const TODAY: Record<Lang, [string, string]> = { es: ["Hoy", "Mañana"], en: ["Today", "Tomorrow"], pt: ["Hoje", "Amanhã"] };

export function when(iso: string, lang: Lang = "es") {
  const loc = LOCALE[lang];
  const d = new Date(iso);
  const now = new Date();
  const day = 86400000;
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" });
  if (d.getTime() >= startToday && d.getTime() < startToday + day) return `${TODAY[lang][0]} ${t}`;
  if (d.getTime() >= startToday + day && d.getTime() < startToday + 2 * day) return `${TODAY[lang][1]} ${t}`;
  return `${d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })} ${t}`;
}
export function ago(iso: string, lang: Lang = "es") {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return lang === "en" ? "now" : lang === "pt" ? "agora" : "ahora";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
export function km(m: number) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}
export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}
export function compact(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n);
}
