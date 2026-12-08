/** The level ring from the design: tier gradient around the level number. */
export function Ring({ pct, size = 196, stroke = 12, children }: { pct: number; size?: number; stroke?: number; children: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--a2)" /><stop offset="1" stopColor="var(--a)" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#rg)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.01, Math.min(1, pct / 100)))} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ filter: "drop-shadow(0 0 10px rgba(var(--rgb),.8))" }} />
      </svg>
      <div className="center" style={{ position: "relative" }}>{children}</div>
    </div>
  );
}
