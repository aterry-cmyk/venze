import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Privacy() {
  return (
    <AuthShell>
      <BT size={40}>PRIVACIDAD</BT>
      <div className="stack mt16 t14 lh155">
        <p><b>Ubicación.</b> Venze nunca guarda dónde estás. Al hacer check-in, tu celular envía su posición una sola vez; solo guardamos a qué distancia estabas de la cancha. Tu distrito lo eliges tú.</p>
        <p><b>Menores de 16.</b> Los perfiles y videos de menores de 16 solo los ve su propio equipo. Los equipos juveniles son solo para menores de 16. Nadie puede seguirlos y no están en chats de partido con adultos.</p>
        <p><b>Tus videos.</b> Se guardan en privado y se muestran a jugadores con sesión iniciada mediante enlaces temporales. Si borras un video, desaparece.</p>
        <p><b>Pagos.</b> Venze no cobra ni maneja dinero. El número de Yape o Plin que pone quien organiza solo lo ven los jugadores apuntados a ese partido.</p>
        <p><b>Draft de eventos.</b> Si te inscribes a un draft, tu nombre, nivel y posición se muestran en el tablero público del draft.</p>
        <p><b>Seguridad.</b> Puedes bloquear o reportar a cualquiera. Los reportes van al equipo de Venze.</p>
        <p className="mut">Borrador para la beta. Antes del lanzamiento público habrá una política revisada por un abogado.</p>
      </div>
    </AuthShell>
  );
}
