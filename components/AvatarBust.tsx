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
        <rect x="25" y="44" width="14" height="5" rx="2" fill={cfg.shirt2} /><rect x="27" y="44" width="10" height="3.4" rx="1.5" fill={cfg.skin} />
        <text x="32" y="62" textAnchor="middle" fontFamily="Inter,Arial,sans-serif" fontWeight="900" fontSize="11" fill={inkOn(cfg.shirt)} opacity=".95">{cfg.number}</text>
        {/* neck and head (a block) */}
        <rect x="27" y="38" width="10" height="8" fill={cfg.skin} />
        <rect x="18" y="14" width="28" height="27" rx="3" fill={cfg.skin} />
        <rect x="18" y="14" width="28" height="27" rx="3" fill={`url(#${id}sh)`} />
        {/* ears, eyes (white + iris), brows, nose, mouth by expression, facial hair */}
        <rect x="16" y="25" width="3" height="7" rx="1" fill={cfg.skin} /><rect x="45" y="25" width="3" height="7" rx="1" fill={cfg.skin} />
        <rect x="23" y="24.5" width="6" height="5.5" rx="1.4" fill="#fff" /><rect x="35" y="24.5" width="6" height="5.5" rx="1.4" fill="#fff" />
        <rect x="25" y="25.3" width="3" height="4" rx="1" fill={cfg.eyes} /><rect x="36" y="25.3" width="3" height="4" rx="1" fill={cfg.eyes} />
        <rect x="23" y="21.5" width="6.5" height="1.8" rx=".8" fill={cfg.hairColor} transform={`rotate(${cfg.face === "focused" ? 12 : cfg.face === "serious" ? 4 : -4} 26 22.4)`} />
        <rect x="34.5" y="21.5" width="6.5" height="1.8" rx=".8" fill={cfg.hairColor} transform={`rotate(${cfg.face === "focused" ? -12 : cfg.face === "serious" ? -4 : 4} 38 22.4)`} />
        <rect x="30.5" y="29" width="3" height="3.4" rx="1" fill="#000" opacity=".12" />
        {cfg.face === "grin" ? <><rect x="27" y="33.4" width="10" height="4" rx="1.6" fill="#141414" /><rect x="28" y="33.8" width="8" height="1.4" rx=".6" fill="#fff" /></>
          : cfg.face === "smile" ? <path d="M27 34 Q32 37.6 37 34" stroke="#141414" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          : <rect x={cfg.face === "focused" ? 29 : 27.5} y="34.2" width={cfg.face === "focused" ? 6 : 9} height="1.8" rx=".9" fill="#141414" />}
        {(cfg.beard === "moustache" || cfg.beard === "goatee" || cfg.beard === "full") && <rect x="27" y="31.6" width="10" height="1.8" rx=".8" fill={cfg.hairColor} />}
        {cfg.beard === "goatee" && <rect x="29.5" y="37" width="5" height="4" rx="1.2" fill={cfg.hairColor} />}
        {(cfg.beard === "full" || cfg.beard === "stubble") && <path d="M18 31 L18 38 Q18 41 21 41 L43 41 Q46 41 46 38 L46 31 L44 31 L44 37 Q32 40 20 37 L20 31 Z" fill={cfg.hairColor} opacity={cfg.beard === "stubble" ? 0.4 : 1} />}
        {/* hair */}
        {hair.map((r, i) => <rect key={i} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx={r[4] ?? 1.5} fill={cfg.hairColor} />)}
        {cfg.headband && <rect x="17" y="17" width="30" height="3.4" rx="1" fill={cfg.headband} />}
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
