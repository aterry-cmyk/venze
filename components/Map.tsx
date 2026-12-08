"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MLMap, Marker } from "maplibre-gl";
import { browserDb } from "@/lib/supabase/browser";
import { km } from "@/lib/format";
import Link from "@/components/motion/Go";

type Court = { id: string; name: string; lat: number; lng: number; distance_m: number; upcoming: number; lit: boolean; surface: string };
const STYLE = "https://tiles.openfreemap.org/styles/dark";

/** Courts near the player on a dark map. Location is used in the browser only. */
export function NearbyMap() {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [state, setState] = useState<"locating" | "ready" | "denied">("locating");

  useEffect(() => {
    let markers: Marker[] = [];
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (cancelled || !box.current) return;
      map.current = new ml.Map({ container: box.current, style: STYLE, center: [-74.006, 40.7128], zoom: 2, attributionControl: { compact: true } });
      navigator.geolocation?.getCurrentPosition(async (p) => {
        const { latitude: lat, longitude: lng } = p.coords;
        map.current?.flyTo({ center: [lng, lat], zoom: 13 });
        new ml.Marker({ color: "#ffffff", scale: 0.6 }).setLngLat([lng, lat]).addTo(map.current!);
        const { data } = await browserDb().rpc("nearby_courts", { p_lat: lat, p_lng: lng, p_km: 25 });
        const list = (data ?? []) as Court[];
        setCourts(list); setState("ready");
        markers = list.map((c) => {
          const el = document.createElement("a");
          el.href = `/courts/${c.id}`;
          el.style.cssText = "width:30px;height:30px;border-radius:15px;background:var(--grad);box-shadow:0 0 0 3px rgba(0,0,0,.6),0 0 18px rgba(var(--rgb),.8);display:flex;align-items:center;justify-content:center;font:800 12px Inter;color:var(--on)";
          el.textContent = c.upcoming ? String(c.upcoming) : "";
          return new ml.Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map.current!);
        });
      }, () => setState("denied"), { timeout: 10000 });
    })();
    return () => { cancelled = true; markers.forEach((m) => m.remove()); map.current?.remove(); };
  }, []);

  return (
    <>
      <div className="map card tier" ref={box} />
      {state === "denied" && <p className="t13 mut mt12">Allow location to see courts near you. It stays on your phone.</p>}
      <div className="sec">Courts near you</div>
      {state === "ready" && courts.length === 0 && <p className="empty card">No courts within 25 km yet. Add the one you play at.</p>}
      <div className="card list">
        {courts.map((c) => (
          <Link key={c.id} href={`/courts/${c.id}`} className="li">
            <span className="crest alt" style={{ width: 40, height: 40, fontSize: 12 }}>{c.surface.slice(0, 3).toUpperCase()}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="b t15 ell">{c.name}</div>
              <div className="t12 mut">{km(c.distance_m)}{c.lit ? " · Lit" : ""}</div>
            </div>
            {c.upcoming > 0 && <span className="pill acc">{c.upcoming} game{c.upcoming > 1 ? "s" : ""}</span>}
          </Link>
        ))}
      </div>
    </>
  );
}

/** Drop a pin for a new court (starts at the phone's position). */
export function PinMap() {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    let m: MLMap | undefined;
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (cancelled || !box.current) return;
      const mm = new ml.Map({ container: box.current, style: STYLE, center: [-74.006, 40.7128], zoom: 2 });
      m = mm;
      const marker = new ml.Marker({ draggable: true, color: "#FF5C16" });
      const place = (lng: number, lat: number) => { marker.setLngLat([lng, lat]).addTo(mm); setPos({ lat, lng }); };
      marker.on("dragend", () => { const p = marker.getLngLat(); setPos({ lat: p.lat, lng: p.lng }); });
      mm.on("click", (e) => place(e.lngLat.lng, e.lngLat.lat));
      navigator.geolocation?.getCurrentPosition((p) => { mm.jumpTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 16 }); place(p.coords.longitude, p.coords.latitude); });
    })();
    return () => { cancelled = true; m?.remove(); };
  }, []);
  return (
    <>
      <div className="map card tier" ref={box} style={{ height: 300 }} />
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <p className="t12 mut">{pos ? "Drag the pin onto the pitch." : "Tap the map where the court is."}</p>
    </>
  );
}
