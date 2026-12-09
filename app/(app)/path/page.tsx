import { requireMe } from "@/lib/me";
import { Top, V } from "@/components/ui";
import { TIERS, TIER_ORDER, MODES, pointsForLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";

export default async function Path() {
  const me = await requireMe();
  return (
    <Screen>
      <Top title="TU CAMINO" back="/me" />
      <div className="card pad">
        <div className="sec" style={{ marginTop: 0 }}>Cómo sumas</div>
        <div className="grid3" style={{ gridTemplateColumns: "repeat(5,1fr)", gap: 6 }}>
          {[["+25", "Jugaste*"], ["+25", "Ganaste"], ["+50", "MVP"], ["+50", "Reto"], ["+25/h", "Entreno"]].map(([v, l]) => (
            <div key={l} className="center"><div className="num acc fs22">{v}</div><div className="t12 mut">{l}</div></div>
          ))}
        </div>
        <p className="t12 mut mt12">*Por cada pichanga con check-in, ganes o pierdas. La victoria cuenta si la mayoría vota y fueron 6 o más (hasta 3 victorias pagadas al día). En eventos oficiales: +100 por victoria.</p>
      </div>
      <div className="stack mt16">
        {[...TIER_ORDER].reverse().map((t) => {
          const info = TIERS[t];
          const here = me.tier === t;
          const unlocks = MODES.filter((m) => t === "platinum" ? m.min >= 1000 : m.min === info.from || (t === "electric" && m.min === 50)).map((m) => m.name);
          return (
            <div key={t} className={`card pad row g12 t-${t}${here ? " tier" : ""}`} style={{ opacity: here || TIER_ORDER.indexOf(t) < TIER_ORDER.indexOf(me.tier) ? 1 : 0.7 }}>
              <img src={`/brand/tier-${info.file}.png`} alt="" style={{ width: 56, height: 56, borderRadius: 13 }} />
              <div className="grow">
                <div className="row g8"><span className="h gradtext fs24">{info.name}</span><span className="t12 mut">{info.range}</span>{here && <span className="pill acc">Tú</span>}</div>
                <div className="t13 mut">{t === "platinum" ? "750 puntos después del nivel 100, o una invitación. Sin más niveles: modo Liga." : `${info.perLevel} puntos por nivel · empieza en ${pointsForLevel(info.from).toLocaleString("es-PE")} pts`}</div>
                {unlocks.length > 0 && <div className="t12 mt8"><V tier={t} h={10} /> Desbloquea {unlocks.join(", ")}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
