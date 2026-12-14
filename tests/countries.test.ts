import { describe, expect, it } from "vitest";
import { money, regionOf, currencySign } from "@/lib/region";
import { citiesOf, findPlace, nearestPlace, statesOf, timeZoneOf, distanceKm, nearbyCities } from "@/lib/areas";
import { placeFrom } from "@/lib/areas/check";
import { DISTRICTS } from "@/lib/districts";

describe("countries: money", () => {
  it("prices in each country's currency", () => {
    expect(money(120, regionOf("PE"))).toBe("S/ 120");
    expect(money(15, regionOf("US"))).toBe("$15");
    expect(money(50000, regionOf("CO"))).toMatch(/^\$ ?50\.000$/);
    expect(money(30, regionOf("BR"))).toMatch(/^R\$ ?30$/);
    expect(currencySign(regionOf("BR"))).toBe("R$");
    expect(money(40, regionOf("SV"))).toBe("$40"); // El Salvador uses the US dollar
  });
  it("time zones follow the state", () => {
    expect(timeZoneOf("US", "CA")).toBe("America/Los_Angeles");
    expect(timeZoneOf("US", "TX")).toBe("America/Chicago");
    expect(timeZoneOf("BR", "AM")).toBe("America/Manaus");
    expect(timeZoneOf("CO", "ANT")).toBe("America/Bogota");
    expect(timeZoneOf("SV", "SS")).toBe("America/El_Salvador");
  });
});

describe("countries: places", () => {
  it("has every state", () => {
    expect(statesOf("PE")).toHaveLength(26); // 24 departments + Lima Metropolitana + Callao
    expect(statesOf("US")).toHaveLength(51); // 50 states + DC
    expect(statesOf("CO")).toHaveLength(33);
    expect(statesOf("BR")).toHaveLength(27);
    expect(statesOf("SV")).toHaveLength(14); // departamentos
    expect(statesOf("MX")).toEqual([]);
  });
  it("keeps Lima's districts exactly as the app already stores them", () => {
    const lima = [...citiesOf("PE", "LMA"), ...citiesOf("PE", "CAL")].map((c) => c.name).sort();
    expect(lima).toEqual(DISTRICTS.map((d) => d.name).sort());
  });
  it("finds a place, and refuses one that doesn't exist", () => {
    expect(findPlace("US", "TX", "Austin")?.tz).toBe("America/Chicago");
    expect(findPlace("BR", "SP", "São Paulo")).not.toBeNull();
    expect(findPlace("CO", "ANT", "Medellín")).not.toBeNull();
    expect(findPlace("US", "TX", "Miraflores")).toBeNull();
    expect(findPlace("SV", "SS", "San Salvador")?.tz).toBe("America/El_Salvador");
    expect(findPlace("SV", "LI", "Santa Tecla")).not.toBeNull();
    expect(findPlace("SV", "SA", "Santa Rosa Guachipilín")).not.toBeNull(); // written out from "STA ROSA GUACHI"
  });
  it("guesses the place from GPS, and says so when it's outside the four countries", () => {
    expect(nearestPlace(-12.121, -77.03)).toEqual({ country: "PE", state: "LMA", area: "Miraflores" });
    expect(nearestPlace(30.2672, -97.7431)?.state).toBe("TX");
    expect(nearestPlace(6.2442, -75.5812)?.country).toBe("CO");
    expect(nearestPlace(-23.5505, -46.6333)?.state).toBe("SP");
    expect(nearestPlace(13.6929, -89.2182)).toEqual({ country: "SV", state: "SS", area: "San Salvador" });
    expect(nearestPlace(13.4833, -88.1833)?.state).toBe("SM"); // San Miguel
    expect(nearestPlace(48.8566, 2.3522)).toBeNull(); // Paris
  });
  it("offers nearby places for 'where do you play', home first", () => {
    const near = nearbyCities("PE", "LMA", "Miraflores", 5);
    expect(near[0]).toBe("Miraflores");
    expect(near).toContain("Barranco");
  });
  it("has all 262 Salvadoran districts, with no leftover abbreviations", () => {
    const all = statesOf("SV").flatMap((s) => citiesOf("SV", s.code).map((c) => c.name));
    expect(all).toHaveLength(262);
    expect(all.filter((n) => /\b(STA|STGO|SN|SAN [A-Z]|NVA|NVO|FCO|ANT|CONCEP|DELIC|PTO)\b|^[A-ZÁÉÍÓÚÑ ]+$/.test(n))).toEqual([]);
  });
  it("measures distances", () => {
    expect(Math.round(distanceKm({ lat: -12.121, lng: -77.03 }, { lat: -12.149, lng: -77.021 }))).toBe(3);
  });
  it("checks a place sent from a form", () => {
    const f = (o: Record<string, string>) => { const d = new FormData(); for (const [k, v] of Object.entries(o)) d.set(k, v); return d; };
    expect(placeFrom(f({ country: "US", state: "FL", area: "Miami" }))).toEqual({ ok: true, country: "US", state: "FL", area: "Miami" });
    expect(placeFrom(f({ country: "XX", state: "FL", area: "Miami" })).ok).toBe(false);
    expect(placeFrom(f({ country: "US", state: "FL", area: "Ciudad Gótica" })).ok).toBe(false);
  });
});
