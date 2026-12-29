"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import Link from "@/components/motion/Go";
import { Icon } from "./Icon";
import { useLang, useT } from "./I18n";

const STYLE = "https://tiles.openfreemap.org/styles/dark";
const WORKER = "/vendor/maplibre-gl-worker.mjs";

export type ExplorerCourt = {
  id: string; name: string; lat: number; lng: number; kind: string; surface: string | null;
  district: string | null; price: string | null; games: number; km: number | null; verified: boolean;
};

const SURFACE: Record<string, string> = { turf: "Sintética", grass: "Grass", concrete: "Losa", futsal: "Futsal", sand: "Arena", indoor: "Techada" };

function localize(map: MLMap, lang: string) {
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol" || !map.getLayoutProperty(layer.id, "text-field")) continue;
    map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", `name:${lang}`], ["get", "name"]]);
  }
}

/** Courts on a map that groups pins by zone, with swipe cards underneath: swiping a card flies the map there,
 *  tapping a pin brings up its card, tapping a group zooms in. Paid canchas are filled, free courts outlined. */
export function CourtsExplorer({ courts, center }: { courts: ExplorerCourt[]; center: { lat: number; lng: number } }) {
  const lang = useLang();
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [sel, setSel] = useState<string | null>(courts[0]?.id ?? null);
  const fromMap = useRef(false);

  // the map, its grouped source and layers
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl(WORKER);
      if (cancelled || !box.current) return;
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--a").trim() || "#B6FF3B";
      const m = new ml.Map({ container: box.current, style: STYLE, center: [center.lng, center.lat], zoom: 13.2, attributionControl: { compact: true } });
      map.current = m;
      m.once("load", () => {
        box.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
        localize(m, lang);
        m.addSource("courts", {
          type: "geojson", cluster: true, clusterRadius: 46, clusterMaxZoom: 14,
          data: { type: "FeatureCollection", features: courts.map((c) => ({ type: "Feature", properties: { id: c.id, paid: c.kind === "paid" ? 1 : 0, games: c.games }, geometry: { type: "Point", coordinates: [c.lng, c.lat] } })) },
        });
        m.addLayer({ id: "groups", type: "circle", source: "courts", filter: ["has", "point_count"],
          paint: { "circle-color": "rgba(10,12,14,.85)", "circle-stroke-color": accent, "circle-stroke-width": 2, "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26, 200, 32] } });
        m.addLayer({ id: "group-count", type: "symbol", source: "courts", filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": ["Noto Sans Bold"] }, paint: { "text-color": "#fff" } });
        m.addLayer({ id: "court", type: "circle", source: "courts", filter: ["!", ["has", "point_count"]],
          paint: { "circle-radius": 8, "circle-color": ["case", ["==", ["get", "paid"], 1], accent, "rgba(10,12,14,.9)"], "circle-stroke-color": ["case", ["==", ["get", "paid"], 1], "rgba(3,20,15,.8)", "#fff"], "circle-stroke-width": 2.5 } });
        m.addLayer({ id: "court-sel", type: "circle", source: "courts", filter: ["==", ["get", "id"], ""],
          paint: { "circle-radius": 17, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": accent, "circle-stroke-width": 3.5, "circle-stroke-opacity": 0.95 } });
        m.addLayer({ id: "court-sel-dot", type: "circle", source: "courts", filter: ["==", ["get", "id"], ""],
          paint: { "circle-radius": 10, "circle-color": accent, "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
        m.on("click", "groups", async (e) => {
          const f = e.features?.[0]; if (!f) return;
          const z = await (m.getSource("courts") as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id as number);
          m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z + 0.3, duration: 450 });
        });
        m.on("click", "court", (e) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (!id) return;
          fromMap.current = true;
          setSel(id);
          rail.current?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        });
        for (const l of ["groups", "court"]) {
          m.on("mouseenter", l, () => { m.getCanvas().style.cursor = "pointer"; });
          m.on("mouseleave", l, () => { m.getCanvas().style.cursor = ""; });
        }
        m.setFilter("court-sel", ["==", ["get", "id"], courts[0]?.id ?? ""]);
        m.setFilter("court-sel-dot", ["==", ["get", "id"], courts[0]?.id ?? ""]);
      });
    })();
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, [courts, center, lang]);

  // the card in the middle of the rail is the selected court
  useEffect(() => {
    const cards = rail.current?.querySelectorAll<HTMLElement>("[data-id]") ?? [];
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting && e.intersectionRatio > 0.75) setSel((e.target as HTMLElement).dataset.id ?? null);
    }, { root: rail.current, threshold: [0.75] });
    cards.forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [courts]);

  // follow the selection on the map
  useEffect(() => {
    const m = map.current, c = courts.find((x) => x.id === sel);
    if (!m || !c || !m.getLayer("court-sel")) return;
    m.setFilter("court-sel", ["==", ["get", "id"], c.id]);
    m.setFilter("court-sel-dot", ["==", ["get", "id"], c.id]);
    if (fromMap.current) { fromMap.current = false; return; }
    m.easeTo({ center: [c.lng, c.lat], zoom: Math.max(m.getZoom(), 15.4), duration: 550 });
  }, [sel, courts]);

  return (
    <div className="cx">
      <div className="cx-map" ref={box} />
      {courts.length > 0 && (
        <div className="cx-rail" ref={rail}>
          {courts.slice(0, 40).map((c) => (
            <article key={c.id} data-id={c.id} className={`cx-card${c.id === sel ? " on" : ""}`}>
              <div className="cx-top">
                <span className={`kind ${c.kind}`}>{c.kind === "paid" ? (c.price ? `${c.price}/h` : t("Pagada")) : t("Gratis")}</span>
                {c.surface && <span className="cx-surf">{t(SURFACE[c.surface] ?? c.surface)}</span>}
                {c.km !== null && <span className="cx-km">{c.km < 1 ? `${Math.round(c.km * 1000)} m` : `${c.km.toFixed(1)} km`}</span>}
              </div>
              <div className="b t16 ell cx-name">{c.name}{c.verified && <Icon name="check" size={14} />}</div>
              <div className="t13 mut ell">{c.district ?? t("Sin zona")}{c.games ? ` · ${t(c.games === 1 ? "{n} partido abierto" : "{n} partidos abiertos", { n: c.games })}` : ""}</div>
              <div className="cx-actions">
                <Link href={`/courts/${c.id}`} className="btn sec">{t("Ver cancha")}</Link>
                <Link href={`/games/new?court=${c.id}`} className="btn pri">{t("Organizar aquí")}</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
