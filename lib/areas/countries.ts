// The countries Venze runs in. Client-safe (no city data): names, labels, money and phones.
export type CountryCode = "PE" | "US" | "CO" | "BR" | "SV";
export type Country = {
  code: CountryCode; name: string; locale: string; currency: string; phonePrefix: string;
  /** What a player picks under the country: departamento, state, estado… and the local area: distrito, city, município. */
  stateLabel: string; areaLabel: string;
  /** Payment apps people use to send each other money, as examples in the organizer's field. */
  payApps: string;
  /** Where the map opens before a player picks a place. */
  center: { lat: number; lng: number };
  /** The state a new player starts on in pickers. */
  defaultState: string;
};

export const COUNTRIES: Record<CountryCode, Country> = {
  PE: { code: "PE", name: "Perú", locale: "es-PE", currency: "PEN", phonePrefix: "+51", stateLabel: "Región", areaLabel: "Distrito",
    payApps: "Yape, Plin o transferencia", center: { lat: -12.08, lng: -77.03 }, defaultState: "LMA" },
  US: { code: "US", name: "Estados Unidos", locale: "en-US", currency: "USD", phonePrefix: "+1", stateLabel: "Estado", areaLabel: "Ciudad",
    payApps: "Venmo, Zelle o Cash App", center: { lat: 39.5, lng: -98.35 }, defaultState: "FL" },
  CO: { code: "CO", name: "Colombia", locale: "es-CO", currency: "COP", phonePrefix: "+57", stateLabel: "Departamento", areaLabel: "Municipio",
    payApps: "Nequi, Daviplata o transferencia", center: { lat: 4.65, lng: -74.08 }, defaultState: "DC" },
  BR: { code: "BR", name: "Brasil", locale: "pt-BR", currency: "BRL", phonePrefix: "+55", stateLabel: "Estado", areaLabel: "Ciudad",
    payApps: "Pix o transferencia", center: { lat: -23.55, lng: -46.63 }, defaultState: "SP" },
  SV: { code: "SV", name: "El Salvador", locale: "es-SV", currency: "USD", phonePrefix: "+503", stateLabel: "Departamento", areaLabel: "Distrito",
    payApps: "Transferencia o Tigo Money", center: { lat: 13.69, lng: -89.19 }, defaultState: "SS" },
};
export const COUNTRY_ORDER: CountryCode[] = ["PE", "US", "CO", "BR", "SV"];
export const isCountry = (c: unknown): c is CountryCode => typeof c === "string" && c in COUNTRIES;
export const countryOf = (c: string | null | undefined): Country => (isCountry(c) ? COUNTRIES[c] : COUNTRIES.PE);

/** A place as the app stores it: country code, state code, local area name. */
export type Place = { country: CountryCode; state: string; area: string };
/** "Miraflores" for Lima, "Austin, TX" elsewhere when the state matters for telling places apart. */
export function placeLabel(p: { area: string | null; state?: string | null; country?: string | null }, withState = false) {
  if (!p.area) return "";
  return withState && p.state && p.country !== "PE" ? `${p.area}, ${p.state}` : p.area;
}
