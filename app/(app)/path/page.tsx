import { requireMe } from "@/lib/me";
import { Top, V } from "@/components/ui";
import { TIERS, TIER_ORDER, MODES, pointsForLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { getLang } from "@/lib/i18n/server";
import { LOCALE, translator } from "@/lib/i18n";

export default async function Path() {
  const me = await requireMe();
  const lang = await getLang(), tr = translator(lang);
  return (
    <Screen>
      <Top title={tr("TU CAMINO")} back="/me" />
      <div className="card pad">
        <div className="sec" style={{ marginTop: 0 }}>{tr("Cómo sumas")}</div>
        <div className="grid3" style={{ gridTemplateColumns: "repeat(4,1fr)", gap: 10 }}>
          {[["+30", "Jugaste*"], ["+25–50", "Ganaste"], ["+30", "MVP"], ["+60", "Racha"], ["+20", "Organizaste"], ["+50", "Reto"], ["+25/h", "Entreno"], ["+15", "Empate"]].map(([v, l]) => (
            <div key={l} className="center"><div className="num acc fs22">{v}</div><div className="t12 mut">{tr(l)}</div></div>
          ))}
        </div>
        <p className="t12 mut mt12">{tr("*Por cada partido con check-in, ganes o pierdas. Victoria: +25 en 1v1, 3v3 y penales; +40 en 5v5; +50 en 7v7 y 11v11. Cuenta solo en partidos competitivos con el equipo completo en cancha, hasta 3 victorias al día y 2 por semana contra el mismo grupo. Racha: tu 3.er partido de la semana. Organizador: si llegan 6 o más y juegas. En eventos oficiales: +100 por victoria.")}</p>
      </div>
      <div className="stack mt16">
        {[...TIER_ORDER].reverse().map((t) => {
          const info = TIERS[t];
          const here = me.tier === t;
          const unlocks = MODES.filter((m) => t === "major" ? m.min >= 1000 : m.min === info.from).map((m) => tr(m.name));
          return (
            <div key={t} className={`card pad row g12 top-align t-${t}${here ? " tier" : ""}`} style={{ opacity: here || TIER_ORDER.indexOf(t) < TIER_ORDER.indexOf(me.tier) ? 1 : 0.7 }}>
              <img src={`/brand/tier-${info.file}.png`} alt="" style={{ width: 56, height: 56, borderRadius: 13 }} />
              <div className="grow">
                <div className="row g8"><span className="h gradtext fs24">{info.name}</span><span className="t12 mut">{tr(info.range)}</span>{here && <span className="pill acc">{tr("Tú")}</span>}</div>
                <div className="t13 mut">{t === "major" ? tr("2.000 puntos después del nivel 50, o una invitación. Major League Venze: torneos locales, regionales e internacionales desde 2028.") : tr("{n} puntos por nivel · empieza en {p} pts", { n: info.perLevel, p: pointsForLevel(info.from).toLocaleString(LOCALE[lang]) })}</div>
                {unlocks.length > 0 && <div className="t12 mt8"><V tier={t} h={10} /> {tr("Desbloquea {x}", { x: unlocks.join(", ") })}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
