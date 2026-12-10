"use client";
import { useEffect, useState } from "react";
import { useLang } from "../I18n";
import { LOCALE } from "@/lib/i18n";

/** A number that counts up to its value when it first appears (instant with reduced motion). */
export function CountUp({ to, from = 0, ms = 900, prefix = "", className }: { to: number; from?: number; ms?: number; prefix?: string; className?: string }) {
  const [n, setN] = useState(from);
  const lang = useLang();
  // (no "already ran" guard: in development React runs effects twice, and a guard left the number at 0)
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = reduced ? 1 : Math.min(1, (t - t0) / ms);
      setN(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, from, ms]);
  return <span className={className}>{prefix}{n.toLocaleString(LOCALE[lang])}</span>;
}
