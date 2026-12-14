/** The Venze logo: the split V mark and the wide italic VENZE wordmark, redrawn from the brand artwork with
 *  straight edges, level horizontals, exactly parallel strokes and sharp corners (only the two flares of the V curve).
 *  Vector paths, so they stay sharp at any size. */
export const MARK = { w: 792, h: 460, d: "M270.4 453.5L516.7 126.6L511.5 110.5L455.4 98.2Q633.2 40.4 785.5 9.7Q719.6 56.4 695.3 88.7L420.4 453.5L270.4 453.5ZM228.6 442.5L96.8 111.4Q79.4 67.5 6.8 7.1Q139.2 43.2 300.8 96.1L240.0 112.1L322.1 318.4L228.6 442.5Z" };
export const WORD = { w: 1584, h: 300, d: "M4.0 292.5L35.3 8.4L126.6 8.4L102.7 226.0L276.4 7.8L376.7 7.8L150.0 292.5ZM1217.2 292.3L1328.3 49.0L1579.8 49.0L1554.0 105.5L1381.8 105.5L1370.1 144.7L1511.7 144.7L1488.6 195.4L1346.5 195.4L1328.6 234.7L1501.0 234.7L1474.7 292.3ZM279.7 291.4L390.2 49.4L650.5 49.4L625.0 105.1L453.2 105.1L435.0 144.9L578.5 144.9L549.3 194.5L412.0 194.5L393.6 234.7L566.8 234.7L540.9 291.4ZM584.5 290.4L694.4 49.7L791.6 49.7L836.6 203.4L906.9 49.5L988.5 49.5L878.8 289.8L782.9 289.8L737.5 134.6L666.3 290.4ZM922.4 291.0L947.3 236.5L1145.4 105.8L1004.5 105.8L1030.2 49.5L1285.8 49.5L1261.2 103.4L1062.0 234.9L1207.3 234.9L1181.7 291.0Z" };

/** The V mark in lime. Each copy gets its own gradient id: a shared id breaks when the first copy sits in a hidden element (the intro). */
export function Logo({ size = 48, className, title = "Venze" }: { size?: number; className?: string; title?: string }) {
  const id = `vz-mark-${size}-${(className ?? "x").replace(/[^a-z0-9-]/gi, "")}`;
  return (
    <svg className={className} width={size} height={Math.round((size * MARK.h) / MARK.w)} viewBox={`0 0 ${MARK.w} ${MARK.h}`} role="img" aria-label={title}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9FF7A" /><stop offset=".45" stopColor="#D6FF29" /><stop offset="1" stopColor="#B8E600" />
        </linearGradient>
      </defs>
      <path d={MARK.d} fill={`url(#${id})`} />
    </svg>
  );
}

/** "VENZE" as drawn in the brand artwork. Its height follows the font size (CSS or `size`), so existing sizes keep working.
 *  tone: lime (brand screens) or silver (the app header). */
export function Wordmark({ size = 30, className, tone = "lime" }: { size?: number; className?: string; tone?: "lime" | "silver" }) {
  const id = `vz-word-${tone}-${size}-${(className ?? "x").replace(/[^a-z0-9-]/gi, "")}`;
  return (
    <svg className={`wordmark${className ? ` ${className}` : ""}`} style={{ fontSize: size }} viewBox={`0 0 ${WORD.w} ${WORD.h}`} role="img" aria-label="Venze">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {tone === "silver"
            ? <><stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#E4E7EC" /><stop offset="1" stopColor="#A9AFB8" /></>
            : <><stop offset="0" stopColor="#EEFF8A" /><stop offset=".5" stopColor="#D6FF29" /><stop offset="1" stopColor="#B4E000" /></>}
        </linearGradient>
      </defs>
      <path d={WORD.d} fill={`url(#${id})`} />
    </svg>
  );
}

/** Each tier's colours for the mark: top, middle, bottom of the gradient. */
export const TIER_INK: Record<string, [string, string, string]> = {
  rookie: ["#FFFFFF", "#D9DDE3", "#8E959F"],
  street: ["#EEFF8A", "#D6FF29", "#7FB800"],
  pro: ["#C9DCFF", "#4D8DFF", "#1D3D99"],
  elite: ["#FFD08A", "#FF5A1F", "#B32800"],
  legend: ["#FFF1B8", "#F5C542", "#9C6B00"],
  major: ["#FFE3F5", "#C7B5FF", "#6D5BD0"],
};

/** The V mark in a tier's colours (level chips, tier lists). */
export function TierMark({ tier, h = 16, className }: { tier: string; h?: number; className?: string }) {
  const [a, b, c] = TIER_INK[tier] ?? TIER_INK.street;
  const id = `vz-tm-${tier}-${h}`;
  return (
    <svg className={className} height={h} width={Math.round((h * MARK.w) / MARK.h)} viewBox={`0 0 ${MARK.w} ${MARK.h}`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs>
      <path d={MARK.d} fill={`url(#${id})`} />
    </svg>
  );
}

/** A tier's badge: the mark on a dark rounded tile lit in the tier colour. */
export function TierBadge({ tier, size = 56, className }: { tier: string; size?: number; className?: string }) {
  const [a, b, c] = TIER_INK[tier] ?? TIER_INK.street;
  const id = `vz-tb-${tier}-${size}`;
  const mw = 360, mh = (mw * MARK.h) / MARK.w;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <radialGradient id={`${id}-bg`} cx=".5" cy=".38" r=".75"><stop offset="0" stopColor={b} stopOpacity=".32" /><stop offset=".55" stopColor={b} stopOpacity=".06" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-m`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
        <filter id={`${id}-g`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect x="6" y="6" width="500" height="500" rx="112" fill="#0B0D11" />
      <rect x="6" y="6" width="500" height="500" rx="112" fill={`url(#${id}-bg)`} />
      <rect x="7.5" y="7.5" width="497" height="497" rx="110.5" fill="none" stroke={b} strokeOpacity=".45" strokeWidth="3" />
      <g transform={`translate(${(512 - mw) / 2} ${(512 - mh) / 2 + 8}) scale(${mw / MARK.w})`} filter={`url(#${id}-g)`}>
        <path d={MARK.d} fill={`url(#${id}-m)`} />
      </g>
    </svg>
  );
}
