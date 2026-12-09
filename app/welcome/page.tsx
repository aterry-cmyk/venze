import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";
export default async function Welcome() {
  const providers = await authProviders();
  return (
    <AuthShell>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <BT size={66}>PLAY.</BT>
        <BT size={66}>LEVEL UP.</BT>
        <span className="bt gradtext" style={{ fontSize: 66 }}>GET SEEN.</span>
      </div>
      <p className="mono mt16">STREET FOOTBALL · WORLDWIDE · REAL POINTS</p>
      <p className="mut t15 mt8 lh155">Street football, worldwide. Real games, real points, your crew on the map.</p>
      <div className="mt24"><AuthButtons providers={providers} email={{ href: "/signup" }} /></div>
      <p className="center t14 mt16 mut">Already on Venze with email? <Link href="/login" className="acc b">Sign in</Link></p>
      <p className="mut2 t12 center mt16">Players under 16 get a protected account. <Link href="/privacy" className="ul">Privacy</Link></p>
    </AuthShell>
  );
}
