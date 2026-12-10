"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MLMap, Marker } from "maplibre-gl";
import { REGION } from "@/lib/region";
import { useLang } from "./I18n";
import { useT } from "@/components/I18n";

const STYLE = "https://tiles.openfreemap.org/styles/dark";
const WORKER = "/vendor/maplibre-gl-worker.mjs"; // copied by scripts/copy-map-worker.mjs

/** Street and place names in the player's language where the map has them, else the local name. */
function localize(map: MLMap, lang: string) {
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol" || !map.getLayoutProperty(layer.id, "text-field")) continue;
    map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", `name:${lang}`], ["get", "name"]]);
  }
}

async function maplibre() {
  const ml = await import("maplibre-gl");
  ml.setWorkerUrl(WORKER);
  return ml;
}
export type MapCourt = { id: string; name: string; lat: number; lng: number; kind: string; upcoming?: number };

/** Courts on a dark map: filled pins are paid canchas, outlined pins are free courts. */
export function CourtsMap({ courts, center, zoom = 13 }: { courts: MapCourt[]; center?: { lat: number; lng: number }; zoom?: number }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let markers: Marker[] = [];
    let m: MLMap | undefined;
    let cancelled = false;
    (async () => {
      const ml = await maplibre();
      if (cancelled || !box.current) return;
      const c = center ?? REGION.center;
      m = new ml.Map({ container: box.current, style: STYLE, center: [c.lng, c.lat], zoom: center ? zoom : 10.5, attributionControl: { compact: true } });
      // keep the (required) map credits collapsed to the small "i" button on phones
      m.once("load", () => { box.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"); localize(m!, lang); });
      markers = courts.map((ct) => {
        const el = document.createElement("a");
        el.href = `/courts/${ct.id}`;
        el.setAttribute("aria-label", ct.name);
        el.className = `pin ${ct.kind === "paid" ? "paid" : "free"}`;
        el.textContent = ct.upcoming ? String(ct.upcoming) : "";
        return new ml.Marker({ element: el }).setLngLat([ct.lng, ct.lat]).addTo(m!);
      });
      if (courts.length > 1) {
        const b = new ml.LngLatBounds();
        courts.forEach((ct) => b.extend([ct.lng, ct.lat]));
        m.fitBounds(b, { padding: 50, maxZoom: 15, duration: 0 });
      }
    })();
    return () => { cancelled = true; markers.forEach((x) => x.remove()); m?.remove(); };
  }, [courts, center, zoom, lang]);
  return <div className="map card tier" ref={box} />;
}

/** Drop a pin for a new court (starts at the phone's position, or the district). */
export function PinMap({ center }: { center?: { lat: number; lng: number } }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  const t = useT();
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    let m: MLMap | undefined;
    let cancelled = false;
    (async () => {
      const ml = await maplibre();
      if (cancelled || !box.current) return;
      const c = center ?? REGION.center;
      const mm = new ml.Map({ container: box.current, style: STYLE, center: [c.lng, c.lat], zoom: center ? 14 : 11, attributionControl: { compact: true } });
      mm.once("load", () => { box.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"); localize(mm, lang); });
      m = mm;
      const marker = new ml.Marker({ draggable: true, color: "#B3171C" });
      const place = (lng: number, lat: number) => { marker.setLngLat([lng, lat]).addTo(mm); setPos({ lat, lng }); };
      marker.on("dragend", () => { const p = marker.getLngLat(); setPos({ lat: p.lat, lng: p.lng }); });
      mm.on("click", (e) => place(e.lngLat.lng, e.lngLat.lat));
      navigator.geolocation?.getCurrentPosition((p) => { mm.jumpTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 16 }); place(p.coords.longitude, p.coords.latitude); });
    })();
    return () => { cancelled = true; m?.remove(); };
  }, [center, lang]);
  return (
    <>
      <div className="map card tier" ref={box} style={{ height: 300 }} />
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <p className="t12 mut">{pos ? t("Arrastra el pin hasta la cancha.") : t("Toca el mapa donde está la cancha.")}</p>
    </>
  );
}
