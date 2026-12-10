import Link from "next/link";
import { notFound } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { PhoneSignIn } from "@/components/PhoneSignIn";
import { authProviders } from "@/lib/auth-providers";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";

export default async function PhoneLogin({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "");
  if (!(await authProviders()).phone) notFound();
  const t = await getT();
  return (
    <AuthShell>
      <BT size={44}>{t("TU NÚMERO")}</BT>
      <p className="mut t14 mt8">{t("Seas nuevo o no, es igual: te enviamos un código por SMS.")}</p>
      <PhoneSignIn next={next || undefined} />
      <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="center t14 mut mt16" style={{ display: "block" }}>{t("Otras formas de entrar")}</Link>
    </AuthShell>
  );
}
