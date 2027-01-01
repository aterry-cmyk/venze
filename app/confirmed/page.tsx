import { Wordmark } from "@/components/Logo";

/** Where the confirmation email of an account made in the iPhone app lands (in Safari): back to the app. */
export default function Confirmed() {
  return (
    <main className="app t-rookie" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 32, textAlign: "center" }}>
      <div className="stack" style={{ gap: 14, maxWidth: 340 }}>
        <Wordmark />
        <h1 className="h" style={{ fontSize: 40 }}>Cuenta confirmada</h1>
        <p className="t15 mut">Vuelve a la app de Venze y toca «Ya confirmé» para terminar tu perfil.</p>
        <a className="btn pri" href="venze://confirmed">Abrir Venze</a>
      </div>
    </main>
  );
}
