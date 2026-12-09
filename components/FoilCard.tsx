"use client";
import { useRef } from "react";

/**
 * The collectible player card: tier-coloured foil frame, holographic sheen that follows
 * the finger, the player's photo (or halftone initials), level and a mono stat line.
 */
export function FoilCard({ name, handle, level, tierName, tierFile, photo, position, crew, wins, games, points, platinum }: {
  name: string; handle: string; level: number; tierName: string; tierFile: string; photo?: string | null;
  position?: string | null; crew?: string | null; wins: number; games: number; points: number; platinum: boolean;
}) {
  const card = useRef<HTMLDivElement>(null);
  function move(e: React.PointerEvent) {
    const el = card.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
    el.style.setProperty("--rx", `${(0.5 - y) * 16}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  }
  function leave() {
    const el = card.current; if (!el) return;
    for (const k of ["--rx", "--ry"]) el.style.setProperty(k, "0deg");
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <div className="pcard" ref={card} onPointerMove={move} onPointerLeave={leave} role="img" aria-label={`${name}, ${tierName} tier, level ${level}`}>
      <div className="foil" />
      <div className="inner">
        {photo ? <img className="photo" src={photo} alt="" /> : <span className="initials" aria-hidden>{initials || "?"}</span>}
        <div className="top">
          <div className="lvlnum">{platinum ? "∞" : level}<small>{platinum ? "PLATINUM" : "NIVEL"}</small></div>
          <img className="tierimg" src={`/brand/tier-${tierFile}.png`} alt="" />
        </div>
        <div className="bottom">
          <div className="name">{name}</div>
          <div className="meta">@{handle}{position ? ` · ${({ GK: "ARQ", DF: "DEF", MF: "MED", FW: "DEL" } as Record<string, string>)[position] ?? position}` : ""}{crew ? ` · ${crew}` : ""}</div>
          <div className="statline">
            <span><b>{games}</b>PJ</span><span><b>{wins}</b>G</span><span><b>{points.toLocaleString("es-PE")}</b>PTS</span><span className="sp" /><span>{tierName.toUpperCase()}</span>
          </div>
        </div>
      </div>
      <div className="holo" />
    </div>
  );
}
