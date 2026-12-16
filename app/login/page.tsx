import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { sendLink, signIn } from "@/app/actions/auth";
import { safeNext } from "@/lib/safe-next";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";
import { getT } from "@/lib/i18n/server";
import { signInOnly } from "@/lib/sign-in-only";

export default async function Login({ searchParams }: { searchParams: Promise<{ expired?: string; link?: string; next?: string; failed?: string }> }) {
  const [q, providers, t] = await Promise.all([searchParams, authProviders(), getT()]);
  const only = signInOnly();   // the demo preview: email and password, nothing else
  const others = !only && (providers.google || providers.apple || providers.facebook || providers.phone);
  const next = safeNext(q.next, "");
  const keep = next ? <input type="hidden" name="next" value={next} /> : null;
  return (
    <AuthShell>
      <BT size={44}>{t("ENTRAR")}</BT>
      {q.expired && <p className="err mt12">{t("Ese enlace venció o ya se usó.")}</p>}
      {next.startsWith("/e/") && <p className="mut t14 mt8">{t("Entra para hacer check-in en el evento.")}</p>}
      {q.failed && <p className="err mt12">{t("No se completó el ingreso. Intenta de nuevo o usa otra forma.")}</p>}
      {others && <><div className="mt16"><AuthButtons providers={providers} next={next || undefined} /></div><div className="auth-or">{t("o con tu correo")}</div></>}
      {q.link && !only ? (
        <Form action={sendLink} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">{t("Correo")}</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <Submit pending={t("Enviando…")}>{t("Envíame un enlace")}</Submit>
          <Link href="/login" className="center mut t14">{t("Usar mi contraseña")}</Link>
        </Form>
      ) : (
        <Form action={signIn} className="stack mt16">
          {keep}
          <div className="field"><label htmlFor="email">{t("Correo")}</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
          <div className="field"><label htmlFor="password">{t("Contraseña")}</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" required /></div>
          <Submit pending={t("Entrando…")}>{t("Entrar")}</Submit>
          {!only && <div className="row t14" style={{ justifyContent: "space-between" }}>
            <Link href={`/login?link=1${next ? `&next=${encodeURIComponent(next)}` : ""}`} className="mut">{t("Entrar con un enlace")}</Link>
            <Link href="/reset" className="mut">{t("¿Olvidaste tu contraseña?")}</Link>
          </div>}
        </Form>
      )}
      {!only && <p className="center t14 mt16 mut">{t("¿Eres nuevo?")} <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="acc b">{t("Crear cuenta")}</Link></p>}
    </AuthShell>
  );
}
