import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
export default async function Terms() {
  const t = await getT();
  return (
    <AuthShell plain>
      <BT size={40}>{t("TÉRMINOS")}</BT>
      <div className="stack mt16 t14 lh155">
        <p>{t("Juega limpio. Vota el resultado real. No subas a nadie que no aceptó ser grabado. Nada de odio ni acoso.")}</p>
        <p>{t("Si te apuntas y no vas, baja tu confiabilidad; con muy poca no podrás unirte a partidos por un tiempo.")}</p>
        <p>{t("Venze no cobra por los partidos. Lo que se paga por la cancha se arregla entre los jugadores y quien organiza.")}</p>
        <p>{t("Necesitas 13 años o más. Los menores de 16 tienen una cuenta protegida.")}</p>
        <p className="mut">{t("Borrador para la beta. Los términos finales llegan antes del lanzamiento público.")}</p>
      </div>
    </AuthShell>
  );
}
