import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, getSession } from "@/lib/me";
import { AuthShell } from "@/components/AuthShell";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { eventCheckIn } from "@/app/actions/events";

/** Where the venue QR code leads: sign in if needed, then one tap to check in for every game of the event. */
export default async function EventCheckIn({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ code?: string }> }) {
  const { slug } = await params;
  const code = ((await searchParams).code ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 12);
  const here = `/e/${encodeURIComponent(slug)}/in?code=${code}`;
  if (!(await getSession())) redirect(`/login?next=${encodeURIComponent(here)}`);
  const me = await getMe();
  if (!me) redirect("/onboarding");
  return (
    <AuthShell>
      <BT size={44}>CHECK-IN</BT>
      <p className="mut t15 mt8 lh155">Hola, {me.profile.display_name.split(" ")[0]}. Toca abajo y quedas con check-in para todos los partidos de tu equipo hoy.</p>
      <Form action={eventCheckIn} className="stack mt16">
        <input type="hidden" name="slug" value={slug} />
        <div className="field"><label htmlFor="code">Código de la cancha</label><input className="input" id="code" name="code" defaultValue={code} autoCapitalize="characters" maxLength={12} required /></div>
        <Submit pending="Haciendo check-in…">Hacer check-in</Submit>
      </Form>
      <Link href={`/e/${encodeURIComponent(slug)}`} className="btn sec mt12">Ver el programa</Link>
    </AuthShell>
  );
}
