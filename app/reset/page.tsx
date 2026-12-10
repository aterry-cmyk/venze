import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { sendReset, setPassword } from "@/app/actions/auth";
import { getSession } from "@/lib/me";
import { getT } from "@/lib/i18n/server";

export default async function Reset() {
  const signedIn = !!(await getSession());
  const t = await getT();
  return (
    <AuthShell>
      <BT size={40}>{t(signedIn ? "NUEVA CONTRASEÑA" : "CAMBIAR CONTRASEÑA")}</BT>
      {signedIn ? (
        <Form action={setPassword} className="stack mt16">
          <div className="field"><label htmlFor="password">{t("Nueva contraseña")}</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
          <Submit pending={t("Guardando…")}>{t("Guardar contraseña")}</Submit>
        </Form>
      ) : (
        <Form action={sendReset} className="stack mt16">
          <div className="field"><label htmlFor="email">{t("Correo")}</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending={t("Enviando…")}>{t("Enviar enlace")}</Submit>
        </Form>
      )}
    </AuthShell>
  );
}
