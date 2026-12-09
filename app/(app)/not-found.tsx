import Link from "next/link";
import { BT } from "@/components/ui";
export default function NotFound() {
  return (
    <main className="page center errscreen">
      <BT size={40}>SE FUE AFUERA</BT>
      <p className="t15 mut mt12">Ese partido, equipo o jugador no existe, o no lo puedes ver.</p>
      <Link href="/feed" className="btn pri mt24">Volver al inicio</Link>
    </main>
  );
}
