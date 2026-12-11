/** A shockwave that rings out from the centre once: two rings in the tier colour. `delay` (seconds) matches a parent's entrance. */
export function Burst({ delay = 0, className = "" }: { delay?: number; className?: string }) {
  return (
    <span className={`burst ${className}`} style={{ "--delay": `${delay}s` } as React.CSSProperties} aria-hidden>
      <i /><i />
    </span>
  );
}
