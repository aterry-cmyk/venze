import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  const [providers, t] = await Promise.all([authProviders(), getT()]);
  return (
    <AuthShell>
      <p className="t15 lh155" style={{ color: "rgba(255,255,255,.8)" }}>{t("Encuentra canchas cerca, arma el partido, divide la cancha y muestra tus goles.")}</p>
      <div className="mt24"><AuthButtons providers={providers} email={{ href: `/signup${q}` }} next={next ? `/onboarding${q}` : undefined} /></div>
      <p className="center t14 mt16 mut">{t("¿Ya tienes cuenta con correo?")} <Link href={`/login${q}`} className="acc b">{t("Entrar")}</Link></p>
      <p className="mut2 t12 center mt16">{t("Los menores de 16 tienen una cuenta protegida.")} <Link href="/privacy" className="ul">{t("Privacidad")}</Link></p>
    </AuthShell>
  );
}
