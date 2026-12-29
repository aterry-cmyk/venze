import type { AvatarCfg } from "@/lib/avatar";
import { inkOn } from "@/lib/avatar";

/** The block avatar as a small drawing (head and shoulders), for lists, the feed and profile headers.
 *  Same choices as the 3D builder, so it always matches. */
export function AvatarBust({ cfg, size = 40, title }: { cfg: AvatarCfg; size?: number; title?: string }) {
  const id = `ab${Math.abs(hash(JSON.stringify(cfg)))}`;
  const hair = HAIR[cfg.hair];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title ?? ""} style={{ display: "block" }}>
      <defs>
        <clipPath id={`${id}c`}><rect x="0" y="0" width="64" height="64" rx="14" /></clipPath>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1b1f24" /><stop offset="1" stopColor="#0b0d10" /></linearGradient>
        <linearGradient id={`${id}sh`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".18" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="64" height="64" fill={`url(#${id}bg)`} />
        {/* shirt and pattern */}
        <rect x="6" y="44" width="52" height="24" rx="4" fill={cfg.shirt} />
        {cfg.pattern === "stripes" && [12, 22, 32, 42, 52].map((x) => <rect key={x} x={x - 2.5} y="44" width="5" height="24" fill={cfg.shirt2} />)}
        {cfg.pattern === "hoops" && <><rect x="6" y="50" width="52" height="5" fill={cfg.shirt2} /><rect x="6" y="60" width="52" height="5" fill={cfg.shirt2} /></>}
        {cfg.pattern === "half" && <rect x="32" y="44" width="26" height="24" fill={cfg.shirt2} />}
        {cfg.pattern === "sash" && <polygon points="10,44 20,44 54,68 44,68" fill={cfg.shirt2} />}
        {cfg.pattern === "sleeves" && <><rect x="6" y="44" width="9" height="24" fill={cfg.shirt2} /><rect x="49" y="44" width="9" height="24" fill={cfg.shirt2} /></>}
        <rect x="26" y="44" width="12" height="4" fill={cfg.skin} />
        <text x="32" y="62" textAnchor="middle" fontFamily="Inter,Arial,sans-serif" fontWeight="900" fontSize="11" fill={inkOn(cfg.pattern === "half" ? cfg.shirt : cfg.shirt)} opacity=".95">{cfg.number}</text>
        {/* neck and head (a block) */}
        <rect x="27" y="38" width="10" height="8" fill={cfg.skin} />
        <rect x="18" y="14" width="28" height="27" rx="3" fill={cfg.skin} />
        <rect x="18" y="14" width="28" height="27" rx="3" fill={`url(#${id}sh)`} />
        {/* face */}
        <rect x="24" y="25" width="4" height="5" rx="1" fill="#141414" />
        <rect x="36" y="25" width="4" height="5" rx="1" fill="#141414" />
        <rect x="27" y="34" width="10" height="2.4" rx="1.2" fill="#141414" opacity=".75" />
        {/* hair */}
        {hair.map((r, i) => <rect key={i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx={r[4] ?? 1.5} fill={cfg.hairColor} />)}
      </g>
    </svg>
  );
}

// hair blocks: x, y, w, h, radius
const HAIR: Record<AvatarCfg["hair"], [number, number, number, number, number?][]> = {
  none: [],
  buzz: [[18, 13, 28, 5]],
  short: [[17, 11, 30, 8], [17, 15, 4, 8], [43, 15, 4, 8]],
  curly: [[16, 9, 32, 10, 5], [15, 14, 6, 10, 3], [43, 14, 6, 10, 3], [22, 7, 8, 5, 3], [34, 7, 8, 5, 3]],
  long: [[16, 10, 32, 9], [15, 15, 6, 24], [43, 15, 6, 24]],
  mohawk: [[28, 5, 8, 12]],
  afro: [[12, 4, 40, 15, 7], [12, 12, 8, 16, 4], [44, 12, 8, 16, 4]],
};

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
