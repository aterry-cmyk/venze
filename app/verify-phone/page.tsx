import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { PhoneSignIn } from "@/components/PhoneSignIn";
import { authProviders } from "@/lib/auth-providers";
import { getSession } from "@/lib/me";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/lib/i18n/server";

/** Every player confirms a phone number once: one real person per account, and invites can be trusted. */
export default async function VerifyPhone({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getSession();
  if (!user) redirect("/welcome");
  const next = safeNext((await searchParams).next, "/onboarding");
  if (user.phone_confirmed_at || !(await authProviders()).phone) redirect(next);
  const t = await getT();
  return (
    <AuthShell>
      <BT size={44}>{t("VERIFICA TU NÚMERO")}</BT>
      <p className="mut t14 mt8">{t("Un número por jugador. Así sabemos que eres tú y que tus invitados son reales. No lo mostramos a nadie.")}</p>
      <PhoneSignIn verify next={next} />
    </AuthShell>
  );
}
