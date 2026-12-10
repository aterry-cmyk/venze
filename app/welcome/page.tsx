import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders, socialOrPhone } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "");
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  const [providers, t] = await Promise.all([authProviders(), getT()]);
  return (
    <AuthShell>
      {sp.deleted && <p className="okmsg mb16">{t("Tu cuenta fue eliminada.")}</p>}
      <p className="t15 lh155" style={{ color: "rgba(255,255,255,.8)" }}>{t("Encuentra canchas cerca, arma el partido, divide la cancha y muestra tus goles.")}</p>
      {/* new players join with Apple, Google, Facebook or their phone; email only while none of those is on */}
      <div className="mt24"><AuthButtons providers={providers} email={socialOrPhone(providers) ? undefined : { href: `/signup${q}` }} next={next ? `/onboarding${q}` : undefined} /></div>
      <p className="center t14 mt16 mut">{t("¿Ya tienes cuenta?")} <Link href={`/login${q}`} className="acc b">{t("Entrar")}</Link></p>
      <p className="mut2 t12 center mt16">{t("Los menores de 16 tienen una cuenta protegida.")} <Link href="/privacy" className="ul">{t("Privacidad")}</Link></p>
    </AuthShell>
  );
}
