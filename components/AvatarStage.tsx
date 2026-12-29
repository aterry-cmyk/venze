"use client";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import type { AvatarCfg } from "@/lib/avatar";
import { inkOn } from "@/lib/avatar";

type Three = typeof import("three");
type Kit = { T: Three; RBox: typeof import("three/examples/jsm/geometries/RoundedBoxGeometry.js").RoundedBoxGeometry; Room: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment };
type Handle = { build: (cfg: AvatarCfg, name: string) => void; celebrate: () => void; focus: (f: "body" | "face") => void };

/** The block avatar in 3D: a rounded "designer toy" footballer on a floodlit pitch. Spin it with a finger; it idles,
 *  juggles, and celebrates when `cheer` changes. `focus="face"` brings the camera in for face and hair choices.
 *  three.js is loaded only on this screen. */
export function AvatarStage({ cfg, name = "", height = 360, focus = "body", cheer = 0 }: { cfg: AvatarCfg; name?: string; height?: number; focus?: "body" | "face"; cheer?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<Handle | null>(null);
  const latest = useRef({ cfg, name, focus });

  useEffect(() => { latest.current = { cfg, name, focus }; api.current?.build(cfg, name); }, [cfg, name, focus]);
  useEffect(() => { api.current?.focus(focus); }, [focus]);
  useEffect(() => { if (cheer) api.current?.celebrate(); }, [cheer]);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    (async () => {
      const [T, { RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
        import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), import("three/examples/jsm/environments/RoomEnvironment.js"),
      ]);
      if (cancelled || !box.current) return;
      const l = latest.current;
      stop = mount({ T, RBox: RoundedBoxGeometry, Room: RoomEnvironment }, box.current, l.cfg, l.name, l.focus, (h) => { api.current = h; });
    })();
    return () => { cancelled = true; stop(); api.current = null; };
  }, []);

  return <div ref={box} className="avstage" style={{ height }} />;
}

function mount({ T, RBox, Room }: Kit, el: HTMLDivElement, firstCfg: AvatarCfg, firstName: string, firstFocus: "body" | "face", ready: (h: Handle) => void) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.fx === "off";
  const w = el.clientWidth, h = el.clientHeight;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new Room(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  const cam = new T.PerspectiveCamera(28, w / h, 0.1, 100);
  const views = { body: { pos: new T.Vector3(0, 1.8, 8.6), at: new T.Vector3(0, 1.45, 0) }, face: { pos: new T.Vector3(0, 2.55, 3.1), at: new T.Vector3(0, 2.45, 0) } };
  let view = views[firstFocus];
  cam.position.copy(view.pos);
  const lookAt = view.at.clone();
  cam.lookAt(lookAt);

  const css = getComputedStyle(document.documentElement);
  const accent = new T.Color(css.getPropertyValue("--a").trim() || "#B6FF3B");
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x10160f, 0.9));
  const key = new T.DirectionalLight(0xffffff, 2.6);
  key.position.set(3, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 3.4, bottom: -0.6 });
  scene.add(key);
  const rimL = new T.DirectionalLight(accent, 2.2); rimL.position.set(-5, 3, -3); scene.add(rimL);
  const rimR = new T.DirectionalLight(0x88aaff, 1.2); rimR.position.set(5, 2.5, -4); scene.add(rimR);

  const owned: { dispose: () => void }[] = [];
  const keep = <X extends { dispose: () => void }>(x: X) => { owned.push(x); return x; };

  // the pitch: mowing stripes, the halfway line and centre circle, and a glow ring
  const grass = document.createElement("canvas"); grass.width = grass.height = 512;
  {
    const g = grass.getContext("2d")!;
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#13401f" : "#185226"; g.fillRect(i * 64, 0, 64, 512); }
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 7; g.beginPath(); g.arc(256, 256, 196, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    const vig = g.createRadialGradient(256, 256, 120, 256, 256, 256); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.85)");
    g.fillStyle = vig; g.fillRect(0, 0, 512, 512);
  }
  const grassTex = keep(new T.CanvasTexture(grass)); grassTex.colorSpace = T.SRGBColorSpace;
  const ground = new T.Mesh(keep(new T.CircleGeometry(2.4, 64)), keep(new T.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ring = new T.Mesh(keep(new T.RingGeometry(2.36, 2.44, 96)), keep(new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9 })));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; scene.add(ring);

  // floodlights in the distance: soft glowing points
  const glow = document.createElement("canvas"); glow.width = glow.height = 64;
  {
    const g = glow.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,240,.6)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }
  const glowTex = keep(new T.CanvasTexture(glow));
  const lights = new T.Group(); scene.add(lights);
  for (const [x, y] of [[-4.2, 5.2], [-3.2, 5.6], [3.2, 5.6], [4.2, 5.2]]) {
    const s = new T.Sprite(keep(new T.SpriteMaterial({ map: glowTex, color: 0xfff6dd, blending: T.AdditiveBlending, depthWrite: false, transparent: true })));
    s.position.set(x, y, -7); s.scale.set(1.6, 1.6, 1); lights.add(s);
  }

  const root = new T.Group(); scene.add(root);
  const ball = makeBall(T, keep); scene.add(ball);

  // parts that move
  let armL: THREE.Group | null = null, armR: THREE.Group | null = null, legL: THREE.Group | null = null, legR: THREE.Group | null = null, head: THREE.Group | null = null;
  let built: { dispose: () => void }[] = [];
  let current = firstCfg;

  function build(cfg: AvatarCfg, name: string) {
    current = cfg;
    built.splice(0).forEach((o) => o.dispose());
    root.clear();
    const mine = <X extends { dispose: () => void }>(x: X) => { built.push(x); return x; };
    const mat = (c: string, rough = 0.55, extra: THREE.MeshStandardMaterialParameters = {}) => mine(new T.MeshStandardMaterial({ color: new T.Color(c), roughness: rough, ...extra }));
    const rb = (x: number, y: number, z: number, r = 0.06) => mine(new RBox(x, y, z, 3, Math.max(0.005, Math.min(r, x / 2 - 0.002, y / 2 - 0.002, z / 2 - 0.002))));
    const part = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => {
      const b = new T.Mesh(g, m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; return b;
    };
    const skin = mat(cfg.skin, 0.62), skinDark = mat(shade(cfg.skin, -0.1), 0.7), hair = mat(cfg.hairColor, 0.8);
    const shirt = mat(cfg.pattern === "sleeves" ? cfg.shirt2 : cfg.shirt, 0.7), trim = mat(cfg.shirt2, 0.6);
    const shorts = mat(cfg.shorts, 0.7), socks = mat(cfg.socks, 0.75), bootM = mat(cfg.boots, 0.3, { metalness: 0.15 });
    const ink = mat("#121212", 0.4), white = mat("#FFFFFF", 0.35);

    // torso with printed shirt faces (+x, -x, +y, -y, front, back)
    const tex = (f: "front" | "back" | "side") => mine(new T.MeshStandardMaterial({ map: mine(shirtTexture(T, cfg, f, name)), roughness: 0.7 }));
    const sideM = tex("side");
    root.add(part(rb(1.02, 1.02, 0.6, 0.1), [sideM, sideM, shirt, shirt, tex("front"), tex("back")], 0, 1.49, 0));
    // collar
    if (cfg.collar === "polo") { root.add(part(rb(0.5, 0.1, 0.5, 0.04), trim, 0, 2.02, 0), part(rb(0.14, 0.18, 0.04, 0.02), trim, 0, 1.92, 0.31)); }
    else if (cfg.collar === "v") {
      for (const s of [-1, 1]) { const v = part(rb(0.08, 0.26, 0.03, 0.015), trim, s * 0.07, 1.89, 0.305); v.rotation.z = -s * 0.5; root.add(v); }
    } else root.add(part(rb(0.46, 0.07, 0.46, 0.03), trim, 0, 2.0, 0));
    // shorts with a waistband and side stripes
    root.add(part(rb(1.04, 0.42, 0.62, 0.08), shorts, 0, 0.8, 0), part(rb(1.05, 0.06, 0.63, 0.03), trim, 0, 0.99, 0));
    for (const s of [-1, 1]) root.add(part(rb(0.03, 0.4, 0.2, 0.01), trim, s * 0.525, 0.8, 0));
    // neck and head
    root.add(part(rb(0.34, 0.16, 0.32, 0.04), skin, 0, 2.06, 0));
    head = new T.Group(); head.position.set(0, 2.5, 0); root.add(head);
    head.add(part(rb(0.86, 0.82, 0.8, 0.14), skin, 0, 0, 0));
    for (const s of [-1, 1]) head.add(part(rb(0.08, 0.17, 0.14, 0.03), skinDark, s * 0.45, -0.02, 0));
    // eyes (white, iris, highlight), brows in the hair colour, nose, and a mouth for the chosen expression
    const fz = 0.4;
    for (const s of [-1, 1]) {
      head.add(part(rb(0.16, 0.14, 0.03, 0.03), white, s * 0.19, 0.04, fz));
      head.add(part(rb(0.08, 0.1, 0.03, 0.02), mat(cfg.eyes, 0.3), s * 0.17, 0.035, fz + 0.012));
      head.add(part(rb(0.025, 0.025, 0.012, 0.005), white, s * 0.15, 0.065, fz + 0.03));
      const brow = part(rb(0.18, 0.045, 0.03, 0.015), hair, s * 0.19, 0.17, fz + 0.005);
      brow.rotation.z = cfg.face === "focused" ? -s * 0.28 : cfg.face === "serious" ? -s * 0.08 : s * 0.08;
      head.add(brow);
    }
    head.add(part(rb(0.09, 0.12, 0.07, 0.03), skinDark, 0, -0.07, fz + 0.01));
    if (cfg.face === "grin") { head.add(part(rb(0.26, 0.1, 0.03, 0.03), ink, 0, -0.22, fz), part(rb(0.22, 0.04, 0.035, 0.01), white, 0, -0.2, fz + 0.003)); }
    else if (cfg.face === "smile") {
      head.add(part(rb(0.16, 0.04, 0.03, 0.015), ink, 0, -0.24, fz));
      for (const s of [-1, 1]) { const c = part(rb(0.07, 0.035, 0.03, 0.012), ink, s * 0.1, -0.215, fz); c.rotation.z = s * 0.6; head.add(c); }
    } else head.add(part(rb(cfg.face === "focused" ? 0.12 : 0.2, 0.035, 0.03, 0.012), ink, 0, -0.23, fz));
    // facial hair
    const stubble = cfg.beard === "stubble";
    const fh = mat(cfg.hairColor, 0.85, { transparent: stubble, opacity: stubble ? 0.4 : 1 });
    if (cfg.beard === "moustache" || cfg.beard === "full" || cfg.beard === "goatee") head.add(part(rb(0.26, 0.05, 0.03, 0.015), fh, 0, -0.15, fz + 0.012));
    if (cfg.beard === "goatee") head.add(part(rb(0.14, 0.12, 0.04, 0.02), fh, 0, -0.33, fz - 0.005));
    if (cfg.beard === "full" || stubble) {
      head.add(part(rb(0.9, 0.2, 0.06, 0.04), fh, 0, -0.33, 0.39));
      for (const s of [-1, 1]) head.add(part(rb(0.06, 0.36, 0.5, 0.03), fh, s * 0.44, -0.2, 0.15));
    }
    // hair (scaled to the head) and a headband
    const hg = new T.Group(); hg.scale.set(1.1, 1.11, 1.11); head.add(hg);
    for (const [x, y, z, sx, sy, sz] of HAIR3D[cfg.hair]) hg.add(part(rb(sx, sy, sz, 0.05), hair, x, y, z));
    if (cfg.headband) head.add(part(rb(0.92, 0.1, 0.86, 0.05), mat(cfg.headband, 0.6), 0, 0.26, 0));
    // arms: sleeve with a cuff, skin or long sleeve, hand or glove; pivoting at the shoulder
    const arm = (s: number) => {
      const g = new T.Group(); g.position.set(s * 0.66, 1.9, 0);
      g.add(part(rb(0.32, 0.4, 0.38, 0.08), shirt, 0, -0.16, 0), part(rb(0.33, 0.06, 0.39, 0.02), trim, 0, -0.35, 0));
      g.add(part(rb(0.26, 0.5, 0.3, 0.07), cfg.longSleeves ? shirt : skin, 0, -0.62, 0));
      if (cfg.longSleeves) g.add(part(rb(0.27, 0.06, 0.31, 0.02), trim, 0, -0.85, 0));
      if (cfg.wrist && !cfg.longSleeves) g.add(part(rb(0.28, 0.1, 0.32, 0.03), mat(cfg.wrist, 0.7), 0, -0.8, 0));
      const gl = cfg.gloves;
      g.add(part(rb(gl ? 0.32 : 0.24, gl ? 0.3 : 0.24, gl ? 0.32 : 0.26, 0.08), gl ? mat("#F2F2F2", 0.5) : skin, 0, -0.98, 0));
      if (gl) g.add(part(rb(0.33, 0.07, 0.33, 0.02), mat(`#${accent.getHexString()}`, 0.5), 0, -0.88, 0));
      root.add(g); return g;
    };
    armL = arm(-1); armR = arm(1);
    if (cfg.armband) {
      const y = mat("#F2C200", 0.5), c = mine(new T.MeshStandardMaterial({ map: mine(captainTex(T)), roughness: 0.5 }));
      armL.add(part(rb(0.34, 0.12, 0.4, 0.03), [c, y, y, y, y, y], 0, -0.2, 0));
    }
    // legs: knee, sock with a band, boot with a sole and a stripe; pivoting at the hip
    const leg = (s: number) => {
      const g = new T.Group(); g.position.set(s * 0.26, 0.6, 0);
      g.add(part(rb(0.36, 0.16, 0.38, 0.06), skin, 0, -0.02, 0), part(rb(0.36, 0.34, 0.38, 0.06), socks, 0, -0.27, 0), part(rb(0.37, 0.06, 0.39, 0.02), trim, 0, -0.12, 0));
      g.add(part(rb(0.39, 0.15, 0.58, 0.06), bootM, 0, -0.5, 0.08));
      g.add(part(rb(0.4, 0.04, 0.6, 0.02), mat(inkOn(cfg.boots) === "#111111" ? "#222222" : "#F4F4F4", 0.5), 0, -0.575, 0.08));
      g.add(part(rb(0.02, 0.06, 0.3, 0.008), mat(cfg.boots === "#B6FF3B" ? "#111111" : "#B6FF3B", 0.4), s * 0.2, -0.49, 0.1));
      root.add(g); return g;
    };
    legL = leg(-1); legR = leg(1);
  }
  build(firstCfg, firstName);

  // drag to spin, with momentum
  let spin = -0.4, vel = 0, dragging = false, lastX = 0;
  const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; el.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; spin += dx * 0.012; vel = dx * 0.012; };
  const up = () => { dragging = false; };
  el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  const ro = new ResizeObserver(() => { const W = el.clientWidth, H = el.clientHeight; renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); });
  ro.observe(el);

  // celebration: a jump with both arms up and confetti in the kit's colours
  let cheerAt = -10;
  const confetti = new T.Group(); scene.add(confetti);
  const confGeo = keep(new T.PlaneGeometry(0.07, 0.11));
  const confMats = new Map<string, THREE.MeshBasicMaterial>();
  const confMat = (c: string) => { let m = confMats.get(c); if (!m) { m = keep(new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); confMats.set(c, m); } return m; };
  function celebrate() {
    cheerAt = performance.now() / 1000;
    confetti.clear();
    if (reduce) return;
    const cols = [current.shirt, current.shirt2, `#${accent.getHexString()}`, "#FFFFFF"];
    for (let i = 0; i < 70; i++) {
      const m = new T.Mesh(confGeo, confMat(cols[i % cols.length]));
      m.position.set((Math.random() - 0.5) * 0.6, 2.4, (Math.random() - 0.5) * 0.6);
      m.userData = { v: new T.Vector3((Math.random() - 0.5) * 3.2, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 3.2), r: new T.Vector3(Math.random() * 8, Math.random() * 8, 0) };
      confetti.add(m);
    }
    navigator.vibrate?.([12, 40, 12]);
  }
  ready({ build, celebrate, focus: (f) => { view = views[f]; } });

  let raf = 0, visible = true, prev = performance.now() / 1000;
  const t0 = prev;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(el);
  const frame = (nowMs: number) => {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    const now = nowMs / 1000, t = now - t0, dt = Math.min(0.05, now - prev); prev = now;
    const close = view === views.face;
    if (!dragging) { vel *= 0.94; spin += vel + (reduce || close ? 0 : 0.003); }
    // zoomed in on the face: turn back to face the camera
    if (close && !dragging) spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * 0.06;
    cam.position.lerp(view.pos, reduce ? 1 : 0.08); lookAt.lerp(view.at, reduce ? 1 : 0.08); cam.lookAt(lookAt);
    root.rotation.y = spin;
    const c = now - cheerAt, cheering = c < 1.6;
    if (cheering) {
      const k = c / 1.6, jump = Math.sin(Math.min(1, k * 1.6) * Math.PI), up2 = Math.min(1, k * 4) * (1 - Math.max(0, k - 0.8) * 5);
      root.position.y = jump * 0.38;
      if (armL && armR) { armL.rotation.set(0, 0, -2.6 * up2); armR.rotation.set(0, 0, 2.6 * up2); }
      if (head) head.rotation.set(-0.25 * jump, 0, 0);
      if (legR) legR.rotation.x = 0;
    } else if (!reduce) {
      root.position.y = Math.abs(Math.sin(t * 2.2)) * 0.03;
      if (armL && armR) { armL.rotation.set(Math.sin(t * 2.2) * 0.16, 0, -0.06); armR.rotation.set(-Math.sin(t * 2.2) * 0.16, 0, 0.06); }
      if (head) head.rotation.set(Math.sin(t * 1.3) * 0.03, close ? 0 : Math.sin(t * 0.7) * 0.12, 0);
      const k = (t % 3.2) / 3.2, kick = k < 0.12 ? Math.sin((k / 0.12) * Math.PI) : 0;
      if (legR) legR.rotation.x = -kick * 0.9;
      if (legL) legL.rotation.x = 0;
      const air = k < 0.55 ? Math.sin((k / 0.55) * Math.PI) : 0, a = spin + 0.9;
      ball.position.set(Math.sin(a) * 0.62, 0.19 + air * 1.15, Math.cos(a) * 0.62);
      ball.rotation.x += 0.03 + air * 0.08;
    }
    if (reduce || cheering) { const a = spin + 0.9; ball.position.set(Math.sin(a) * 0.62, 0.19, Math.cos(a) * 0.62); }
    for (const m of confetti.children) {
      const u = m.userData as { v: THREE.Vector3; r: THREE.Vector3 };
      u.v.y -= 6 * dt; u.v.multiplyScalar(0.985);
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.r.x * dt; m.rotation.y += u.r.y * dt;
      if (m.position.y < 0.02) { m.position.y = 0.02; u.v.set(0, 0, 0); u.r.set(0, 0, 0); m.rotation.set(-Math.PI / 2, 0, m.rotation.z); }
    }
    lights.children.forEach((s, i) => { (s as THREE.Sprite).material.opacity = 0.75 + Math.sin(t * 1.5 + i) * 0.08; });
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    built.forEach((o) => o.dispose()); owned.forEach((o) => o.dispose()); built = [];
    env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}

/** Lighter (+) or darker (−) version of a colour. */
function shade(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16), f = (c: number) => Math.max(0, Math.min(255, Math.round(c + 255 * by)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** The shirt's faces: the pattern and a fabric sheen; a plain badge and small number on the chest (no club crests);
 *  the player's name and big number on the back. */
function shirtTexture(T: Three, cfg: AvatarCfg, face: "front" | "back" | "side", name: string) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = cfg.shirt; g.fillRect(0, 0, 512, 512);
  g.fillStyle = cfg.shirt2;
  const side = face === "side", back = face === "back";
  if (cfg.pattern === "stripes") { if (side) g.fillRect(192, 0, 128, 512); else for (let x = 32; x < 512; x += 128) g.fillRect(x, 0, 64, 512); }
  if (cfg.pattern === "hoops") for (let y = 40; y < 512; y += 140) g.fillRect(0, y, 512, 64);
  if (cfg.pattern === "half" && !side) { if (back) g.fillRect(0, 0, 256, 512); else g.fillRect(256, 0, 256, 512); }
  if (cfg.pattern === "sash" && !side && !back) { g.beginPath(); g.moveTo(0, 0); g.lineTo(120, 0); g.lineTo(512, 420); g.lineTo(512, 512); g.lineTo(400, 512); g.lineTo(0, 92); g.fill(); }
  if (cfg.pattern === "sleeves" && side) g.fillRect(0, 0, 512, 512);
  const sheen = g.createLinearGradient(0, 0, 512, 0);
  sheen.addColorStop(0, "rgba(0,0,0,.18)"); sheen.addColorStop(0.5, "rgba(255,255,255,.08)"); sheen.addColorStop(1, "rgba(0,0,0,.18)");
  g.fillStyle = sheen; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(255,255,255,.035)"; for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 512, 2);
  const under = cfg.pattern === "half" && !side ? (back ? cfg.shirt2 : cfg.shirt) : cfg.shirt;
  const ink = inkOn(under);
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  const num = String(cfg.number);
  if (back) {
    const nm = name.trim().split(/\s+/).pop()?.toUpperCase().slice(0, 11) ?? "";
    // name and number get a solid outline in the opposite tone, so they read on stripes and hoops too
    const line = ink === "#FFFFFF" ? "rgba(0,0,0,.75)" : "rgba(255,255,255,.8)";
    if (nm) { g.font = `900 ${nm.length > 8 ? 58 : 70}px Inter, Arial, sans-serif`; g.lineWidth = 14; g.strokeStyle = line; g.strokeText(nm, 256, 108); g.fillStyle = ink; g.fillText(nm, 256, 108); }
    g.font = "900 250px Inter, Arial, sans-serif"; g.lineWidth = 20; g.strokeStyle = line; g.strokeText(num, 256, 300); g.fillStyle = ink; g.fillText(num, 256, 300);
  } else if (!side) {
    g.font = "900 76px Inter, Arial, sans-serif"; g.fillStyle = ink; g.fillText(num, 380, 150);
    g.beginPath(); g.arc(132, 150, 34, 0, Math.PI * 2); g.fillStyle = cfg.shirt2.toLowerCase() === under.toLowerCase() ? ink : cfg.shirt2; g.fill();
    g.beginPath(); g.arc(132, 150, 22, 0, Math.PI * 2); g.fillStyle = under; g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function captainTex(T: Three) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#F2C200"; g.fillRect(0, 0, 128, 64);
  g.fillStyle = "#111"; g.font = "900 48px Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("C", 64, 34);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}

function makeBall(T: Three, keep: <X extends { dispose: () => void }>(x: X) => X) {
  // a low-poly ball: faceted, dark panels on some faces, to match the blocky player
  const geo = keep(new T.IcosahedronGeometry(0.19, 1).toNonIndexed());
  const n = geo.getAttribute("position").count, colors = new Float32Array(n * 3);
  const dark = new Set([0, 5, 9, 14, 19, 22, 27, 31, 36, 40, 45, 49, 54, 58, 63, 67, 72, 76]);
  for (let f = 0; f < n / 3; f++) for (let v = 0; v < 3; v++) colors.set(dark.has(f) ? [0.06, 0.06, 0.06] : [0.95, 0.95, 0.95], (f * 3 + v) * 3);
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  const b = new T.Mesh(geo, keep(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4 })));
  b.castShadow = true;
  return b;
}

// hair blocks on the head (centre 0,0,0, unscaled size .78 × .74 × .72): x, y, z, w, h, d
const HAIR3D: Record<AvatarCfg["hair"], [number, number, number, number, number, number][]> = {
  none: [],
  buzz: [[0, 0.38, -0.02, 0.8, 0.08, 0.74]],
  short: [[0, 0.42, -0.03, 0.84, 0.16, 0.78], [-0.41, 0.2, -0.1, 0.07, 0.34, 0.56], [0.41, 0.2, -0.1, 0.07, 0.34, 0.56], [0, 0.12, -0.38, 0.84, 0.5, 0.09], [0.12, 0.36, 0.34, 0.4, 0.1, 0.1]],
  curly: [[0, 0.46, 0, 0.9, 0.22, 0.84], [-0.44, 0.24, -0.06, 0.12, 0.36, 0.7], [0.44, 0.24, -0.06, 0.12, 0.36, 0.7], [0, 0.1, -0.4, 0.88, 0.56, 0.12], [-0.22, 0.6, 0.12, 0.22, 0.12, 0.22], [0.2, 0.6, -0.14, 0.22, 0.12, 0.22], [0.05, 0.58, 0.3, 0.2, 0.1, 0.16]],
  long: [[0, 0.43, -0.02, 0.86, 0.16, 0.8], [-0.43, 0.0, -0.08, 0.1, 0.86, 0.6], [0.43, 0.0, -0.08, 0.1, 0.86, 0.6], [0, -0.05, -0.41, 0.86, 0.96, 0.1]],
  mohawk: [[0, 0.52, -0.04, 0.18, 0.34, 0.74], [-0.38, 0.22, -0.06, 0.04, 0.2, 0.5], [0.38, 0.22, -0.06, 0.04, 0.2, 0.5]],
  afro: [[0, 0.52, -0.04, 1.06, 0.42, 0.98], [-0.5, 0.18, -0.06, 0.18, 0.5, 0.86], [0.5, 0.18, -0.06, 0.18, 0.5, 0.86], [0, 0.14, -0.48, 1.06, 0.62, 0.16]],
};
