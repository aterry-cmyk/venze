import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
export default function Terms() {
  return (
    <AuthShell>
      <BT size={40}>TERMS</BT>
      <div className="stack mt16 t14" style={{ lineHeight: 1.55 }}>
        <p>Play fair. Report real scores. Don&apos;t post anyone who didn&apos;t agree to be filmed. No hate, no harassment.</p>
        <p>False score reports and no-shows lower your fair-play score, which can lock you out of ranked games.</p>
        <p>You must be 13 or older. Players under 16 get a protected account.</p>
        <p className="mut">Draft for the beta. Final terms come before public launch.</p>
      </div>
    </AuthShell>
  );
}
