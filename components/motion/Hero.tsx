"use client";
import { useEffect, useState } from "react";
import Link from "./Go";
import { useT } from "../I18n";
import { Icon } from "../Icon";
import { Distance } from "../Distance";

export type Slide = {
  key: string; href: string; kicker: string; title: string; sub?: string;
  plate: "stadium" | "tunnel" | "bokeh"; cta?: string; countdown?: string; live?: boolean;
  /** a floating cut-out on the right, and the giant halftone word behind the title */
  prop?: "ball" | "cleat" | "trophy"; ghost?: string;
  /** the full-bleed photo behind the card, and the glass badge in its corner (e.g. "5v5" / "Fútbol") */
  photo?: string; badge?: { big: string; small: string };
  /** "12 jugadores • 2.3 km" under the title (distance only if the player already allowed location) */
  meta?: { players: number; lat?: number | null; lng?: number | null; place?: string | null };
};

function useClock(ms = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0), t = setInterval(tick, ms);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [ms]);
  return now;
}
function left(iso: string, now: number, live: string) {
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - now) / 1000));
  if (s === 0) return live;
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d > 0 ? `${d}D ${String(h).padStart(2, "0")}H ${String(m).padStart(2, "0")}M` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
}

/** The moving banner at the top of Play: story-style slides with progress bars and a live countdown. */
export function Hero({ slides, every = 4500 }: { slides: Slide[]; every?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const now = useClock();
  const t = useT();
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setTimeout(() => setI((x) => (x + 1) % slides.length), every);
    return () => clearTimeout(t);
  }, [i, paused, slides.length, every]);
  const s = slides[i];
  return (
    <div className="hero" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
      <div className="hero-bars">
        {slides.map((x, k) => <button key={x.key} aria-label={t("Tarjeta {n}", { n: k + 1 })} onClick={() => setI(k)}><i className={k < i ? "full" : k === i ? (paused ? "run paused" : "run") : ""} style={{ animationDuration: `${every}ms` }} /></button>)}
      </div>
      <Link href={s.href} className="hero-slide hx" key={s.key}>
        <img className="hx-photo" src={s.photo ?? "/photos/live.jpg"} alt="" />
        <span className="hx-shade" />
        {s.badge && <span className="hx-badge"><b>{s.badge.big}</b><small>{s.badge.small}</small></span>}
        <div className="hx-body">
          <span className={`hx-kicker${s.live ? " live" : ""}`}>{s.live && <i />}{s.kicker}</span>
          <div className="hx-title">{s.title}</div>
          {s.meta ? (
            <div className="hx-sub"><Icon name="pin" size={15} /> {s.meta.players === 1 ? t("1 jugador") : t("{n} jugadores", { n: s.meta.players })} • <Distance lat={s.meta.lat} lng={s.meta.lng} fallback={s.meta.place} />
              {s.countdown && now != null && !s.live ? <> • <span className="hx-count">{left(s.countdown, now, t("LIVE"))}</span></> : null}</div>
          ) : <div className="hx-sub">{s.sub}{s.countdown && now != null ? <> · <span className="hx-count">{left(s.countdown, now, t("LIVE"))}</span></> : null}</div>}
          {s.cta && <span className="btn pri hx-cta">{s.cta}</span>}
        </div>
      </Link>
    </div>
  );
}
