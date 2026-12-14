"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BT } from "./ui";
import { Icon } from "./Icon";
import { TAB } from "./motion/links";
import { TierBadge } from "./Logo";
import { useT } from "./I18n";
import type { T } from "@/lib/i18n";

const TIERS = [["rookie", "Rookie", "1–10"], ["street", "Street", "11–20"], ["pro", "Pro", "21–30"], ["elite", "Elite", "31–40"], ["legend", "Legend", "41–50"], ["major", "Major", "2028"]];

const COUNTRY_NAMES = ["Perú", "Estados Unidos", "Colombia", "Brasil", "El Salvador"];

const SLIDES = [
  { key: "welcome", kicker: "Venze", title: "FÚTBOL CON TU GENTE.", body: "Encuentra canchas y partidos en tu ciudad, juega, vota al MVP y sube de nivel. Ya estamos en Perú, Estados Unidos, Colombia, Brasil y El Salvador.",
    art: (t: T) => (
      <div className="tour-points countries">
        {COUNTRY_NAMES.map((n, i) => (
          <div key={n} className="tour-chip" style={{ animationDelay: `${0.12 + i * 0.14}s` }}><span className="h gradtext">{["PE", "US", "CO", "BR", "SV"][i]}</span><small>{t(n)}</small></div>
        ))}
      </div>
    ) },
  { key: "courts", kicker: "01 · Canchas", title: "TU CANCHA, CERCA.", body: "En Partidos, el mapa te muestra las canchas de tu zona: las pagadas con su precio por hora y las públicas gratis. ¿Falta una? Agrégala.",
    art: (t: T) => (
      <div className="tour-map">
        <span className="tour-radius" /><span className="tour-radius r2" />
        <span className="tour-pin"><Icon name="pin" size={34} /></span>
        <span className="tour-toast">{t("Pagada · 7 vs 7 · con luz")}</span>
      </div>
    ) },
  { key: "organize", kicker: "02 · Organiza", title: "ARMA EL PARTIDO.", body: "Elige cancha y hora, y si es con pago o sin pago. Con pago, Venze divide la cancha entre todos y muestra cómo pagarte; sin pago, solo se juega. Compártelo por WhatsApp y la gente se apunta sola.",
    art: (t: T) => (
      <div className="tour-points">
        {[["CANCHA", "150"], ["JUGADORES", "10"], ["C/U", "15"]].map(([l, v], i) => (
          <div key={l} className="tour-chip" style={{ animationDelay: `${0.15 + i * 0.18}s` }}><span className="h gradtext">{v}</span><small>{t(l)}</small></div>
        ))}
      </div>
    ) },
  { key: "checkin", kicker: "03 · Check-in", title: "DEMUESTRA QUE FUISTE.", body: "Haz check-in al llegar a la cancha. Tu celular mide la distancia una sola vez; nunca guardamos dónde estás. Si faltas, baja tu confiabilidad.",
    art: (t: T) => (
      <div className="tour-map">
        <span className="tour-radius" /><span className="tour-radius r2" />
        <span className="tour-pin"><Icon name="check" size={34} /></span>
        <span className="tour-toast">{t("Check-in listo · a 12 m de la cancha")}</span>
      </div>
    ) },
  { key: "vote", kicker: "04 · Votación", title: "LA MAYORÍA DECIDE.", body: "Al final, los que estuvieron en la cancha votan quién ganó y el MVP. Cuenta lo que dice la mitad o más. Sin capitanes, sin peleas.",
    art: (t: T) => (
      <div className="tour-confirm">
        <div className="row g12 tour-caps"><span className="crest" style={{ width: 56, height: 56, fontSize: 18 }}>A</span><span className="crest alt" style={{ width: 56, height: 56, fontSize: 18 }}>B</span></div>
        <div className="row g8 tour-reports"><span className="chip on">A ✓</span><span className="chip on">A ✓</span><span className="chip on">A ✓</span></div>
        <div className="tour-stamp h">{t("GANA A")}</div>
      </div>
    ) },
  { key: "tiers", kicker: "05 · Sube de nivel", title: "SUMA Y SUBE.", body: "+30 por jugar, hasta +50 si ganas, +30 si te votan MVP. De Rookie a Legend en 50 niveles; Major abre la Major League Venze en 2028. Cada nivel cambia el color de tu tarjeta.",
    art: (t: T) => (
      <div className="tour-tiers">
        {TIERS.map(([f, n, r], i) => (
          <div key={f} className="tour-tier" style={{ animationDelay: `${0.1 + i * 0.12}s` }}>
            <TierBadge tier={f} size={44} /><b>{n}</b><small>{t(r)}</small>
          </div>
        ))}
      </div>
    ) },
];

/** "How Venze works": swipeable cards with live illustrations. The first time (a new player, before anything else)
 *  it can't be skipped and ends at `next`. */
export function Tour({ first, onDone, next }: { first: boolean; onDone: () => Promise<void>; next?: string }) {
  const t = useT();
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
  const finish = async () => { await onDone(); router.push(next ?? (first ? "/feed?welcome=1" : "/feed"), { transitionTypes: TAB }); };
  const last = i === SLIDES.length - 1;
  return (
    <div className="tour">
      <div className="tour-top">
        <span className="t12 b mut">{t(first ? "BIENVENIDO A VENZE" : "CÓMO FUNCIONA VENZE")}</span>
        {first ? <span className="t12 b mut">{i + 1}/{SLIDES.length}</span> : <button className="t14 b mut" onClick={finish}>{t("Saltar")}</button>}
      </div>
      <div className="tour-track" ref={track}>
        {SLIDES.map((s, k) => (
          <section key={s.key} className={`tour-slide${k === i ? " on" : ""}`} aria-hidden={k !== i}>
            <div className="tour-art">{k === i && s.art(t)}</div>
            <div className="t12 b acc tour-kicker">{t(s.kicker)}</div>
            <div className="tour-title"><BT size={36}>{t(s.title)}</BT></div>
            <p className="t15 mut tour-body">{t(s.body)}</p>
          </section>
        ))}
      </div>
      <div className="tour-foot">
        <div className="tour-dots">{SLIDES.map((s, k) => <button key={s.key} aria-label={t("Tarjeta {n}", { n: k + 1 })} className={k === i ? "on" : ""} onClick={() => go(k)} />)}</div>
        <button className="btn pri" onClick={() => (last ? finish() : go(i + 1))}>{t(last ? (first ? "Empezar" : "A jugar") : "Siguiente")}</button>
      </div>
    </div>
  );
}
