import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { BT } from "@/components/ui";
import { TIERS } from "@/lib/tiers";

const SHIELD: Record<string, [string, number]> = { fire: ["fire", 0], neon: ["fire", 62], electric: ["fire", 195], graphite: ["graphite", 0], platinum: ["chrome", 0] };

export default async function LevelUp() {
  const me = await requireMe();
  const [file, hue] = SHIELD[me.tier];
  return (
    <main className="page center" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
      <style>{`@keyframes pop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1)}}@keyframes rays{to{transform:rotate(360deg)}}
        .lu-rays{position:fixed;inset:-50%;background:repeating-conic-gradient(rgba(var(--rgb),.16) 0 6deg,transparent 6deg 18deg);animation:rays 30s linear infinite;z-index:-1;mask:radial-gradient(circle,#000 0,transparent 60%)}
        .lu-shield{animation:pop .9s cubic-bezier(.2,.9,.2,1.2) both}`}</style>
      <div className="lu-rays" />
      <div className="lu-shield" style={{ position: "relative" }}>
        <img src={`/brand/shield-${file}.png`} alt="" style={{ width: 300, filter: `hue-rotate(${hue}deg) drop-shadow(0 0 40px rgba(var(--rgb),.6))` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: "44%", textAlign: "center" }}>
          <BT size={44}>LEVEL UP</BT>
          <div className="num gradtext" style={{ fontSize: 78, lineHeight: 1 }}>{me.stats.platinum ? "∞" : me.stats.level}</div>
        </div>
      </div>
      <div className="h mt16" style={{ fontSize: 30 }}>{TIERS[me.tier].name} tier</div>
      <p className="t14 mut mt8" style={{ maxWidth: 300 }}>The app takes your tier&apos;s colours. New modes open as you climb.</p>
      <Link href="/play" className="btn pri mt24" style={{ maxWidth: 320 }}>Keep playing</Link>
      <Link href="/path" className="mut t14 mt16">See your path</Link>
    </main>
  );
}
