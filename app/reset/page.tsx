import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { sendReset, setPassword } from "@/app/actions/auth";
import { getSession } from "@/lib/me";

export default async function Reset() {
  const signedIn = !!(await getSession());
  return (
    <AuthShell>
      <BT size={40}>{signedIn ? "NUEVA CONTRASEÑA" : "CAMBIAR CONTRASEÑA"}</BT>
      {signedIn ? (
        <Form action={setPassword} className="stack mt16">
          <div className="field"><label htmlFor="password">Nueva contraseña</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <Submit pending="Guardando…">Guardar contraseña</Submit>
        </Form>
      ) : (
        <Form action={sendReset} className="stack mt16">
          <div className="field"><label htmlFor="email">Correo</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending="Enviando…">Enviar enlace</Submit>
        </Form>
      )}
    </AuthShell>
  );
}
