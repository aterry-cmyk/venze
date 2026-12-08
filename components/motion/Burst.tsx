/** Particles that fly out from the centre once (confetti, sparks). Pure CSS, positions are fixed per index. */
export function Burst({ count = 18, className = "" }: { count?: number; className?: string }) {
  return (
    <span className={`burst ${className}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const a = (360 / count) * i + (i % 2 ? 9 : -6);
        const d = 70 + ((i * 37) % 60);
        return <i key={i} style={{ "--a": `${a}deg`, "--d": `${d}px`, "--s": `${0.6 + ((i * 13) % 7) / 10}` } as React.CSSProperties} />;
      })}
    </span>
  );
}
