"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

/** "2.3 km" from the player to a court, only if they already allowed location (never asks);
 *  otherwise the fallback (the district). */
export function Distance({ lat, lng, fallback, pin = false, after }: { lat?: number | null; lng?: number | null; fallback?: string | null;
  /** with a pin icon in front and a separator after; nothing at all when there's nothing to show */ pin?: boolean; after?: React.ReactNode }) {
  const [km, setKm] = useState<number | null>(null);
  useEffect(() => {
    if (lat == null || lng == null || !navigator.permissions || !navigator.geolocation) return;
    let off = false;
    navigator.permissions.query({ name: "geolocation" }).then((p) => {
      if (p.state !== "granted" || off) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        if (off) return;
        const R = 6371, rad = Math.PI / 180;
        const dLat = (lat - pos.coords.latitude) * rad, dLng = (lng - pos.coords.longitude) * rad;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(pos.coords.latitude * rad) * Math.cos(lat * rad) * Math.sin(dLng / 2) ** 2;
        setKm(2 * R * Math.asin(Math.sqrt(a)));
      }, () => {}, { maximumAge: 10 * 60000, timeout: 8000 });
    }).catch(() => {});
    return () => { off = true; };
  }, [lat, lng]);
  const text = km != null ? `${km < 10 ? km.toFixed(1) : Math.round(km)} km` : fallback;
  if (!text) return null;
  return pin ? <><Icon name="pin" size={14} /> {text}{after}</> : <>{text}</>;
}
