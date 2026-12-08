"use client";
import { useEffect, useState } from "react";
import { BT } from "../ui";
import { Burst } from "./Burst";
import { CountUp } from "./CountUp";

const SHIELD: Record<string, [string, number]> = { fire: ["fire", 0], neon: ["fire", 62], electric: ["fire", 195], graphite: ["graphite", 0], platinum: ["chrome", 0] };

/** Plays once per key (stored on this phone), then stays out of the way. */
function useOnce(key: string, enabled = true) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* private mode: show anyway */ }
    const t = setTimeout(() => setShow(true), 0);
    return () => clearTimeout(t);
  }, [key, enabled]);
  return [show, setShow] as const;
}

function Overlay({ onClose, ms, children, label }: { onClose: () => void; ms: number; children: React.ReactNode; label: string }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setOut(true), ms), b = setTimeout(onClose, ms + 350);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [ms, onClose]);
  return (
    <div className={`moment${out ? " out" : ""}`} role="dialog" aria-label={label} onClick={() => { setOut(true); setTimeout(onClose, 300); }}>
      {children}
      <span className="tap">Tap to continue</span>
    </div>
  );
}

/** Matchday intro: crests rush in from both sides when you check in. */
export function MatchdayIntro({ game, home, away, homeTag, awayTag, mode, court, play }: {
  game: string; home: string; away: string; homeTag: string; awayTag: string; mode: string; court: string; play: boolean;
}) {
  const [show, setShow] = useOnce(`venze:intro:${game}`, play);
  if (!show) return null;
  return (
    <Overlay onClose={() => setShow(false)} ms={3200} label="Matchday">
      <div className="lines" />
      <div className="t12 b acc slam" style={{ letterSpacing: 4, animationDelay: "0.1s" }}>CHECKED IN · {mode.toUpperCase()}</div>
      <div className="slam" style={{ animationDelay: "0.25s", marginTop: 10 }}><BT size={64}>MATCHDAY</BT></div>
      <div className="row g12 mt24" style={{ justifyContent: "center", alignItems: "center" }}>
        <div className="stack from-left" style={{ alignItems: "center", gap: 8, animationDelay: "0.6s" }}><span className="crest" style={{ width: 84, height: 84, fontSize: 30 }}>{homeTag}</span><span className="b t14">{home}</span></div>
        <span className="h gradtext slam" style={{ fontSize: 44, animationDelay: "0.9s" }}>VS</span>
        <div className="stack from-right" style={{ alignItems: "center", gap: 8, animationDelay: "0.6s" }}><span className="crest alt" style={{ width: 84, height: 84, fontSize: 30 }}>{awayTag}</span><span className="b t14">{away}</span></div>
      </div>
      <div className="t13 mut mt24 slam" style={{ animationDelay: "1.2s" }}>{court} · play fair, report true</div>
    </Overlay>
  );
}

/** Final whistle: the score slams in and your points count up. */
export function ResultMoment({ game, home, away, homeScore, awayScore, points, banked, won, play }: {
  game: string; home: string; away: string; homeScore: number; awayScore: number; points: number; banked: boolean; won: boolean | null; play: boolean;
}) {
  const [show, setShow] = useOnce(`venze:result:${game}`, play);
  if (!show) return null;
  return (
    <Overlay onClose={() => setShow(false)} ms={3600} label="Final score">
      <div className="rays" />
      <div className="t12 b acc slam" style={{ letterSpacing: 4 }}>{won === null ? "DRAW" : won ? "VICTORY" : "FULL TIME"}</div>
      <div className="row g12 mt12" style={{ alignItems: "center" }}>
        <span className="b t15 from-left" style={{ animationDelay: ".2s" }}>{home}</span>
        <span className="score gradtext slam" style={{ fontSize: 96, animationDelay: ".35s" }}>{homeScore}–{awayScore}</span>
        <span className="b t15 from-right" style={{ animationDelay: ".2s" }}>{away}</span>
      </div>
      <div className="pop" style={{ position: "relative", marginTop: 18, animationDelay: ".9s" }}>
        <Burst count={20} />
        <span className="h gradtext" style={{ fontSize: 46 }}><CountUp to={points || (banked ? 25 : 0)} prefix="+" ms={1100} /> PTS</span>
      </div>
      <p className="t13 mut mt8 slam" style={{ animationDelay: "1.3s" }}>{points > 0 ? (banked ? "Plus +25 banked for playing" : "Points are in") : banked ? "Banked for playing · redeem every 3 games" : "This game didn't count for points"}</p>
    </Overlay>
  );
}

/** Level up: the tier shield pops in, rays spin, the new level counts up. Fires by itself after a level-up. */
export function LevelUpMoment({ id, level, tier, tierName, newTier, onSeen }: {
  id: number; level: number; tier: string; tierName: string; newTier: boolean; onSeen: (id: number) => Promise<void>;
}) {
  const [show, setShow] = useOnce(`venze:levelup:${id}`);
  const [file, hue] = SHIELD[tier] ?? SHIELD.fire;
  if (!show) return null;
  return (
    <Overlay onClose={() => { setShow(false); void onSeen(id); }} ms={4200} label="Level up">
      <div className="rays" />
      <div className="pop" style={{ position: "relative" }}>
        <Burst count={26} />
        <img src={`/brand/shield-${file}.png`} alt="" style={{ width: 260, filter: `hue-rotate(${hue}deg) drop-shadow(0 0 40px rgba(var(--rgb),.6))` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: "42%" }}>
          <BT size={36}>LEVEL UP</BT>
          <div className="num gradtext" style={{ fontSize: 76, lineHeight: 1 }}><CountUp to={level} from={Math.max(0, level - 1)} ms={700} /></div>
        </div>
      </div>
      <div className="h mt12 slam" style={{ fontSize: 28, animationDelay: ".8s" }}>{newTier ? `${tierName} tier unlocked` : `Level ${level}`}</div>
      {newTier && <p className="t14 mut mt8 slam" style={{ animationDelay: "1s" }}>The app takes your new colours. New modes are open.</p>}
    </Overlay>
  );
}
