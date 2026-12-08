import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Welcome() {
  return (
    <AuthShell>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <BT size={66}>PLAY.</BT>
        <BT size={66}>LEVEL UP.</BT>
        <span className="bt gradtext" style={{ fontSize: 66 }}>GET SEEN.</span>
      </div>
      <p className="mono mt16">STREET FOOTBALL · WORLDWIDE · REAL POINTS</p>
      <p className="mut t15 mt8 lh155">Street football, worldwide. Real games, real points, your crew on the map.</p>
      <div className="stack mt24">
        <Link href="/signup" className="btn pri">Create account</Link>
        <Link href="/login" className="btn sec">Sign in</Link>
      </div>
      <p className="mut2 t12 center mt16">Players under 16 get a protected account. <Link href="/privacy" className="ul">Privacy</Link></p>
    </AuthShell>
  );
}
