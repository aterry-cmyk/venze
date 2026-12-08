"use client";
import { useSyncExternalStore } from "react";
const tick = (cb: () => void) => { const i = setInterval(cb, 1000); return () => clearInterval(i); };
const nowSec = () => Math.floor(Date.now() / 1000);
/** Days · hours · minutes · seconds to a moment; renders nothing until the browser takes over. */
export function Countdown({ to, done = "Kick-off" }: { to: string; done?: string }) {
  const now = useSyncExternalStore(tick, nowSec, () => 0);
  if (!now) return <div className="cd" aria-hidden />;
  const left = Math.max(0, Math.floor(new Date(to).getTime() / 1000) - now);
  if (left === 0) return <div className="cd"><span className="cd-done">{done}</span></div>;
  const parts: [number, string][] = [[Math.floor(left / 86400), "Days"], [Math.floor(left / 3600) % 24, "Hrs"], [Math.floor(left / 60) % 60, "Min"], [left % 60, "Sec"]];
  return (
    <div className="cd" role="timer" aria-label={`${parts[0][0]} days ${parts[1][0]} hours ${parts[2][0]} minutes`}>
      {parts.map(([n, l]) => <div key={l}><b>{String(n).padStart(2, "0")}</b><small>{l}</small></div>)}
    </div>
  );
}
