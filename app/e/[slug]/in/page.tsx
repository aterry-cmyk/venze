import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, getSession } from "@/lib/me";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { eventCheckIn } from "@/app/actions/events";
import { getT } from "@/lib/i18n/server";

/** Where the venue QR code leads: sign in if needed, then one tap to check in for every game of the event. */
export default async function EventCheckIn({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ code?: string }> }) {
  const { slug } = await params;
  const code = ((await searchParams).code ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
  const here = `/e/${encodeURIComponent(slug)}/in?code=${code}`;
  if (!(await getSession())) redirect(`/login?next=${encodeURIComponent(here)}`);
  const me = await getMe();
  if (!me) redirect("/onboarding");
  const t = await getT();
  return (
    <AuthShell>
      <BT size={44}>{t("CHECK-IN")}</BT>
      <p className="mut t15 mt8 lh155">{t("Hola, {name}. Toca abajo y quedas con check-in para todos los partidos de tu equipo hoy.", { name: me.profile.display_name.split(" ")[0] })}</p>
      <Form action={eventCheckIn} className="stack mt16">
        <input type="hidden" name="slug" value={slug} />
        <div className="field"><label htmlFor="code">{t("Código de la cancha")}</label><input className="input" id="code" name="code" defaultValue={code} autoCapitalize="characters" maxLength={12} required /></div>
        <Submit pending={t("Haciendo check-in…")}>{t("Hacer check-in")}</Submit>
      </Form>
      <Link href={`/e/${encodeURIComponent(slug)}`} className="btn sec mt12">{t("Ver el programa")}</Link>
    </AuthShell>
  );
}
