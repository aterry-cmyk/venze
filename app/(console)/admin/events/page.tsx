import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { createEvent } from "@/app/actions/events";
import { CourtPicker } from "@/components/CourtPicker";
import { TzField, WhenFields } from "@/components/LocalTime";
import { CBox, CHead } from "@/components/console/ui";

/** Console: Venze's official events (championships and drafts), and creating a new one. */
export default async function Events() {
  const supabase = await db();
  const t = await getT();
  const [events, courts] = await Promise.all([
    supabase.from("tournaments").select("id,name,slug,status,kickoff_at,prize,prize_paid_at,entry,tournament_entries(count)").eq("official", true).order("kickoff_at", { ascending: false }).limit(50),
    supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60),
  ]);
  return (
    <>
      <CHead title={t("Eventos")} sub={t("Eventos oficiales de Venze: campeonatos de 8 equipos o drafts en vivo.")} />
      <CBox title={t("Eventos oficiales")}>
        {(events.data ?? []).length === 0 ? <p className="t14 mut">{t("Todavía no hay eventos.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Evento")}</th><th>{t("Fecha")}</th><th>{t("Formato")}</th><th className="num">{t("Equipos")}</th><th>{t("Estado")}</th><th>{t("Premio")}</th></tr></thead>
            <tbody>{events.data!.map((ev) => (
              <tr key={ev.id}>
                <td><Link href={`/championships/${ev.id}`}>{ev.name}</Link> <span className="mut">/e/{ev.slug}</span></td>
                <td className="mut">{ev.kickoff_at ? new Date(ev.kickoff_at).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—"}</td>
                <td>{t(ev.entry === "draft" ? "Draft de jugadores" : "Se inscriben equipos")}</td>
                <td className="num">{ev.tournament_entries?.[0]?.count ?? 0}/8</td>
                <td>{t(ev.status === "registration" ? "inscripciones" : ev.status === "bracket" ? "en juego" : ev.status === "finished" ? "terminado" : "cancelado")}</td>
                <td>{ev.prize ?? "—"}{ev.status === "finished" ? <> · <span className={`tag${ev.prize_paid_at ? " ok" : " bad"}`}>{t(ev.prize_paid_at ? "premio pagado" : "premio sin pagar")}</span></> : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </CBox>
      <CBox title={t("Crear un evento oficial")}>
        <div style={{ maxWidth: 720 }}>
        <Form action={createEvent} className="stack">
          <p className="t13 mut">{t("8 equipos, dos grupos de cuatro, los dos primeros a semis y luego la final. Entrada libre; tú pones el premio. Los equipos se inscriben como equipo, o se arman en un draft en vivo con 8 capitanes y jugadores que se inscriben solos.")}</p>
          <div className="field"><label htmlFor="ev-name">{t("Nombre")}</label><input className="input" id="ev-name" name="name" minLength={3} maxLength={50} placeholder={t("Copa Venze · Surco")} required /></div>
          <div className="field"><label htmlFor="ev-slug">{t("Enlace público")}</label><input className="input" id="ev-slug" name="slug" pattern="[a-z0-9-]{3,40}" placeholder="copa-venze-surco" required /><small className="t12 mut">{t("venze-app.vercel.app/e/<esto> · minúsculas, números y guiones")}</small></div>
          <div className="grid2">
            <div className="field"><label htmlFor="ev-format">{t("Formato")}</label><select className="input" id="ev-format" name="format" defaultValue="5v5">{["3v3", "5v5", "7v7"].map((f) => <option key={f}>{f}</option>)}</select></div>
            <div className="field"><label htmlFor="ev-age">{t("Edad mínima")}</label><input className="input" id="ev-age" name="min_age" type="number" min={16} max={30} defaultValue={18} required /></div>
          </div>
          <CourtPicker fallback={courts.data ?? []} />
          <TzField />
          <WhenFields dateLabel={t("Día del evento")} timeLabel={t("Primer partido")} ahead={60 * 24 * 14} />
          <div className="field"><label htmlFor="ev-close">{t("Cierre de inscripciones")}</label><select className="input" id="ev-close" name="close_hours" defaultValue="24">
            <option value="2">{t("2 horas antes")}</option><option value="24">{t("1 día antes")}</option><option value="72">{t("3 días antes")}</option><option value="168">{t("1 semana antes")}</option>
          </select></div>
          <div className="field"><label htmlFor="ev-prize">{t("Premio")}</label><input className="input" id="ev-prize" name="prize" maxLength={80} defaultValue={t("$500 + trofeo")} /></div>
          <div className="field"><label htmlFor="ev-desc">{t("Descripción")}</label><textarea className="input" id="ev-desc" name="description" maxLength={600} rows={3} placeholder={t("Ocho equipos. Una noche. Grupos, semis, final.")} /></div>
          <div className="field"><label htmlFor="ev-venue">{t("En la cancha")}</label><input className="input" id="ev-venue" name="venue_note" maxLength={120} placeholder={t("Entrada por la Av. Benavides · llegar 30 min antes")} /></div>
          <div className="field"><label>{t("Cómo se arman los equipos")}</label><div className="seg">
            <label><input type="radio" name="entry" value="crews" defaultChecked /><span>{t("Se inscriben equipos")}</span></label>
            <label><input type="radio" name="entry" value="draft" /><span>{t("Draft de jugadores")}</span></label>
          </div></div>
          <details className="card pad">
            <summary className="b t14">{t("Ajustes del draft (solo draft)")}</summary>
            <div className="stack mt12">
              <div className="field"><label htmlFor="ev-draft">{t("Noche del draft")}</label><select className="input" id="ev-draft" name="draft_hours" defaultValue="72">
                <option value="2">{t("2 horas antes del inicio")}</option><option value="24">{t("1 día antes")}</option><option value="72">{t("3 días antes")}</option><option value="168">{t("1 semana antes")}</option>
              </select><small className="t12 mut">{t("Las inscripciones cierran cuando empiezas el draft. El cierre de arriba no aplica.")}</small></div>
              <div className="grid2">
                <div className="field"><label htmlFor="ev-rounds">{t("Rondas")}</label><select className="input" id="ev-rounds" name="rounds" defaultValue="6">{[2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{t("{n} (equipo de {m})", { n, m: n + 1 })}</option>)}</select></div>
                <div className="field"><label htmlFor="ev-clock">{t("Tiempo por elección")}</label><select className="input" id="ev-clock" name="pick_seconds" defaultValue="90">{[45, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n}s</option>)}</select></div>
              </div>
            </div>
          </details>
          <label className="row g8 t14"><input type="checkbox" name="invite_only" className="check" /> {t("Solo por invitación (eventos de equipos: Venze inscribe a los equipos, p. ej. la Final Four)")}</label>
          <Submit pending={t("Creando…")}>{t("Crear evento")}</Submit>
        </Form>
        </div>
      </CBox>
    </>
  );
}
