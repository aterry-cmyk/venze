// Every state and city of our countries (server only: the data is ~1 MB).
// Sources and licences: lib/areas/SOURCES.md. Rebuild with scripts/build-areas.py.
import PE from "./data/PE.json";
import US from "./data/US.json";
import CO from "./data/CO.json";
import BR from "./data/BR.json";
import SV from "./data/SV.json";
import { isCountry, type CountryCode } from "./countries";

/** A 4th value of 1: the position is approximate (the district's municipality, not the town itself). */
type City = [name: string, lat: number, lng: number, approx?: 1];
type State = { code: string; name: string; tz: string; cities: City[] };
const DATA = { PE, US, CO, BR, SV } as unknown as Record<CountryCode, { states: State[] }>;

export function statesOf(c: string) {
  if (!isCountry(c)) return [];
  return DATA[c].states.map((s) => ({ code: s.code, name: s.name, tz: s.tz }));
}
export function stateOf(c: string, s: string | null | undefined) {
  return isCountry(c) && s ? DATA[c].states.find((x) => x.code === s) ?? null : null;
}
export function citiesOf(c: string, s: string) {
  return stateOf(c, s)?.cities.map(([name, lat, lng]) => ({ name, lat, lng })) ?? [];
}
/** The place, if it exists: used to check what a player picked and to centre maps. */
export function findPlace(c: string | null | undefined, s: string | null | undefined, area: string | null | undefined) {
  if (!c || !s || !area) return null;
  const st = stateOf(c, s);
  const city = st?.cities.find((x) => x[0] === area);
  return st && city ? { country: c as CountryCode, state: st.code, stateName: st.name, area: city[0], lat: city[1], lng: city[2], tz: st.tz } : null;
}
/** The city closest to a GPS position, across our countries (the position isn't stored). Approximate positions are skipped. */
export function nearestPlace(lat: number, lng: number) {
  let best: { country: CountryCode; state: string; area: string; d: number } | null = null;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const c of Object.keys(DATA) as CountryCode[]) {
    for (const s of DATA[c].states) for (const [name, la, ln, approx] of s.cities) {
      if (approx) continue;
      const d = (la - lat) ** 2 + ((ln - lng) * k) ** 2;
      if (!best || d < best.d) best = { country: c, state: s.code, area: name, d };
    }
  }
  // farther than ~150 km from any city we know: not in one of our countries
  return best && Math.sqrt(best.d) * 111 < 150 ? { country: best.country, state: best.state, area: best.area } : null;
}
/** Cities near a place (for "where do you play"), nearest first. */
export function nearbyCities(c: string, s: string, area: string, n = 12) {
  const p = findPlace(c, s, area);
  if (!p) return [];
  return citiesOf(c, s).map((x) => ({ ...x, d: (x.lat - p.lat) ** 2 + (x.lng - p.lng) ** 2 })).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.name);
}
export function timeZoneOf(c: string | null | undefined, s: string | null | undefined) {
  return (c && stateOf(c, s)?.tz) || (c === "US" ? "America/New_York" : c === "CO" ? "America/Bogota" : c === "BR" ? "America/Sao_Paulo" : c === "SV" ? "America/El_Salvador" : "America/Lima");
}

/** Kilometres between two points (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Where a map opens for a place filter: the city, else the middle of the state's cities, else the country. */
export function centerOf(c: string | null | undefined, s?: string | null, area?: string | null) {
  const p = findPlace(c, s, area);
  if (p) return { lat: p.lat, lng: p.lng };
  const st = c ? stateOf(c, s) : null;
  if (st?.cities.length) return { lat: st.cities.reduce((a, x) => a + x[1], 0) / st.cities.length, lng: st.cities.reduce((a, x) => a + x[2], 0) / st.cities.length };
  return null;
}
