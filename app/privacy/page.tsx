import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
export default async function Privacy() {
  const t = await getT();
  return (
    <AuthShell plain>
      <BT size={40}>{t("PRIVACIDAD")}</BT>
      <div className="stack mt16 t14 lh155">
        <p><b>{t("Ubicación.")}</b> {t("Venze nunca guarda dónde estás. Al hacer check-in, tu celular envía su posición una sola vez; solo guardamos a qué distancia estabas de la cancha. Tu zona la eliges tú.")}</p>
        <p><b>{t("Menores de 16.")}</b> {t("Los perfiles y videos de menores de 16 solo los ve su propio equipo. Los equipos juveniles son solo para menores de 16. Nadie puede seguirlos y no están en chats de partido con adultos.")}</p>
        <p><b>{t("Tus videos.")}</b> {t("Se guardan en privado y se muestran a jugadores con sesión iniciada mediante enlaces temporales. Si borras un video, desaparece.")}</p>
        <p><b>{t("Pagos.")}</b> {t("Venze no cobra ni maneja dinero. Los datos de pago que pone quien organiza solo los ven los jugadores apuntados a ese partido.")}</p>
        <p><b>{t("Draft de eventos.")}</b> {t("Si te inscribes a un draft, tu nombre, nivel y posición se muestran en el tablero público del draft.")}</p>
        <p><b>{t("Seguridad.")}</b> {t("Puedes bloquear o reportar a cualquiera. Los reportes van al equipo de Venze.")}</p>
        <p className="mut">{t("Borrador para la beta. Antes del lanzamiento público habrá una política revisada por un abogado.")}</p>
      </div>
    </AuthShell>
  );
}
