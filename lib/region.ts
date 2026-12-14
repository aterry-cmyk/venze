import { LOCALE, type Lang } from "./i18n";
import { COUNTRIES, countryOf, type Country, type CountryCode } from "./areas/countries";

/**
 * Everything that changes from country to country: currency, the time zone, the phone prefix, the payment apps,
 * what the areas are called. Venze runs in Peru, the United States, Colombia and Brazil (lib/areas/countries.ts);
 * each player, court and game belongs to one of them. Wording elsewhere stays neutral.
 */
export type Region = Country & { timeZone: string };

const DEFAULT_TZ: Record<CountryCode, string> = { PE: "America/Lima", US: "America/New_York", CO: "America/Bogota", BR: "America/Sao_Paulo", SV: "America/El_Salvador" };

/** The region of a country (and, for the time zone, a state: the US and Brazil have several). Unknown → Peru. */
export function regionOf(country?: string | null, timeZone?: string | null): Region {
  const c = countryOf(country);
  return { ...c, timeZone: timeZone || DEFAULT_TZ[c.code] };
}

/** Peru, for code that has no player or game to go by. */
export const REGION: Region = regionOf("PE");
export const REGIONS = Object.fromEntries(Object.keys(COUNTRIES).map((k) => [k, regionOf(k)])) as Record<CountryCode, Region>;

/** A price in the region's currency: "S/ 120", "$15", "R$ 30", "$ 50.000". */
export function money(n: number | string | null | undefined, r: Region = REGION) {
  if (n == null || n === "") return null;
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return new Intl.NumberFormat(r.locale, { style: "currency", currency: r.currency, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })
    .format(v).replace(/\u00a0/g, " ");
}

/** "mié 9 dic, 8:00 p. m." in the region's time zone (used where the server writes a time into text). */
export function regionTime(iso: string, r: Region = REGION, lang?: Lang) {
  return new Intl.DateTimeFormat(lang ? LOCALE[lang] : r.locale, { timeZone: r.timeZone, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** The region's currency sign for labels: "S/" for Peru, "$" for the US and Colombia, "R$" for Brazil. */
export function currencySign(r: Region = REGION) {
  return new Intl.NumberFormat(r.locale, { style: "currency", currency: r.currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? r.currency;
}
