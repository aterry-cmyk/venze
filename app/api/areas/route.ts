import type { NextRequest } from "next/server";
import { citiesOf, nearestPlace, nearbyCities, statesOf } from "@/lib/areas";

const CACHE = { "cache-control": "public, max-age=86400, s-maxage=604800" };

/** Area lists for the pickers, and the nearest city to a GPS position (never stored).
 *  ?c=US → states · ?c=US&s=TX → cities · ?c=US&s=TX&near=Austin → cities nearby · ?lat=..&lng=.. → nearest place */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const lat = Number(q.get("lat")), lng = Number(q.get("lng"));
  if (q.has("lat") && Number.isFinite(lat) && Number.isFinite(lng)) {
    return Response.json({ place: nearestPlace(lat, lng) }, { headers: { "cache-control": "no-store" } });
  }
  const c = q.get("c") ?? "", s = q.get("s");
  if (s && q.get("near")) return Response.json({ cities: nearbyCities(c, s, q.get("near")!) }, { headers: CACHE });
  if (s) return Response.json({ cities: citiesOf(c, s).map((x) => x.name) }, { headers: CACHE });
  return Response.json({ states: statesOf(c).map(({ code, name }) => ({ code, name })) }, { headers: CACHE });
}
