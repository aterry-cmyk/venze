// Server-side check of a place a player picked (the lists are on the server).
import { findPlace } from "./index";
import { isCountry, type CountryCode } from "./countries";

/** Reads country/state/area from a form and returns the place if it exists, else an error message. */
export function placeFrom(f: FormData, names = { country: "country", state: "state", area: "area" }):
  { ok: true; country: CountryCode; state: string; area: string } | { ok: false; error: string } {
  const c = String(f.get(names.country) ?? ""), s = String(f.get(names.state) ?? ""), a = String(f.get(names.area) ?? "").trim();
  if (!isCountry(c)) return { ok: false, error: "Elige tu país." };
  if (!s) return { ok: false, error: "Elige tu región o estado." };
  const p = findPlace(c, s, a);
  if (!p) return { ok: false, error: "Elige tu ciudad o distrito de la lista." };
  return { ok: true, country: p.country, state: p.state, area: p.area };
}
