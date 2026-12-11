"use client";
import { useEffect, useRef } from "react";

/**
 * The living backdrop: a dim LED dot matrix with a few slow glyph streams, a scan line
 * that passes every few seconds, and the odd cell that blinks — in the player's tier colour.
 * Kept faint and faded through the middle of the screen (CSS mask) so it never fights text.
 * Draws at 24 fps, stops while the tab is hidden, and is one still frame for reduced motion.
 */
const GLYPHS = "0123456789VENZE+×/5V511V1".split("");

function accent(el: Element) {
  const v = getComputedStyle(el).getPropertyValue("--rgb").trim();
  const m = v.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  return m ? `${m[1]},${m[2]},${m[3]}` : "212,255,58";
}

export function MatrixField({ dense = false }: { dense?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, cols = 0, rows = 0, raf = 0, last = 0, rgb = accent(canvas);
    const cell = 16;
    let streams: { x: number; y: number; v: number; len: number }[] = [];
    let blinks: { i: number; t: number }[] = [];
    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      const n = Math.max(4, Math.round(cols / (dense ? 3 : 5)));
      streams = Array.from({ length: n }, () => ({ x: Math.floor(Math.random() * cols), y: Math.random() * rows, v: 0.04 + Math.random() * 0.08, len: 6 + Math.floor(Math.random() * 10) }));
      rgb = accent(canvas);
    };
    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      // dim LEDs
      ctx.fillStyle = `rgba(${rgb},.09)`;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) ctx.fillRect(x * cell + cell / 2 - 0.6, y * cell + cell / 2 - 0.6, 1.2, 1.2);
      // scan line: one pass every 7 s
      const sy = ((now / 7000) % 1) * (H + 160) - 80;
      const g = ctx.createLinearGradient(0, sy - 70, 0, sy);
      g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},.10)`);
      ctx.fillStyle = g; ctx.fillRect(0, sy - 70, W, 70);
      ctx.fillStyle = `rgba(${rgb},.35)`; ctx.fillRect(0, sy, W, 1);
      // LEDs under the scan line light up
      const row = Math.floor(sy / cell);
      if (row >= 0 && row < rows) {
        ctx.fillStyle = `rgba(${rgb},.45)`;
        for (let x = 0; x < cols; x++) if ((x * 7 + row * 3) % 5 === 0) { ctx.beginPath(); ctx.arc(x * cell + cell / 2, row * cell + cell / 2, 1.6, 0, 6.3); ctx.fill(); }
      }
      // glyph streams
      ctx.font = "600 11px 'IBM Plex Mono',ui-monospace,monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const s of streams) {
        s.y += s.v;
        if (s.y - s.len > rows) { s.y = -2; s.x = Math.floor(Math.random() * cols); s.v = 0.04 + Math.random() * 0.08; }
        for (let k = 0; k < s.len; k++) {
          const y = Math.floor(s.y) - k;
          if (y < 0 || y >= rows) continue;
          const a = k === 0 ? 0.55 : 0.28 * (1 - k / s.len);
          ctx.fillStyle = k === 0 ? `rgba(235,255,210,${a})` : `rgba(${rgb},${a})`;
          ctx.fillText(GLYPHS[(s.x * 13 + y * 7 + Math.floor(now / 400)) % GLYPHS.length], s.x * cell + cell / 2, y * cell + cell / 2);
        }
      }
      // the odd LED that blinks on and off
      if (Math.random() < 0.08) blinks.push({ i: Math.floor(Math.random() * cols * rows), t: now });
      blinks = blinks.filter((b) => now - b.t < 900);
      for (const b of blinks) {
        const a = Math.sin(((now - b.t) / 900) * Math.PI) * 0.6;
        ctx.fillStyle = `rgba(${rgb},${a})`;
        ctx.beginPath(); ctx.arc((b.i % cols) * cell + cell / 2, Math.floor(b.i / cols) * cell + cell / 2, 1.8, 0, 6.3); ctx.fill();
      }
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 41) return;
      last = now; draw(now);
    };
    size();
    if (still) draw(2000);
    else raf = requestAnimationFrame(loop);
    const onResize = () => { size(); if (still) draw(2000); };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(loop); };
    // the tier colour can change (level up), so re-read it now and then
    const recolor = window.setInterval(() => { rgb = accent(canvas); }, 4000);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelAnimationFrame(raf); clearInterval(recolor); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis); };
  }, [dense]);
  return <canvas ref={ref} className="matrix" aria-hidden />;
}
