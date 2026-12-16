import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { AuthButtons } from "@/components/AuthButtons";
import { authProviders, socialOrPhone } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { signInOnly } from "@/lib/sign-in-only";
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "");
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  if (signInOnly() && !sp.deleted) redirect(`/login${q}`);
  const [providers, t] = await Promise.all([authProviders(), getT()]);
  return (
    <AuthShell>
      {sp.deleted && <p className="okmsg mb16">{t("Tu cuenta fue eliminada.")}</p>}
      {/* new players join with Apple, Google, Facebook or their phone; email only while none of those is on */}
      <div><AuthButtons providers={providers} email={socialOrPhone(providers) ? undefined : { href: `/signup${q}` }} next={next ? `/onboarding${q}` : undefined} /></div>
      <p className="center t15 mt16"><Link href={`/login${q}`} className="ul b">{t("Ya tengo cuenta")}</Link></p>
      <p className="mut2 t12 center mt16">{t("Los menores de 16 tienen una cuenta protegida.")} <Link href="/privacy" className="ul">{t("Privacidad")}</Link></p>
    </AuthShell>
  );
}
