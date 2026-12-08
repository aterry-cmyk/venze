"use client";
import { useEffect, useRef, useState } from "react";

/** A number that counts up to its value when it first appears (instant with reduced motion). */
export function CountUp({ to, from = 0, ms = 900, prefix = "", className }: { to: number; from?: number; ms?: number; prefix?: string; className?: string }) {
  const [n, setN] = useState(from);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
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
  return <span className={className}>{prefix}{n.toLocaleString()}</span>;
}
