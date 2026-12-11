"use client";
import { useState } from "react";
import Link from "./motion/Go";
import { SEG } from "./motion/links";

/** Segmented tabs that are links (Mi equipo / Amigos): the pill glides the moment you tap, not when the next screen arrives. */
export function SegNav({ items, label, className = "" }: { items: { href: string; label: string; on: boolean }[]; label: string; className?: string }) {
  const active = items.findIndex((x) => x.on);
  const [tap, setTap] = useState<{ from: number; to: number } | null>(null);
  const shown = tap && tap.from === active ? tap.to : active;
  return (
    <nav className={`tabs-seg ${className}`} aria-label={label}>
      {items.map((x, k) => (
        <Link key={x.href} href={x.href} transitionTypes={SEG} className={k === shown ? "on" : ""} aria-current={x.on ? "page" : undefined}
          onClick={() => { if (k !== active) setTap({ from: active, to: k }); }}>{x.label}</Link>
      ))}
    </nav>
  );
}
