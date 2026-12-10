import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Terms() {
  return (
    <AuthShell plain>
      <BT size={40}>TÉRMINOS</BT>
      <div className="stack mt16 t14 lh155">
        <p>Juega limpio. Vota el resultado real. No subas a nadie que no aceptó ser grabado. Nada de odio ni acoso.</p>
        <p>Si te apuntas y no vas, baja tu confiabilidad; con muy poca no podrás unirte a partidos por un tiempo.</p>
        <p>Venze no cobra por los partidos. Lo que se paga por la cancha se arregla entre los jugadores y quien organiza.</p>
        <p>Necesitas 13 años o más. Los menores de 16 tienen una cuenta protegida.</p>
        <p className="mut">Borrador para la beta. Los términos finales llegan antes del lanzamiento público.</p>
      </div>
    </AuthShell>
  );
}
