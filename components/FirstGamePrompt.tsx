"use client";
import { useState, useSyncExternalStore } from "react";
import Link from "@/components/motion/Go";
import { useT } from "./I18n";
import { Icon } from "./Icon";

const LATER = "venze_first_game_later";
const noop = () => () => {};

/** Until a new player organizes a game, every visit opens on this: start with a 1v1. */
export function FirstGamePrompt({ amount, need, invites }: { amount: string; need: number; invites: number }) {
  const t = useT();
  // hidden on the server, then shown unless the player said "not now" earlier in this visit
  const later = useSyncExternalStore(noop, () => sessionStorage.getItem(LATER) === "1", () => true);
  const [closed, setClosed] = useState(false);
  const [closing, setClosing] = useState(false);
  if (later || closed) return null;
  return (
    <div className={`fgp${closing ? " out" : ""}`} role="dialog" aria-modal="true" aria-labelledby="fgp-t"
      onAnimationEnd={(e) => { if (closing && e.target === e.currentTarget) setClosed(true); }}>
      <div className="fgp-card">
        <img src="/brand/trophy.png" alt="" className="fgp-art" />
        <span className="pill acc">{t("Tu primer reto")}</span>
        <h2 id="fgp-t" className="bt fgp-title">{t("Arma tu primer 1v1")}</h2>
        <p className="t15 mt8" style={{ color: "rgba(255,255,255,.85)" }}>{t("Elige la cancha y la hora, y reta a alguien. Así empiezas a sumar.")}</p>
        <div className="fgp-promo">
          <div className="fgp-amount">{amount}</div>
          <div className="t13">{t("Gana {amount}: juega tu 1v1 e invita a {n} amigos que verifiquen su número.", { amount, n: need })}
            <div className="mut t12 mt8">{t("Llevas {x} de {n}.", { x: Math.min(invites, need), n: need })}</div></div>
        </div>
        <Link href="/games/new?mode=1v1" className="btn pri mt16">{t("Crear mi 1v1")}</Link>
        <button type="button" className="center t14 mut b mt12 w100" onClick={() => {
          sessionStorage.setItem(LATER, "1");
          // the card slides away first; with reduced motion there's no animation to wait for
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setClosed(true); else setClosing(true);
        }}>{t("Ahora no")}</button>
        <p className="t12 mut2 center mt8"><Icon name="lock" size={12} /> {t("El equipo de Venze revisa cada premio y te contacta para pagarte.")}</p>
      </div>
    </div>
  );
}
