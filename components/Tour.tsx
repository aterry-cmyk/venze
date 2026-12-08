"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BT } from "./ui";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";

const TIERS = [["graphite", "Graphite", "0–25"], ["neon", "Neon", "25–50"], ["blue", "Electric", "50–75"], ["fire", "Fire", "75–100"], ["chrome", "Platinum", "League"]];

const SLIDES = [
  { key: "points", kicker: "01 · Points", title: "REAL GAMES. REAL POINTS.", body: "Every ranked game counts. Win +100. Draw +25. And +25 just for showing up, win or lose.",
    art: () => (
      <div className="tour-points">
        {[["WIN", "+100"], ["DRAW", "+25"], ["PLAYED", "+25"]].map(([l, v], i) => (
          <div key={l} className="tour-chip" style={{ animationDelay: `${0.15 + i * 0.18}s` }}><span className="h gradtext">{v}</span><small>{l}</small></div>
        ))}
      </div>
    ) },
  { key: "checkin", kicker: "02 · Check in", title: "PROVE YOU WERE THERE.", body: "Ranked games only count for players who check in at the court. Your phone checks the distance once. We never store where you are.",
    art: () => (
      <div className="tour-map">
        <span className="tour-radius" /><span className="tour-radius r2" />
        <span className="tour-pin"><Icon name="pin" size={34} /></span>
        <span className="tour-toast">Checked in · 12 m from the court</span>
      </div>
    ) },
  { key: "confirm", kicker: "03 · Fair score", title: "TWO CAPTAINS CONFIRM.", body: "Both captains report the score. If they match, points land. If not, it goes to review, and false reports cost fair-play points.",
    art: () => (
      <div className="tour-confirm">
        <div className="row g12 tour-caps"><span className="crest" style={{ width: 56, height: 56, fontSize: 18 }}>NS</span><span className="crest alt" style={{ width: 56, height: 56, fontSize: 18 }}>NB</span></div>
        <div className="row g8 tour-reports"><span className="chip on">2–1 ✓</span><span className="chip on">2–1 ✓</span></div>
        <div className="tour-stamp h">CONFIRMED</div>
      </div>
    ) },
  { key: "crews", kicker: "04 · Crews", title: "TAKE THE MAP.", body: "Join a crew. Win ranked crew games at a court and your crew takes that zone. Others can take it back, so defend it.",
    art: () => (
      <svg className="tour-zones" viewBox="0 0 300 180" aria-hidden>
        <path className="z z1" d="M20 30 L140 18 L150 100 L30 120 Z" />
        <path className="z z2" d="M150 100 L140 18 L270 26 L280 110 Z" />
        <path className="z z3" d="M30 120 L150 100 L280 110 L260 165 L40 168 Z" />
        <text x="62" y="78" className="zt">NS · 64%</text><text x="185" y="70" className="zt dim">NB · 36%</text>
      </svg>
    ) },
  { key: "tiers", kicker: "05 · Level up", title: "CLIMB THE TIERS.", body: "Points raise your level. Every tier changes the app's colours and unlocks new modes. Film skill goals for bonus points or +1 level.",
    art: () => (
      <div className="tour-tiers">
        {TIERS.map(([f, n, r], i) => (
          <div key={f} className="tour-tier" style={{ animationDelay: `${0.1 + i * 0.12}s` }}>
            <img src={`/brand/tier-${f}.png`} alt="" /><b>{n}</b><small>{r}</small>
          </div>
        ))}
      </div>
    ) },
];

/** "How Venze works": five swipeable cards with live illustrations. */
export function Tour({ first, onDone }: { first: boolean; onDone: () => Promise<void> }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setI(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);
  const go = (k: number) => track.current?.scrollTo({ left: k * track.current.clientWidth, behavior: "smooth" });
  const finish = async () => { await onDone(); router.push("/play", { transitionTypes: TAB }); };
  const last = i === SLIDES.length - 1;
  return (
    <div className="tour">
      <div className="tour-top">
        <span className="t12 b mut">{first ? "WELCOME TO VENZE" : "HOW VENZE WORKS"}</span>
        <button className="t14 b mut" onClick={finish}>Skip</button>
      </div>
      <div className="tour-track" ref={track}>
        {SLIDES.map((s, k) => (
          <section key={s.key} className={`tour-slide${k === i ? " on" : ""}`} aria-hidden={k !== i}>
            <div className="tour-art">{k === i && s.art()}</div>
            <div className="t12 b acc tour-kicker">{s.kicker}</div>
            <div className="tour-title"><BT size={36}>{s.title}</BT></div>
            <p className="t15 mut tour-body">{s.body}</p>
          </section>
        ))}
      </div>
      <div className="tour-foot">
        <div className="tour-dots">{SLIDES.map((s, k) => <button key={s.key} aria-label={`Card ${k + 1}`} className={k === i ? "on" : ""} onClick={() => go(k)} />)}</div>
        <button className="btn pri" onClick={() => (last ? finish() : go(i + 1))}>{last ? "Let's play" : "Next"}</button>
      </div>
    </div>
  );
}
