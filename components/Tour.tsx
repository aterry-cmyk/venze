"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BT } from "./ui";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";

const TIERS = [["graphite", "Graphite", "0–25"], ["neon", "Neon", "25–50"], ["blue", "Electric", "50–75"], ["fire", "Fire", "75–100"], ["chrome", "Platinum", "Liga"]];

const SLIDES = [
  { key: "courts", kicker: "01 · Canchas", title: "TU CANCHA, CERCA.", body: "En Cerca ves las canchas de tu distrito: las pagadas con su precio por hora y las losas gratis. ¿Falta una? Agrégala.",
    art: () => (
      <div className="tour-map">
        <span className="tour-radius" /><span className="tour-radius r2" />
        <span className="tour-pin"><Icon name="pin" size={34} /></span>
        <span className="tour-toast">S/ 120 por hora · 7 vs 7</span>
      </div>
    ) },
  { key: "organize", kicker: "02 · Organiza", title: "ARMA LA PICHANGA.", body: "Elige cancha y hora. Venze divide el costo entre todos y muestra tu Yape. Compártela por WhatsApp y la gente se apunta sola.",
    art: () => (
      <div className="tour-points">
        {[["CANCHA", "S/ 150"], ["JUGADORES", "10"], ["C/U", "S/ 15"]].map(([l, v], i) => (
          <div key={l} className="tour-chip" style={{ animationDelay: `${0.15 + i * 0.18}s` }}><span className="h gradtext">{v}</span><small>{l}</small></div>
        ))}
      </div>
    ) },
  { key: "checkin", kicker: "03 · Check-in", title: "DEMUESTRA QUE FUISTE.", body: "Haz check-in al llegar a la cancha. Tu celular mide la distancia una sola vez; nunca guardamos dónde estás. Si faltas, baja tu confiabilidad.",
    art: () => (
      <div className="tour-map">
        <span className="tour-radius" /><span className="tour-radius r2" />
        <span className="tour-pin"><Icon name="check" size={34} /></span>
        <span className="tour-toast">Check-in listo · a 12 m de la cancha</span>
      </div>
    ) },
  { key: "vote", kicker: "04 · Votación", title: "LA MAYORÍA DECIDE.", body: "Al final, los que estuvieron en la cancha votan quién ganó y el MVP. Cuenta lo que dice la mitad o más. Sin capitanes, sin peleas.",
    art: () => (
      <div className="tour-confirm">
        <div className="row g12 tour-caps"><span className="crest" style={{ width: 56, height: 56, fontSize: 18 }}>A</span><span className="crest alt" style={{ width: 56, height: 56, fontSize: 18 }}>B</span></div>
        <div className="row g8 tour-reports"><span className="chip on">A ✓</span><span className="chip on">A ✓</span><span className="chip on">A ✓</span></div>
        <div className="tour-stamp h">GANA A</div>
      </div>
    ) },
  { key: "tiers", kicker: "05 · Sube de nivel", title: "SUMA Y SUBE.", body: "+25 por jugar, +25 si ganas, +50 si te votan MVP. Tus goles en video cuentan en tu perfil. Cada nivel cambia el color de tu tarjeta.",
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
  const finish = async () => { await onDone(); router.push("/feed", { transitionTypes: TAB }); };
  const last = i === SLIDES.length - 1;
  return (
    <div className="tour">
      <div className="tour-top">
        <span className="t12 b mut">{first ? "BIENVENIDO A VENZE" : "CÓMO FUNCIONA VENZE"}</span>
        <button className="t14 b mut" onClick={finish}>Saltar</button>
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
        <div className="tour-dots">{SLIDES.map((s, k) => <button key={s.key} aria-label={`Tarjeta ${k + 1}`} className={k === i ? "on" : ""} onClick={() => go(k)} />)}</div>
        <button className="btn pri" onClick={() => (last ? finish() : go(i + 1))}>{last ? "A jugar" : "Siguiente"}</button>
      </div>
    </div>
  );
}
