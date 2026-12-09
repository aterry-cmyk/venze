import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { acceptPlatinum } from "@/app/actions/compete";
import { must } from "@/lib/must";

export default async function Invite() {
  const me = await requireMe();
  if (me.stats.platinum) redirect("/league");
  const supabase = await db();
  const { data } = must(await supabase.from("platinum_invites").select("user_id").eq("user_id", me.id).maybeSingle(), "platinum_invites");
  return (
    <main className="page t-platinum center fullcenter">
      <div className="t12 b mut" style={{ letterSpacing: 3 }}>{data ? "ESTÁS INVITADO" : "TODAVÍA NO"}</div>
      <img src="/brand/shield-chrome.png" alt="" style={{ width: 280, filter: "drop-shadow(0 0 40px rgba(183,107,255,.6))" }} />
      <BT size={48}>LA LIGA</BT>
      <p className="t14 mut mt12 mw320">{data ? "Llegaste a lo más alto. Platinum es el último nivel: no hay más niveles, solo temporadas, árbitros verificados y visores que siguen tus partidos." : "Llega al nivel 100 y suma 750 puntos más, o recibe una invitación de Venze."}</p>
      {data && <Form action={acceptPlatinum} className="stack mt24 w100"><Submit>Aceptar invitación</Submit></Form>}
    </main>
  );
}
