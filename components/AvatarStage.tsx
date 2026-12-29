"use client";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import type { AvatarCfg } from "@/lib/avatar";
import { inkOn } from "@/lib/avatar";

type Three = typeof import("three");
type Parts = { root: THREE.Group; build: (cfg: AvatarCfg) => void; dispose: () => void };

/** The block avatar in 3D: a chunky footballer you can spin with a finger, idling and juggling a ball.
 *  three.js is loaded only on this screen. */
export function AvatarStage({ cfg, height = 360 }: { cfg: AvatarCfg; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<Parts | null>(null);
  const latest = useRef(cfg);

  useEffect(() => { latest.current = cfg; parts.current?.build(cfg); }, [cfg]);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    (async () => {
      const T = await import("three");
      if (cancelled || !box.current) return;
      stop = mount(T, box.current, latest.current, (p) => { parts.current = p; });
    })();
    return () => { cancelled = true; stop(); parts.current = null; };
  }, []);

  return <div ref={box} className="avstage" style={{ height }} />;
}

function mount(T: Three, el: HTMLDivElement, first: AvatarCfg, ready: (p: Parts) => void) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.fx === "off";
  const w = el.clientWidth, h = el.clientHeight;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  el.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(30, w / h, 0.1, 100);
  cam.position.set(0, 1.55, 7.2);
  cam.lookAt(0, 1.25, 0);

  const accent = new T.Color(getComputedStyle(document.documentElement).getPropertyValue("--a").trim() || "#B6FF3B");
  scene.add(new T.HemisphereLight(0xffffff, 0x1a1f24, 1.1));
  const key = new T.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -2; key.shadow.camera.right = 2; key.shadow.camera.top = 3; key.shadow.camera.bottom = -1;
  scene.add(key);
  const rim = new T.DirectionalLight(accent, 2.4); rim.position.set(-4, 3, -4); scene.add(rim);

  // pitch disc with a glowing ring
  const ground = new T.Mesh(new T.CircleGeometry(1.7, 48), new T.MeshStandardMaterial({ color: 0x0e1a12, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ring = new T.Mesh(new T.RingGeometry(1.62, 1.7, 64), new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);

  const root = new T.Group(); scene.add(root);
  const ball = makeBall(T); ball.position.set(0.55, 0.17, 0.55); scene.add(ball);

  const owned: { dispose: () => void }[] = [];
  const mat = (c: string, rough = 0.55) => { const m = new T.MeshStandardMaterial({ color: new T.Color(c), roughness: rough }); owned.push(m); return m; };
  const geo = (x: number, y: number, z: number) => { const g = new T.BoxGeometry(x, y, z); owned.push(g); return g; };
  const cube = (g: THREE.BoxGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => {
    const b = new T.Mesh(g, m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; return b;
  };
  let armL: THREE.Object3D | null = null, armR: THREE.Object3D | null = null, legR: THREE.Object3D | null = null;

  function build(cfg: AvatarCfg) {
    owned.splice(0).forEach((o) => o.dispose());
    root.clear();
    const skin = mat(cfg.skin, 0.7), shorts = mat(cfg.shorts), socks = mat(cfg.socks), boots = mat(cfg.boots, 0.35), hair = mat(cfg.hairColor, 0.8);
    const front = shirtTexture(T, cfg, false), back = shirtTexture(T, cfg, true), side = shirtTexture(T, cfg, false, true);
    owned.push(front, back, side);
    const sm = (t: THREE.Texture) => { const m = new T.MeshStandardMaterial({ map: t, roughness: 0.6 }); owned.push(m); return m; };
    const plain = mat(cfg.pattern === "sleeves" ? cfg.shirt2 : cfg.shirt);
    // torso: +x, -x, +y, -y, +z (front), -z (back)
    const torso = cube(geo(1, 1.05, 0.55), [sm(side), sm(side), plain, plain, sm(front), sm(back)], 0, 1.62, 0);
    root.add(torso);
    // head, face, neck
    root.add(cube(geo(0.32, 0.14, 0.3), skin, 0, 2.2, 0));
    const head = new T.Group(); head.position.set(0, 2.6, 0); root.add(head);
    head.add(cube(geo(0.78, 0.74, 0.72), skin, 0, 0, 0));
    const ink = mat("#141414", 0.4);
    head.add(cube(geo(0.1, 0.13, 0.02), ink, -0.17, 0.04, 0.365), cube(geo(0.1, 0.13, 0.02), ink, 0.17, 0.04, 0.365), cube(geo(0.26, 0.05, 0.02), ink, 0, -0.18, 0.365));
    for (const [x, y, z, sx, sy, sz] of HAIR3D[cfg.hair]) head.add(cube(geo(sx, sy, sz), hair, x, y, z));
    // arms: shirt sleeve + skin, pivoting at the shoulder
    const arm = (sideX: number) => {
      const g = new T.Group(); g.position.set(sideX * 0.66, 2.08, 0);
      g.add(cube(geo(0.3, 0.38, 0.36), plain, 0, -0.17, 0), cube(geo(0.26, 0.62, 0.3), skin, 0, -0.66, 0));
      root.add(g); return g;
    };
    armL = arm(-1); armR = arm(1);
    // shorts, legs, socks, boots
    root.add(cube(geo(1.02, 0.42, 0.57), shorts, 0, 0.92, 0));
    const leg = (sideX: number) => {
      const g = new T.Group(); g.position.set(sideX * 0.25, 0.74, 0);
      g.add(cube(geo(0.36, 0.22, 0.38), skin, 0, -0.06, 0), cube(geo(0.36, 0.34, 0.38), socks, 0, -0.33, 0), cube(geo(0.38, 0.14, 0.56), boots, 0, -0.57, 0.08));
      root.add(g); return g;
    };
    leg(-1); legR = leg(1);
  }
  build(first);
  ready({ root, build, dispose: () => {} });

  // drag to spin, with a little momentum
  let spin = -0.35, vel = 0, dragging = false, lastX = 0;
  const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; el.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; spin += dx * 0.012; vel = dx * 0.012; };
  const up = () => { dragging = false; };
  el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  const onResize = () => { const W = el.clientWidth, H = el.clientHeight; renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(onResize); ro.observe(el);

  const t0 = performance.now();
  let raf = 0, visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(el);
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    const t = (now - t0) / 1000;
    if (!dragging) { vel *= 0.94; spin += vel + (reduce ? 0 : 0.0035); }
    root.rotation.y = spin;
    if (!reduce) {
      root.position.y = Math.abs(Math.sin(t * 2.2)) * 0.035;
      if (armL && armR) { armL.rotation.x = Math.sin(t * 2.2) * 0.18; armR.rotation.x = -Math.sin(t * 2.2) * 0.18; }
      // a juggle every few seconds: the right leg kicks, the ball pops up
      const k = (t % 3.2) / 3.2, kick = k < 0.12 ? Math.sin((k / 0.12) * Math.PI) : 0;
      if (legR) legR.rotation.x = -kick * 0.9;
      const air = k < 0.55 ? Math.sin((k / 0.55) * Math.PI) : 0;
      const a = spin + 0.9;
      ball.position.set(Math.sin(a) * 0.62, 0.17 + air * 1.1, Math.cos(a) * 0.62);
      ball.rotation.x += 0.03 + air * 0.08;
    } else {
      const a = spin + 0.9; ball.position.set(Math.sin(a) * 0.62, 0.17, Math.cos(a) * 0.62);
    }
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    owned.forEach((o) => o.dispose());
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); } });
    renderer.dispose(); renderer.domElement.remove();
  };
}

/** The shirt's faces: pattern, a crest-free chest, and the number on the back. */
function shirtTexture(T: Three, cfg: AvatarCfg, back: boolean, side = false) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = cfg.shirt; g.fillRect(0, 0, 256, 256);
  g.fillStyle = cfg.shirt2;
  if (cfg.pattern === "stripes" && !side) for (let x = 16; x < 256; x += 64) g.fillRect(x, 0, 32, 256);
  if (cfg.pattern === "stripes" && side) g.fillRect(96, 0, 64, 256);
  if (cfg.pattern === "hoops") for (let y = 20; y < 256; y += 70) g.fillRect(0, y, 256, 32);
  if (cfg.pattern === "half" && !side) { if (back) g.fillRect(0, 0, 128, 256); else g.fillRect(128, 0, 128, 256); }
  if (cfg.pattern === "sash" && !side && !back) { g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 0); g.lineTo(256, 210); g.lineTo(256, 256); g.lineTo(200, 256); g.lineTo(0, 46); g.fill(); }
  if (cfg.pattern === "sleeves" && side) g.fillRect(0, 0, 256, 256);
  // collar
  if (!side) { g.fillStyle = cfg.shirt2; g.fillRect(88, 0, 80, 14); }
  const num = String(cfg.number);
  g.textAlign = "center"; g.textBaseline = "middle";
  const ink = inkOn(cfg.pattern === "half" && !side ? (back ? cfg.shirt2 : cfg.shirt) : cfg.shirt);
  if (back) { g.font = "900 128px Inter, Arial, sans-serif"; g.lineWidth = 8; g.strokeStyle = ink === "#FFFFFF" ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.35)"; g.strokeText(num, 128, 140); g.fillStyle = ink; g.fillText(num, 128, 140); }
  else if (!side) { g.font = "900 40px Inter, Arial, sans-serif"; g.fillStyle = ink; g.fillText(num, 190, 70); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function makeBall(T: Three) {
  // a low-poly ball: faceted, with dark panels on some faces, so it matches the blocky player
  const geo = new T.IcosahedronGeometry(0.18, 1).toNonIndexed();
  const n = geo.getAttribute("position").count, colors = new Float32Array(n * 3);
  for (let f = 0; f < n / 3; f++) {
    const dark = [0, 5, 9, 14, 19, 22, 27, 31, 36, 40, 45, 49, 54, 58, 63, 67, 72, 76].includes(f);
    for (let v = 0; v < 3; v++) colors.set(dark ? [0.06, 0.06, 0.06] : [0.95, 0.95, 0.95], (f * 3 + v) * 3);
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  const b = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45 }));
  b.castShadow = true;
  return b;
}

// hair blocks on the head (centre 0,0,0, size .78 × .74 × .72): x, y, z, w, h, d
const HAIR3D: Record<AvatarCfg["hair"], [number, number, number, number, number, number][]> = {
  none: [],
  buzz: [[0, 0.39, -0.02, 0.8, 0.06, 0.74]],
  short: [[0, 0.42, -0.03, 0.84, 0.14, 0.78], [-0.41, 0.2, -0.1, 0.06, 0.34, 0.56], [0.41, 0.2, -0.1, 0.06, 0.34, 0.56], [0, 0.12, -0.38, 0.84, 0.5, 0.08]],
  curly: [[0, 0.46, 0, 0.9, 0.22, 0.84], [-0.44, 0.24, -0.06, 0.12, 0.36, 0.7], [0.44, 0.24, -0.06, 0.12, 0.36, 0.7], [0, 0.1, -0.4, 0.88, 0.56, 0.12], [-0.2, 0.58, 0.12, 0.2, 0.1, 0.2], [0.2, 0.58, -0.12, 0.2, 0.1, 0.2]],
  long: [[0, 0.43, -0.02, 0.86, 0.16, 0.8], [-0.43, 0.0, -0.08, 0.1, 0.86, 0.6], [0.43, 0.0, -0.08, 0.1, 0.86, 0.6], [0, -0.05, -0.41, 0.86, 0.96, 0.1]],
  mohawk: [[0, 0.5, -0.02, 0.18, 0.3, 0.74]],
  afro: [[0, 0.52, -0.04, 1.06, 0.42, 0.98], [-0.5, 0.18, -0.06, 0.18, 0.5, 0.86], [0.5, 0.18, -0.06, 0.18, 0.5, 0.86], [0, 0.14, -0.48, 1.06, 0.62, 0.16]],
};
