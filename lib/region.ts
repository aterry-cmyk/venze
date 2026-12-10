import { LOCALE, type Lang } from "./i18n";
import { DISTRICTS, LIMA_CENTER, type District } from "./districts";

/**
 * Everything that changes from country to country lives here: currency, the areas players pick
 * (districts in Lima, comunas in Santiago, …), which payment apps people use, the time zone, the phone prefix.
 * Wording elsewhere stays neutral Spanish ("partido", "cancha"). Peru is the first region.
 */
export type Region = {
  code: string; name: string; locale: string; currency: string; timeZone: string; phonePrefix: string;
  areaLabel: string; areas: District[]; center: { lat: number; lng: number };
  /** How the area list is grouped in pickers (Lima / Callao). */
  groups: { label: string; areas: District[] }[];
  /** Payment apps people use to send each other money, as examples in the organizer's field. */
  payApps: string;
};

export const REGIONS: Record<string, Region> = {
  PE: {
    code: "PE", name: "Perú", locale: "es-PE", currency: "PEN", timeZone: "America/Lima", phonePrefix: "+51",
    areaLabel: "Distrito", areas: DISTRICTS, center: LIMA_CENTER, payApps: "Yape, Plin o transferencia",
    groups: [{ label: "Lima", areas: DISTRICTS.filter((d) => !d.callao) }, { label: "Callao", areas: DISTRICTS.filter((d) => d.callao) }],
  },
};

export const REGION = REGIONS.PE;

/** A price in the region's currency: "S/ 120", "S/ 9.50". */
export function money(n: number | string | null | undefined, r: Region = REGION) {
  if (n == null || n === "") return null;
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return new Intl.NumberFormat(r.locale, { style: "currency", currency: r.currency, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })
    .format(v).replace(/ /g, " ");
}

/** "mié 9 dic, 8:00 p. m." in the region's time zone (used where the server writes a time into text). */
export function regionTime(iso: string, r: Region = REGION, lang?: Lang) {
  return new Intl.DateTimeFormat(lang ? LOCALE[lang] : r.locale, { timeZone: r.timeZone, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** The region's currency sign for labels: "S/" for Peru, "$" for most of the Americas. */
export function currencySign(r: Region = REGION) {
  return new Intl.NumberFormat(r.locale, { style: "currency", currency: r.currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? r.currency;
}
