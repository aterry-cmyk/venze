import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { acceptPlatinum } from "@/app/actions/compete";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";
import { BackButton } from "@/components/BackButton";

export default async function Invite() {
  const me = await requireMe();
  if (me.stats.platinum) redirect("/league");
  const supabase = await db();
  const t = await getT();
  const { data } = must(await supabase.from("platinum_invites").select("user_id").eq("user_id", me.id).maybeSingle(), "platinum_invites");
  return (
    <main className="page t-major center fullcenter rise">
      <div style={{ position: "absolute", top: "calc(env(safe-area-inset-top) + 12px)", left: 18 }}><BackButton fallback="/path" /></div>
      <div className="t12 b mut" style={{ letterSpacing: 3 }}>{data ? t("ESTÁS INVITADO") : t("TODAVÍA NO")}</div>
      <img src="/brand/shield-chrome.png" alt="" style={{ width: 280, filter: "drop-shadow(0 0 40px rgba(183,107,255,.6))" }} />
      <BT size={48}>{t("MAJOR LEAGUE")}</BT>
      <p className="t14 mut mt12 mw320">{data ? t("Llegaste a lo más alto. Major es el último nivel: la Major League Venze abre en 2028 con torneos locales, regionales e internacionales, árbitros verificados y fichajes para las grandes competencias.") : t("Llega al nivel 50 (Legend) y suma 2.000 puntos más, o recibe una invitación de Venze.")}</p>
      {data ? <Form action={acceptPlatinum} className="stack mt24 w100"><Submit>{t("Aceptar invitación")}</Submit></Form>
        : <a href="/path" className="btn sec mt24 w100">{t("Ver tu camino")}</a>}
    </main>
  );
}
