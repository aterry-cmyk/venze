/** Court finder: Google Places text search by district. Results are leads; a person confirms each court before it's marked confirmed. */
export type Place = { placeId: string; name: string; address: string; lat: number; lng: number; phone: string | null; types: string[]; open: boolean };
export type Lead = Place & { kind: "paid" | "free"; why: string };

const QUERIES = ["cancha sintética", "losa deportiva", "complejo deportivo fútbol"];

/** Paid canchas are businesses; free courts are municipal losas and park courts. */
export function classify(p: Pick<Place, "name" | "types" | "phone">): { kind: "paid" | "free"; why: string } {
  const n = p.name.toLowerCase();
  if (/\b(losa|loza|parque|municipal|plaza|polideportivo municipal|vecinal)\b/.test(n) && !/\b(sint[eé]tic|alquiler|sport|complejo)\w*/.test(n))
    return { kind: "free", why: "nombre de losa o parque" };
  if (/sint[eé]tic|gras|grass|complejo|sport|f[uú]tbol 7|futbol|alquiler|cancha/.test(n) || p.phone || p.types.includes("establishment"))
    return { kind: "paid", why: p.phone ? "negocio con teléfono" : "nombre de complejo o cancha sintética" };
  return { kind: "free", why: "sin señales de negocio" };
}

/** Searches each query in the district and merges the results by place id. Needs GOOGLE_MAPS_API_KEY. */
export async function findCourts(district: string, key: string): Promise<Lead[]> {
  const out = new Map<string, Lead>();
  for (const q of QUERIES) {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.types,places.businessStatus",
      },
      body: JSON.stringify({ textQuery: `${q} en ${district}, Lima, Perú`, languageCode: "es", regionCode: "PE", pageSize: 20 }),
    });
    if (!res.ok) throw new Error(`Google Places ${res.status}`);
    const data = (await res.json()) as { places?: { id: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude: number; longitude: number }; nationalPhoneNumber?: string; types?: string[]; businessStatus?: string }[] };
    for (const p of data.places ?? []) {
      if (!p.location || out.has(p.id) || p.businessStatus === "CLOSED_PERMANENTLY") continue;
      const place: Place = { placeId: p.id, name: (p.displayName?.text ?? "").slice(0, 50), address: (p.formattedAddress ?? "").slice(0, 120),
        lat: p.location.latitude, lng: p.location.longitude, phone: p.nationalPhoneNumber ?? null, types: p.types ?? [], open: p.businessStatus !== "CLOSED_TEMPORARILY" };
      if (place.name.length < 3) continue;
      out.set(p.id, { ...place, ...classify(place) });
    }
  }
  return [...out.values()];
}
