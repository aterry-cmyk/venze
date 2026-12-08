import { requireMe } from "@/lib/me";
import { Top, V } from "@/components/ui";
import { TIERS, TIER_ORDER, MODES, pointsForLevel } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";

export default async function Path() {
  const me = await requireMe();
  return (
    <Screen>
      <Top title="YOUR PATH" back="/me" />
      <div className="card pad">
        <div className="sec" style={{ marginTop: 0 }}>How you earn</div>
        <div className="grid3" style={{ gridTemplateColumns: "repeat(5,1fr)", gap: 6 }}>
          {[["+100", "Win"], ["+25", "Draw"], ["0", "Loss"], ["+25", "Played*"], ["+25/h", "Training"]].map(([v, l]) => (
            <div key={l} className="center"><div className="num acc" style={{ fontSize: 22 }}>{v}</div><div className="t12 mut">{l}</div></div>
          ))}
        </div>
        <p className="t12 mut mt12">*Banked every ranked game, win or lose, and redeemed in groups of 3. Goals and level goals add more. Keeping score: +25.</p>
      </div>
      <div className="stack mt16">
        {[...TIER_ORDER].reverse().map((t) => {
          const info = TIERS[t];
          const here = me.tier === t;
          const unlocks = MODES.filter((m) => t === "platinum" ? m.min >= 1000 : m.min === info.from || (t === "electric" && m.min === 50)).map((m) => m.name);
          return (
            <div key={t} className={`card pad row g12 t-${t}${here ? " tier" : ""}`} style={{ opacity: here || TIER_ORDER.indexOf(t) < TIER_ORDER.indexOf(me.tier) ? 1 : 0.7 }}>
              <img src={`/brand/tier-${info.file}.png`} alt="" style={{ width: 56, height: 56, borderRadius: 13 }} />
              <div style={{ flex: 1 }}>
                <div className="row g8"><span className="h gradtext" style={{ fontSize: 24 }}>{info.name}</span><span className="t12 mut">{info.range}</span>{here && <span className="pill acc">You</span>}</div>
                <div className="t13 mut">{t === "platinum" ? "750 points after LVL 100, or an invitation. No more levels: League mode." : `${info.perLevel} points per level · starts at ${pointsForLevel(info.from).toLocaleString()} pts`}</div>
                {unlocks.length > 0 && <div className="t12 mt8"><V tier={t} h={10} /> Unlocks {unlocks.join(", ")}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
