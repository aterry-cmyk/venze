// Builds every logo file from the traced vector in components/Logo.tsx: SVG logos, app icons, favicon,
// the share image and the brand board. Run: node scripts/brand-assets.mjs  (writes public/logo/)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { chromium } = createRequire(root + "/")("playwright");
const OUT = path.join(root, "public/logo");
mkdirSync(OUT, { recursive: true });

const src = readFileSync(path.join(root, "components/Logo.tsx"), "utf8");
const grab = (name) => {
  const m = src.match(new RegExp(`export const ${name} = \\{ w: (\\d+), h: (\\d+), d: "([^"]+)" \\}`));
  if (!m) throw new Error(`no ${name} in Logo.tsx`);
  return { w: +m[1], h: +m[2], d: m[3] };
};
const MARK = grab("MARK"), WORD = grab("WORD");

export const COLORS = { ink: "#050608", lime: "#D6FF29", white: "#FFFFFF", card: "#111318", line: "#1B1E25", grey: "#9297A2" };
const LIME = ['#EEFF8A', '#D6FF29', '#B4E000'];
const grad = (id, [a, b, c]) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const fillOf = (tone, id) => tone === "lime" ? `url(#${id})` : tone === "white" ? "#FFFFFF" : "#050608";

// ── SVG logos ──
function markSvg(tone) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK.w} ${MARK.h}" width="${MARK.w}" height="${MARK.h}"><title>Venze</title><defs>${grad("g", LIME)}</defs><path d="${MARK.d}" fill="${fillOf(tone, "g")}"/></svg>`;
}
function wordSvg(tone) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WORD.w} ${WORD.h}" width="${WORD.w}" height="${WORD.h}"><title>Venze</title><defs>${grad("g", LIME)}</defs><path d="${WORD.d}" fill="${fillOf(tone, "g")}"/></svg>`;
}
// mark and wordmark together; the wordmark is set at 62% of the mark's height, baseline-aligned, gap = 1/4 mark height
function lockupSvg(layout, markTone, wordTone) {
  const mh = MARK.h, mw = MARK.w;
  if (layout === "horizontal") {
    const wh = mh * 0.62, ws = wh / WORD.h, ww = WORD.w * ws, gap = mh * 0.25;
    const W = mw + gap + ww, H = mh;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(1)} ${H}" width="${W.toFixed(0)}" height="${H}"><title>Venze</title><defs>${grad("g", LIME)}</defs>
<path d="${MARK.d}" fill="${fillOf(markTone, "g")}"/><g transform="translate(${(mw + gap).toFixed(1)} ${(H - wh) / 2}) scale(${ws.toFixed(5)})"><path d="${WORD.d}" fill="${fillOf(wordTone, "g")}"/></g></svg>`;
  }
  const ww = mw * 1.5, ws = ww / WORD.w, wh = WORD.h * ws, gap = mh * 0.2;
  const W = ww, H = mh + gap + wh;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}"><title>Venze</title><defs>${grad("g", LIME)}</defs>
<g transform="translate(${((W - mw) / 2).toFixed(1)} 0)"><path d="${MARK.d}" fill="${fillOf(markTone, "g")}"/></g><g transform="translate(0 ${(mh + gap).toFixed(1)}) scale(${ws.toFixed(5)})"><path d="${WORD.d}" fill="${fillOf(wordTone, "g")}"/></g></svg>`;
}
// the app icon: the mark, lit, on the brand black. scale = share of the tile's width the mark takes
let nIcon = 0;
function iconSvg(size, scale, rounded = false) {
  const k = `i${++nIcon}`;
  const mw = size * scale, mh = (mw * MARK.h) / MARK.w, s = mw / MARK.w;
  const r = rounded ? size * 0.225 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><defs>${grad(`${k}g`, ['#F2FF9E', '#D6FF29', '#A6D400'])}
<radialGradient id="${k}bg" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#1A2406"/><stop offset=".55" stop-color="#0A0D05"/><stop offset="1" stop-color="#050608"/></radialGradient>
<radialGradient id="${k}halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#D6FF29" stop-opacity=".38"/><stop offset="1" stop-color="#D6FF29" stop-opacity="0"/></radialGradient>
<filter id="${k}glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${(size * 0.018).toFixed(1)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="${k}c"><rect width="${size}" height="${size}" rx="${r}"/></clipPath></defs>
<g clip-path="url(#${k}c)"><rect width="${size}" height="${size}" fill="url(#${k}bg)"/>
<path d="M${size * 0.62} ${-size * 0.1} L${size * 1.1} ${-size * 0.1} L${size * 1.1} ${size * 0.2} L${size * 0.38} ${size * 0.95} L${size * 0.2} ${size * 0.95} Z" fill="#FFFFFF" fill-opacity=".035"/>
<ellipse cx="${size / 2}" cy="${size * 0.5}" rx="${size * 0.42}" ry="${size * 0.3}" fill="url(#${k}halo)"/>
<g transform="translate(${((size - mw) / 2).toFixed(2)} ${((size - mh) / 2 + size * 0.02).toFixed(2)}) scale(${s.toFixed(5)})" filter="url(#${k}glow)"><path d="${MARK.d}" fill="url(#${k}g)"/></g></g></svg>`;
}

const files = {
  "venze-mark.svg": markSvg("lime"), "venze-mark-white.svg": markSvg("white"), "venze-mark-black.svg": markSvg("black"),
  "venze-wordmark.svg": wordSvg("lime"), "venze-wordmark-white.svg": wordSvg("white"), "venze-wordmark-black.svg": wordSvg("black"),
  "venze-lockup.svg": lockupSvg("horizontal", "lime", "white"), "venze-lockup-lime.svg": lockupSvg("horizontal", "lime", "lime"),
  "venze-lockup-black.svg": lockupSvg("horizontal", "black", "black"), "venze-lockup-white.svg": lockupSvg("horizontal", "white", "white"),
  "venze-lockup-stacked.svg": lockupSvg("stacked", "lime", "white"),
  "favicon.svg": iconSvg(64, 0.8, true),
};
for (const [n, s] of Object.entries(files)) writeFileSync(path.join(OUT, n), s);

// ── PNGs, drawn by Chromium ──
const fontUrl = (f) => "data:font/woff2;base64," + readFileSync(path.join(root, "public/fonts", f)).toString("base64");
const FONTS = `@font-face{font-family:Inter;src:url(${fontUrl("Inter-Bold.woff2")});font-weight:700}@font-face{font-family:Inter;src:url(${fontUrl("Inter-Medium.woff2")});font-weight:500}`;
const b = await chromium.launch();
async function shot(name, html, w, h, transparent = false) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html><head><style>${FONTS}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${transparent ? "transparent" : "#050608"}}</style></head><body>${html}</body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(OUT, name), omitBackground: transparent });
  await p.close();
}
for (const [name, size, scale] of [["icon-1024.png", 1024, 0.68], ["icon-512.png", 512, 0.68], ["icon-192.png", 192, 0.7], ["apple-touch-icon.png", 180, 0.66], ["favicon-48.png", 48, 0.86], ["favicon-32.png", 32, 0.9]])
  await shot(name, iconSvg(size, scale), size, size);
await shot("icon-maskable-512.png", iconSvg(512, 0.5), 512, 512);
await shot("venze-mark.png", `<div style="display:grid;place-items:center;width:1584px;height:920px">${markSvg("lime").replace('width="792" height="460"', 'width="1584" height="920"')}</div>`, 1584, 920, true);
await shot("venze-lockup.png", `<div style="display:grid;place-items:center;width:2400px;height:620px">${files["venze-lockup.svg"].replace(/width="\d+" height="\d+"/, 'width="2200" height="460"')}</div>`, 2400, 620, true);

// the share image (links in WhatsApp, Instagram, X): 1200 × 630
const lock = files["venze-lockup-lime.svg"].replace(/width="\d+" height="\d+"/, 'width="720" height="150"');
const share = (w, h, tag) => `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:radial-gradient(70% 90% at 78% 10%,#25330a 0%,#0b0e06 45%,#050608 80%)">
  <div style="position:absolute;right:-180px;top:-120px;width:760px;height:180px;transform:rotate(-52deg);background:linear-gradient(90deg,rgba(214,255,41,0),rgba(214,255,41,.38),rgba(255,255,255,.18));filter:blur(2px);border-radius:0 0 40% 0"></div>
  <div style="position:absolute;right:40px;top:120px;width:560px;height:26px;transform:rotate(-52deg);background:linear-gradient(90deg,rgba(214,255,41,0),rgba(214,255,41,.5));filter:blur(1px)"></div>
  <div style="position:absolute;left:-220px;bottom:-60px;width:640px;height:120px;transform:rotate(-52deg);background:linear-gradient(90deg,rgba(214,255,41,0),rgba(214,255,41,.18));filter:blur(3px)"></div>
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px">
    <div style="filter:drop-shadow(0 0 28px rgba(214,255,41,.45))">${lock}</div>
    <div style="font:500 34px Inter,sans-serif;color:#E9ECF1;letter-spacing:.01em">${tag}</div>
  </div></div>`;
await shot("og.png", share(1200, 630, "Fútbol con tu gente · Lima"), 1200, 630);

// the brand board: logos, colours, icon, type
const sw = (hex, name, note) => `<div style="flex:1;border-radius:22px;overflow:hidden;border:1px solid #1B1E25"><div style="height:120px;background:${hex}"></div><div style="padding:16px 18px;background:#0B0D11"><div style="font:700 22px Inter;color:#fff">${name}</div><div style="font:500 17px Inter;color:#9297A2;margin-top:4px">${hex} · ${note}</div></div></div>`;
const tile = (bg, svg, label, fg = "#9297A2") => `<div style="flex:1"><div style="height:250px;border-radius:24px;background:${bg};display:grid;place-items:center;border:1px solid #1B1E25">${svg}</div><div style="font:500 17px Inter;color:${fg};margin-top:10px">${label}</div></div>`;
const sz = (s, w, h) => s.replace(/width="\d+" height="\d+"/, `width="${w}" height="${h}"`);
const board = `<div style="width:2000px;padding:80px;box-sizing:border-box;background:#050608;color:#fff;font-family:Inter">
  <div style="display:flex;align-items:center;justify-content:space-between"><div>${sz(files["venze-lockup-lime.svg"], 520, 108)}</div><div style="font:500 24px Inter;color:#9297A2">Guía de marca · Brand guide</div></div>
  <div style="font:700 30px Inter;margin:70px 0 22px">Logo</div>
  <div style="display:flex;gap:24px">
    ${tile("#050608", sz(files["venze-lockup.svg"], 470, 98), "Principal · sobre negro")}
    ${tile("#D6FF29", sz(files["venze-lockup-black.svg"], 470, 98), "Sobre lima")}
    ${tile("#FFFFFF", sz(files["venze-lockup-black.svg"], 470, 98), "Sobre blanco")}
  </div>
  <div style="display:flex;gap:24px;margin-top:24px">
    ${tile("#050608", sz(files["venze-lockup-stacked.svg"], 300, 260), "Vertical")}
    ${tile("#050608", sz(files["venze-mark.svg"], 260, 151), "Símbolo")}
    ${tile("#111318", sz(files["venze-wordmark-white.svg"], 420, 80), "Logotipo en blanco")}
    ${tile("#111318", `<div style="display:flex;gap:26px;align-items:flex-end">${iconSvg(150, 0.68, true)}${iconSvg(96, 0.7, true)}${iconSvg(48, 0.86, true)}</div>`, "Ícono de app")}
  </div>
  <div style="font:700 30px Inter;margin:60px 0 22px">Colores</div>
  <div style="display:flex;gap:24px">${sw("#D6FF29", "Lima Venze", "acción, logo")}${sw("#050608", "Negro", "fondo")}${sw("#111318", "Tarjeta", "superficies")}${sw("#1B1E25", "Línea", "bordes")}${sw("#9297A2", "Gris", "texto secundario")}${sw("#FFFFFF", "Blanco", "texto")}</div>
  <div style="font:700 30px Inter;margin:60px 0 22px">Reglas</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px 60px;font:500 22px/1.45 Inter;color:#C9CDD3">
    <div>• Espacio libre alrededor del logo: la altura de una pata de la V.</div>
    <div>• Tamaño mínimo: símbolo 24 px, logo completo 96 px de ancho.</div>
    <div>• Sobre fondos oscuros, símbolo en lima; sobre lima o blanco, todo en negro.</div>
    <div>• No estirar, girar, cambiar colores, añadir sombras ni contornos.</div>
    <div>• Tipografía de la app: Inter (texto) y Archivo (títulos).</div>
    <div>• Los niveles usan el mismo símbolo en su color: Rookie, Street, Pro, Elite, Legend, Major.</div>
  </div></div>`;
const bp = await b.newPage({ viewport: { width: 2000, height: 1600 } });
await bp.setContent(`<!doctype html><html><head><style>${FONTS}body{margin:0;background:#050608}</style></head><body>${board}</body></html>`);
await bp.evaluate(() => document.fonts.ready);
await bp.screenshot({ path: path.join(OUT, "venze-brand-board.png"), fullPage: true });
await b.close();
console.log("brand assets written to public/logo");
