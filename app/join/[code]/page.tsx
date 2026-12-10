import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getMe, getSession } from "@/lib/me";
import { AuthShell } from "@/components/AuthShell";
import { BT, Crest } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { joinByCode } from "@/app/actions/crew";
import { getT } from "@/lib/i18n/server";

/** A team's invite link: shows the team, and one tap puts a signed-in player in it. */
export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.replace(/[^a-z0-9]/gi, "").slice(0, 20);
  const supabase = await db();
  const t = await getT();
  const { data } = await supabase.rpc("crew_for_invite", { p_code: code });
  const team = data as { name: string; tag: string; area: string | null; youth: boolean; members: number } | null;
  if (!team) notFound();
  const here = `/join/${code}`;
  const user = await getSession();
  const me = user ? await getMe() : null;
  return (
    <AuthShell>
      <span className="mono">{t("Te invitaron a")}</span>
      <div className="row g12 mt12"><Crest tag={team.tag} size={56} /><BT size={40}>{team.name.toUpperCase()}</BT></div>
      <p className="mut t15 mt12">{team.members === 1 ? t("1 jugador") : t("{n} jugadores", { n: team.members })}{team.area ? ` · ${team.area}` : ""}{team.youth ? ` · ${t("equipo juvenil")}` : ""}</p>
      {me ? (
        <Form action={joinByCode} className="stack mt24">
          <input type="hidden" name="code" value={code} />
          <Submit pending={t("Uniéndote al equipo…")}>{t("Entrar al equipo")}</Submit>
        </Form>
      ) : user ? (
        <Link href={`/onboarding?next=${encodeURIComponent(here)}`} className="btn pri mt24">{t("Completa tu perfil para entrar")}</Link>
      ) : (
        <div className="stack mt24">
          <Link href={`/signup?next=${encodeURIComponent(here)}`} className="btn pri">{t("Crear cuenta y entrar")}</Link>
          <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn sec">{t("Ya tengo cuenta")}</Link>
        </div>
      )}
    </AuthShell>
  );
}
