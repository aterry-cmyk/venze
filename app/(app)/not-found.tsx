import Link from "next/link";
import { BT } from "@/components/ui";
export default function NotFound() {
  return (
    <main className="page center errscreen">
      <BT size={40}>OUT OF BOUNDS</BT>
      <p className="t15 mut mt12">That game, crew or player doesn&apos;t exist, or it isn&apos;t visible to you.</p>
      <Link href="/play" className="btn pri mt24">Back to Play</Link>
    </main>
  );
}
