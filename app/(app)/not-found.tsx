import Link from "next/link";
import { BT } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
export default async function NotFound() {
  const t = await getT();
  return (
    <main className="page center errscreen">
      <BT size={40}>{t("SE FUE AFUERA")}</BT>
      <p className="t15 mut mt12">{t("Ese partido, equipo o jugador no existe, o no lo puedes ver.")}</p>
      <Link href="/feed" className="btn pri mt24">{t("Volver al inicio")}</Link>
    </main>
  );
}
