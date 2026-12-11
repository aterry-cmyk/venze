"use client";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { useT } from "@/components/I18n";

/**
 * The opening sequence, once per browser session, on whatever page the app opens on.
 * A stadium LED board: glyphs rain down the dot matrix, then the cells that spell VENZE
 * light up one by one, the mark slams in, the tagline decodes, and a lime bar wipes it away.
 * An inline script (lib/intro.ts) decides before the first paint, so returning visitors
 * never see a black frame. Tap to skip. Off for reduced motion.
 */

const GLYPHS = "0123456789VENZE+×/<>#%5V511V1GOLMVP".split("");
const LIME = [212, 255, 58];
const TOTAL = 3000;

function wordCells(cols: number, rows: number, font: string) {
  // draw VENZE into a tiny canvas the size of the board, fitted to 86% of its width, and read which cells are lit
  const c = document.createElement("canvas");
  c.width = cols; c.height = rows;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return { on: [] as number[], size: 0 };
  g.font = `italic 900 100px ${font}`;
  const w = g.measureText("VENZE").width || 300;
  const size = Math.floor(Math.min((cols * 0.86 * 100) / w, rows / 3.4));
  g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `italic 900 ${size}px ${font}`;
  g.fillText("VENZE", cols / 2, rows * 0.44);
  const data = g.getImageData(0, 0, cols, rows).data;
  const on: number[] = [];
  for (let i = 0; i < cols * rows; i++) if (data[i * 4 + 3] > 110) on.push(i);
  return { on, size };
}

export function Intro() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-intro") !== "1") return;
    const canvas = cv.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0, stopped = false;
    const timers: number[] = [];
    const finish = () => {
      if (stopped) return;
      stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      root.removeAttribute("data-intro"); setDone(true);
    };
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.scale(dpr, dpr);
    const cell = W < 520 ? 7 : 10;
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const heads = Array.from({ length: cols }, () => ({ y: -Math.random() * rows, v: 0.6 + Math.random() * 1.4 }));
    const glyph = new Uint8Array(cols * rows).map(() => Math.floor(Math.random() * GLYPHS.length));
    const heat = new Float32Array(cols * rows);
    let word: number[] = [], lit = new Float32Array(0), delay = new Float32Array(0);
    const setup = (font: string) => {
      const w = wordCells(cols, rows, font);
      word = w.on;
      // where the word sits, so the mark goes above it and the tagline below
      const wordH = w.size * cell * 0.72;
      box.current?.style.setProperty("--wt", `${H * 0.44 - wordH / 2}px`);
      box.current?.style.setProperty("--wb", `${H * 0.44 + wordH / 2}px`);
      lit = new Float32Array(word.length);
      delay = new Float32Array(word.map((i) => 650 + ((i % cols) / cols) * 500 + Math.random() * 260));
    };
    setup("'DisplayI','Arial Black',sans-serif");
    document.fonts?.load("italic 900 80px DisplayI").then(() => { if (!stopped) setup("'DisplayI','Arial Black',sans-serif"); }).catch(() => {});

    const start = performance.now();
    let last = start;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const frame = (now: number) => {
      const el = now - start, dt = Math.min(48, now - last) / 16.7; last = now;
      ctx.fillStyle = "#050605"; ctx.fillRect(0, 0, W, H);
      // rain: fades out as the word forms
      const rain = el < 1500 ? 1 : Math.max(0, 1 - (el - 1500) / 700);
      ctx.font = `600 ${cell - 1}px 'IBM Plex Mono',ui-monospace,monospace`;
      for (let x = 0; x < cols; x++) {
        const h = heads[x]; h.y += h.v * dt * 0.9;
        if (h.y > rows + 12) { h.y = -Math.random() * 8; h.v = 0.6 + Math.random() * 1.4; }
        const hy = Math.floor(h.y);
        if (hy >= 0 && hy < rows) { heat[hy * cols + x] = 1; if (Math.random() < 0.3) glyph[hy * cols + x] = Math.floor(Math.random() * GLYPHS.length); }
      }
      for (let i = 0; i < heat.length; i++) {
        const v = heat[i];
        const x = (i % cols) * cell + cell / 2, y = Math.floor(i / cols) * cell + cell / 2;
        // the dark LED: every cell is a dim dot
        ctx.fillStyle = "rgba(212,255,58,.07)";
        ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
        if (v > 0.02 && rain > 0) {
          const a = v * rain;
          ctx.fillStyle = v > 0.96 ? `rgba(240,255,200,${a})` : `rgba(${LIME[0]},${LIME[1]},${LIME[2]},${a * 0.75})`;
          ctx.fillText(GLYPHS[glyph[i]], x, y);
          heat[i] = v * (1 - 0.06 * dt);
        }
      }
      // the word: cells light up left to right, as LEDs (round dots with a glow)
      ctx.shadowColor = "rgba(212,255,58,.9)";
      for (let k = 0; k < word.length; k++) {
        if (el < delay[k]) continue;
        lit[k] = Math.min(1, lit[k] + 0.12 * dt);
        const i = word[k], x = (i % cols) * cell + cell / 2, y = Math.floor(i / cols) * cell + cell / 2;
        const flick = el < delay[k] + 120 ? (Math.random() > 0.5 ? 1 : 0.3) : 1;
        // a light sweep runs across the board once the word is up
        const sweep = el > 1700 ? Math.max(0, 1 - Math.abs(x / W - (el - 1700) / 900) * 6) : 0;
        ctx.shadowBlur = 6 + sweep * 10;
        ctx.fillStyle = `rgba(${212 + sweep * 40},255,${58 + sweep * 170},${lit[k] * flick})`;
        ctx.beginPath(); ctx.arc(x, y, cell * 0.36, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowBlur = 0;
      // scan line
      const sy = ((el / 1100) % 1) * H;
      const grad = ctx.createLinearGradient(0, sy - 40, 0, sy + 2);
      grad.addColorStop(0, "rgba(212,255,58,0)"); grad.addColorStop(1, "rgba(212,255,58,.16)");
      ctx.fillStyle = grad; ctx.fillRect(0, sy - 40, W, 42);
      if (!stopped) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    timers.push(window.setTimeout(() => setPhase(1), 1350));
    timers.push(window.setTimeout(() => setPhase(2), TOTAL - 520));
    timers.push(window.setTimeout(finish, TOTAL));
    const skip = () => finish();
    window.addEventListener("pointerdown", skip, { once: true });
    window.addEventListener("keydown", skip, { once: true });
    // cleanup only stops this run; the attribute stays so a re-run (React dev double effects) plays it again
    return () => { stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); window.removeEventListener("pointerdown", skip); window.removeEventListener("keydown", skip); };
  }, []);

  if (done) return null;
  return (
    <div ref={box} className={`intro p${phase}`} aria-hidden>
      <canvas ref={cv} />
      <div className="intro-front">
        <Logo size={74} className="intro-mark" />
        <Decode text={t("Juega. Graba. Compite.")} on={phase >= 1} />
      </div>
      <div className="intro-meta"><span>VENZE // FÚTBOL</span><span className="intro-pct" /></div>
      <div className="intro-wipe" />
    </div>
  );
}

/** Text that decodes from random glyphs into the real words, left to right. */
export function Decode({ text, on = true, ms = 650, className = "intro-tag" }: { text: string; on?: boolean; ms?: number; className?: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!on) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const fixed = Math.floor(p * text.length);
      setShown(text.split("").map((ch, i) => i < fixed || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(""));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, text, ms]);
  return <span className={className}>{shown || " "}</span>;
}
