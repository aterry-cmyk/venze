"use client";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { useT } from "@/components/I18n";

/**
 * The opening sequence, like a video game's title screen. Once per browser session.
 *  1. Warp: the camera rushes down a stadium tunnel of lime light rings, floodlights streaking past.
 *  2. The ball flies out of the dark straight at the screen — impact: white flash, shake, shockwave, sparks.
 *  3. Title: chrome VENZE slams in with an RGB split that settles, light rays turn behind the mark,
 *     a sheen runs across, embers float up, and "Toca para jugar" blinks.
 *  4. Tap (or a few seconds) and the title punches through the screen into the app.
 * An inline script (lib/intro.ts) decides before the first paint. Off for reduced motion.
 */
const WARP_MS = 1150, BALL_MS = 420, AUTO_MS = 5200;

type Spark = { x: number; y: number; vx: number; vy: number; life: number; size: number };
type Ring = { z: number };
type Streak = { a: number; r: number; z: number; pz: number };

export function Intro() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<"warp" | "title" | "out">("warp");
  const cv = useRef<HTMLCanvasElement>(null);
  const t = useT();

  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-intro") !== "1") return;
    const canvas = cv.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0, stopped = false, leaving = false;
    const timers: number[] = [];
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.scale(dpr, dpr);
    const cx = W / 2, cy = H * 0.46, F = Math.min(W, H) * 0.9;
    const ball = new Image(); ball.src = "/brand/ball.png";

    const rings: Ring[] = Array.from({ length: 22 }, (_, i) => ({ z: 1 + i * 1.6 }));
    const streaks: Streak[] = Array.from({ length: 160 }, () => {
      const z = 1 + Math.random() * 34;
      return { a: Math.random() * Math.PI * 2, r: 0.6 + Math.random() * 2.2, z, pz: z };
    });
    let sparks: Spark[] = [];
    const embers: Spark[] = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.3, vy: -0.3 - Math.random() * 0.9, life: Math.random(), size: 0.6 + Math.random() * 2 }));
    let shake = 0, flash = 0, shock = -1;

    const leave = () => {
      if (leaving || stopped) return;
      leaving = true; setPhase("out");
      timers.push(window.setTimeout(() => { stopped = true; cancelAnimationFrame(raf); root.removeAttribute("data-intro"); setDone(true); }, 620));
    };

    const start = performance.now();
    let last = start;
    const proj = (x: number, y: number, z: number) => ({ x: cx + (x * F) / z, y: cy + (y * F) / z });

    const frame = (now: number) => {
      if (stopped) return;
      const el = now - start, dt = Math.min(50, now - last) / 16.7; last = now;
      // the camera speeds up through the tunnel, then the ball arrives
      const speed = el < WARP_MS ? 0.08 + Math.pow(el / WARP_MS, 2.2) * 0.9 : el < WARP_MS + BALL_MS ? 0.25 : 0.015;
      const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
      shake *= Math.pow(0.86, dt);
      if (shake < 0.3) shake = 0;
      ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
      // motion blur: don't clear fully
      ctx.fillStyle = el < WARP_MS ? "rgba(5,6,5,.35)" : "rgba(5,6,5,.55)";
      ctx.fillRect(-20, -20, W + 40, H + 40);

      // centre glow at the end of the tunnel
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
      const gk = el < WARP_MS ? 0.25 + (el / WARP_MS) * 0.5 : 0.35;
      glow.addColorStop(0, `rgba(212,255,58,${gk * 0.55})`); glow.addColorStop(0.15, `rgba(212,255,58,${gk * 0.15})`); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

      // tunnel rings (stadium tunnel arches with floodlights on them)
      const tunnel = el < WARP_MS + BALL_MS ? 1 : Math.max(0, 1 - (el - WARP_MS - BALL_MS) / 500);
      if (tunnel > 0) for (const r of rings) {
        r.z -= speed * dt;
        if (r.z < 0.35) r.z += 22 * 1.6;
        const a = Math.min(1, (1 - r.z / 36) * 1.3) * tunnel;
        const w = 1.25, h = 0.9;
        const p1 = proj(-w, -h, r.z), p2 = proj(w, h, r.z);
        ctx.strokeStyle = `rgba(212,255,58,${a * 0.55})`;
        ctx.lineWidth = Math.max(0.5, 6 / r.z);
        ctx.shadowColor = "rgba(212,255,58,.9)"; ctx.shadowBlur = 14 / r.z + 2;
        const rad = Math.min(40, 120 / r.z);
        ctx.beginPath(); ctx.roundRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y, rad); ctx.stroke();
        // floodlights in the corners
        ctx.fillStyle = `rgba(245,255,220,${a})`;
        for (const [lx, ly] of [[-w, -h], [w, -h], [-w * 0.35, -h], [w * 0.35, -h]]) {
          const p = proj(lx, ly, r.z);
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.8, 7 / r.z), 0, 6.3); ctx.fill();
        }
        ctx.shadowBlur = 0;
      }

      // warp streaks: long lines when the camera is fast
      if (tunnel > 0) {
        ctx.lineCap = "round";
        for (const s of streaks) {
          s.pz = s.z; s.z -= speed * dt * 1.6;
          if (s.z < 0.3) { s.z = 30 + Math.random() * 6; s.pz = s.z; s.a = Math.random() * Math.PI * 2; s.r = 0.6 + Math.random() * 2.2; }
          const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r * 0.8;
          const a = proj(x, y, s.pz + speed * 6), b = proj(x, y, s.z);
          const al = Math.min(1, (1 - s.z / 36)) * tunnel;
          ctx.strokeStyle = `rgba(${s.r > 1.8 ? "255,255,255" : "212,255,58"},${al * 0.8})`;
          ctx.lineWidth = Math.max(0.6, 3 / s.z);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }

      // the ball flies at the screen, spinning
      const bt = (el - WARP_MS) / BALL_MS;
      if (bt > 0 && bt < 1 && ball.complete) {
        const s = Math.pow(bt, 3.2) * Math.max(W, H) * 2.4 + 20;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(bt * 5);
        ctx.shadowColor = "rgba(212,255,58,.8)"; ctx.shadowBlur = 40;
        ctx.drawImage(ball, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
      if (bt >= 1 && shock < 0) {
        // impact
        shock = now; flash = 1; shake = 26;
        try { navigator.vibrate?.([30, 40, 60]); } catch { /* not allowed before a tap on some phones */ }
        timers.push(window.setTimeout(() => setPhase("title"), 40));
        for (let i = 0; i < 140; i++) {
          const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 14;
          sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, size: 1 + Math.random() * 2.5 });
        }
      }

      // light rays turning behind the title
      if (shock > 0) {
        const k = Math.min(1, (now - shock) / 600);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate((now - shock) / 4000);
        for (let i = 0; i < 14; i++) {
          ctx.rotate((Math.PI * 2) / 14);
          const g = ctx.createLinearGradient(0, 0, 0, -Math.max(W, H));
          g.addColorStop(0, `rgba(212,255,58,${0.16 * k})`); g.addColorStop(1, "rgba(212,255,58,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -Math.max(W, H)); ctx.lineTo(40, -Math.max(W, H)); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        // shockwave rings
        for (const d of [0, 140]) {
          const st = (now - shock - d) / 700;
          if (st > 0 && st < 1) {
            ctx.strokeStyle = `rgba(230,255,160,${1 - st})`; ctx.lineWidth = 14 * (1 - st) + 1;
            ctx.beginPath(); ctx.ellipse(cx, cy, st * W * 1.1, st * W * 0.95, 0, 0, 6.3); ctx.stroke();
          }
        }
      }

      // sparks with gravity
      sparks = sparks.filter((p) => p.life > 0);
      for (const p of sparks) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.35 * dt; p.vx *= 0.985; p.life -= 0.018 * dt;
        ctx.strokeStyle = `rgba(${p.life > 0.6 ? "255,255,230" : "212,255,58"},${p.life})`; ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); ctx.stroke();
      }
      // embers drifting up once the title is up
      if (shock > 0) for (const e of embers) {
        e.x += e.vx * dt; e.y += e.vy * dt; e.life += 0.01 * dt;
        if (e.y < -10) { e.y = H + 10; e.x = Math.random() * W; }
        ctx.fillStyle = `rgba(212,255,58,${0.35 + Math.sin(e.life * 6) * 0.25})`;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, 6.3); ctx.fill();
      }
      // white flash
      if (flash > 0) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = `rgba(245,255,225,${flash})`; ctx.fillRect(0, 0, W, H);
        flash -= 0.07 * dt;
      }
      if (canvas.parentElement) canvas.parentElement.style.setProperty("--shake", `${sx}px, ${sy}px`);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    timers.push(window.setTimeout(leave, AUTO_MS));
    // taps during the warp jump to the title; a tap on the title starts the game
    const tap = () => {
      if (performance.now() - start < WARP_MS + BALL_MS) return;
      leave();
    };
    window.addEventListener("pointerdown", tap);
    window.addEventListener("keydown", tap);
    // cleanup stops this run only; the attribute stays, so a re-run (React dev double effects) plays it again
    return () => {
      stopped = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", tap); window.removeEventListener("keydown", tap);
    };
  }, []);

  if (done) return null;
  return (
    <div className={`intro ph-${phase}`} aria-hidden>
      <canvas ref={cv} />
      <div className="ix-title">
        <Logo size={120} className="ix-mark" />
        <div className="ix-word" data-text="VENZE"><span>VENZE</span></div>
        <div className="ix-tag">{t("Juega. Graba. Compite.")}</div>
      </div>
      <div className="ix-start"><span>{t("Toca para jugar")}</span></div>
      <div className="ix-bars" />
    </div>
  );
}

const GLYPHS = "0123456789VENZE+×/<>#%".split("");
/** Text that decodes from random glyphs into the real words, left to right. */
export function Decode({ text, on = true, ms = 650, className = "dec" }: { text: string; on?: boolean; ms?: number; className?: string }) {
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
