/** The Venze mark: a heavy lime V split by a dark slash, from the brand concepts. */
export function Logo({ size = 48, className, title = "Venze" }: { size?: number; className?: string; title?: string }) {
  // each copy gets its own gradient id: a shared id breaks when the first copy sits in a hidden element (the intro)
  const id = `vz-lime-${size}-${(className ?? "x").replace(/[^a-z0-9-]/gi, "")}`;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 120 100" role="img" aria-label={title}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2FF9E" /><stop offset=".35" stopColor="#D4FF3A" /><stop offset="1" stopColor="#8FCC00" />
        </linearGradient>
      </defs>
      <path d="M4 6h30l26 58 26-58h30L72 96H48z" fill={`url(#${id})`} />
      <path d="M86 6h30L84 74 70 66z" fill="#050605" opacity=".9" />
      <path d="M90 6h22L82 66l-6-4z" fill={`url(#${id})`} />
    </svg>
  );
}

/** "VENZE" in the heavy italic wordmark, lime. */
export function Wordmark({ size = 30, className }: { size?: number; className?: string }) {
  return <span className={`wordmark${className ? ` ${className}` : ""}`} style={{ fontSize: size }}>VENZE</span>;
}
