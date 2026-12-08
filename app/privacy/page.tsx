import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Privacy() {
  return (
    <AuthShell>
      <BT size={40}>PRIVACY</BT>
      <div className="stack mt16 t14" style={{ lineHeight: 1.55 }}>
        <p><b>Location.</b> Venze never stores where you are. When you check in at a game, your phone sends its position once; we keep only how far you were from the court.</p>
        <p><b>Under 16.</b> Profiles and clips of players under 16 are visible only to their own crew. Youth crews are under-16 only. Nobody can follow them, and they&apos;re not in game chats with adults.</p>
        <p><b>Your clips.</b> Files are stored privately and shown to signed-in players through short-lived links. Delete a clip and it&apos;s gone.</p>
        <p><b>Safety.</b> You can block or report anyone. Reports go to the Venze team.</p>
        <p className="mut">Draft for the beta. A lawyer-reviewed policy comes before public launch.</p>
      </div>
    </AuthShell>
  );
}
