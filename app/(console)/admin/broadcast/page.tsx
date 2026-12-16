import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { sendBroadcast } from "@/app/actions/console";
import { auditRows } from "@/lib/console";
import { COUNTRIES, COUNTRY_ORDER } from "@/lib/areas/countries";
import { CBox, CHead, ago } from "@/components/console/ui";

/** Screens an announcement can open when tapped. */
const LINKS: [string, string][] = [["", "Ninguna"], ["/play", "Partidos"], ["/nearby", "Canchas cerca"], ["/championships", "Eventos"], ["/ranking", "Ranking"], ["/feed", "Feed"], ["/me", "Perfil"]];

/** Console: send an announcement to every player's notifications, or one country's. */
export default async function Broadcast() {
  const supabase = await db();
  const t = await getT();
  const sent = (await auditRows(supabase, 100)).filter((a) => a.action === "broadcast").slice(0, 20);
  return (
    <>
      <CHead title={t("Avisos")} sub={t("Un mensaje en las notificaciones de todos los jugadores, o de un país. Se puede enviar uno cada 10 minutos.")} />
      <div className="cgrid">
        <CBox title={t("Nuevo aviso")}>
          <Form action={sendBroadcast} className="stack" confirm="¿Enviar este aviso? Llega a las notificaciones de todos los jugadores elegidos y no se puede borrar.">
            <div className="field"><label htmlFor="bt">{t("Título")}</label><input id="bt" className="input" name="title" required minLength={3} maxLength={80} placeholder={t("Torneo de lanzamiento este sábado")} /></div>
            <div className="field"><label htmlFor="bb">{t("Mensaje (opcional)")}</label><textarea id="bb" className="input" name="body" rows={3} maxLength={300} placeholder={t("Inscribe a tu equipo hasta el jueves.")} /></div>
            <div className="grid2">
              <div className="field"><label htmlFor="bc">{t("Para")}</label>
                <select id="bc" className="input" name="country" defaultValue=""><option value="">{t("Todos los países")}</option>{COUNTRY_ORDER.map((k) => <option key={k} value={k}>{t(COUNTRIES[k].name)}</option>)}</select></div>
              <div className="field"><label htmlFor="bl">{t("Al tocarlo, abre")}</label>
                <select id="bl" className="input" name="link" defaultValue="">{LINKS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></div>
            </div>
            <Submit small pending={t("Enviando…")}>{t("Enviar aviso")}</Submit>
          </Form>
        </CBox>
        <CBox title={t("Avisos enviados")}>
          {sent.length === 0 ? <p className="t14 mut">{t("Todavía no se envió ningún aviso.")}</p> : (
            <div className="ctable-wrap"><table className="ctable">
              <thead><tr><th>{t("Aviso")}</th><th>{t("Quién")}</th><th className="num">{t("Cuándo")}</th></tr></thead>
              <tbody>{sent.map((a) => (
                <tr key={a.id}><td>{a.detail}</td><td>@{a.actorHandle ?? "?"}</td><td className="num mut">{ago(a.created_at, t)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
          <p className="t12 mut" style={{ marginTop: 10 }}>{t("Cada fila: país · jugadores que lo recibieron · título.")}</p>
        </CBox>
      </div>
    </>
  );
}
