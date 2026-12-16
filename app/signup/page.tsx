import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { signUp } from "@/app/actions/auth";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders, socialOrPhone } from "@/lib/auth-providers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";
import { signInOnly } from "@/lib/sign-in-only";

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  if (signInOnly()) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  const [providers, t] = await Promise.all([authProviders(), getT()]);
  // with Apple, Google, Facebook or phone switched on, new players use those (and verify their phone)
  if (socialOrPhone(providers)) redirect(`/welcome${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  const others = false;
  const keep = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthShell>
      <BT size={44}>{t("ÚNETE A VENZE")}</BT>
      {others && <><div className="mt16"><AuthButtons providers={providers} next={next ? `/onboarding?next=${encodeURIComponent(next)}` : undefined} /></div><div className="auth-or">{t("o con tu correo")}</div></>}
      <Form action={signUp} className="stack mt16">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="field"><label htmlFor="email">{t("Correo")}</label><input className="input" id="email" name="email" type="email" autoComplete="email" required /></div>
        <div className="field"><label htmlFor="password">{t("Contraseña")}</label><input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <span className="t12 mut2">{t("8 caracteres o más, con letras y un número.")}</span></div>
        <Submit pending={t("Creando…")}>{t("Crear cuenta")}</Submit>
      </Form>
      <p className="center t14 mt16 mut">{t("¿Ya tienes cuenta?")} <Link href={`/login${keep}`} className="acc b">{t("Entrar")}</Link></p>
      <p className="mut2 t12 center mt12">{t("Al unirte aceptas los")} <Link href="/terms" className="ul">{t("términos")}</Link>. {t("Necesitas 13 años o más.")}</p>
    </AuthShell>
  );
}
