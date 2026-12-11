"use client";
import { useEffect, useRef, useState } from "react";
import { Logo, Wordmark } from "@/components/Logo";
import { useT } from "@/components/I18n";

/**
 * The opening sequence, like a video game's title screen. Once per browser session.
 * A short cinematic clip (stadium at night, floodlights, pyro) plays full screen; near its end
 * the Venze mark and wordmark slam in over it and "Toca para jugar" blinks. Tap and the title
 * punches through into the app. If the clip can't play (data saver, slow network) the title
 * shows straight away over the dark. An inline script (lib/intro.ts) decides before the first
 * paint. Off for reduced motion.
 */
const INTRO_VIDEO = "/intro/venze-intro.mp4";
const INTRO_POSTER = "/intro/venze-intro.jpg";
const TITLE_AT = 3.1; // seconds into the clip
const AUTO_AFTER = 3.0; // seconds after the title before moving on by itself

export function Intro() {
  const [done, setDone] = useState(false);
  const [phase, setPhase] = useState<"play" | "title" | "out">("play");
  const video = useRef<HTMLVideoElement>(null);
  const t = useT();

  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-intro") !== "1") return;
    let stopped = false, titled = false, leaving = false;
    const timers: number[] = [];
    const leave = () => {
      if (leaving || stopped) return;
      leaving = true; setPhase("out");
      timers.push(window.setTimeout(() => { root.removeAttribute("data-intro"); setDone(true); }, 650));
    };
    const showTitle = () => {
      if (titled || stopped) return;
      titled = true; setPhase("title");
      try { navigator.vibrate?.([25, 30, 50]); } catch { /* some phones refuse before a tap */ }
      timers.push(window.setTimeout(leave, AUTO_AFTER * 1000));
    };
    const v = video.current;
    if (v) {
      const onTime = () => { if (v.currentTime >= TITLE_AT) showTitle(); };
      v.addEventListener("timeupdate", onTime);
      v.addEventListener("ended", showTitle);
      v.addEventListener("error", showTitle);
      // the clip is only fetched when the intro actually plays, never for returning visitors
      v.src = v.canPlayType('video/mp4; codecs="avc1.64001F"') ? INTRO_VIDEO : INTRO_VIDEO.replace(".mp4", ".webm");
      v.play().catch(showTitle);
    } else showTitle();
    // if the clip hasn't started after 1.5 s (slow network), go straight to the title
    timers.push(window.setTimeout(() => { if (!v || v.currentTime < 0.05) showTitle(); }, 1500));
    // a tap skips the clip to the title; a tap on the title starts the app
    const tap = () => (titled ? leave() : showTitle());
    window.addEventListener("pointerdown", tap);
    window.addEventListener("keydown", tap);
    // cleanup stops this run only; the attribute stays, so a re-run (React dev double effects) plays it again
    return () => {
      stopped = true; timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", tap); window.removeEventListener("keydown", tap);
    };
  }, []);

  if (done) return null;
  return (
    <div className={`intro ph-${phase}`} aria-hidden>
      <video ref={video} className="ix-video" poster={INTRO_POSTER} muted playsInline preload="none" />
      <div className="ix-shade" />
      <div className="ix-title">
        <Logo size={96} className="ix-mark" />
        <div className="ix-word"><span><Wordmark size={96} className="ix-wm" /></span></div>
        <div className="ix-tag">{t("Juega. Graba. Compite.")}</div>
      </div>
      <div className="ix-start"><span>{t("Toca para jugar")}</span></div>
      <div className="ix-bars" />
      <div className="ix-flash" />
    </div>
  );
}

const GLYPHS = "0123456789VENZE+×/<>#%".split("");
/** Text that decodes from random glyphs into the real words, left to right. */
export function Decode({ text, on = true, ms = 650, className = "dec" }: { text: string; on?: boolean; ms?: number; className?: string }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!on) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      const fixed = Math.floor(p * text.length);
      setShown(text.split("").map((ch, i) => i < fixed || ch === " " ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(""));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, text, ms]);
  return <span className={className}>{shown || " "}</span>;
}
