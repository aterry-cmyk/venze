import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Welcome() {
  return (
    <AuthShell>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <BT size={58}>PLAY.</BT>
        <BT size={58}>LEVEL UP.</BT>
        <span className="h gradtext" style={{ fontSize: 58 }}>GET SEEN.</span>
      </div>
      <p className="mut t15 mt12" style={{ lineHeight: 1.5 }}>Street football, worldwide. Real games, real points, your crew on the map.</p>
      <div className="stack mt24">
        <Link href="/signup" className="btn pri">Create account</Link>
        <Link href="/login" className="btn sec">Sign in</Link>
      </div>
      <p className="mut2 t12 center mt16">Players under 16 get a protected account. <Link href="/privacy" style={{ textDecoration: "underline" }}>Privacy</Link></p>
    </AuthShell>
  );
}
