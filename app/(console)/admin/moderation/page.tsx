import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { TryModerator } from "@/components/TryModerator";
import { CBox, CHead, ago } from "@/components/console/ui";
import { appKey } from "@/lib/keys";

const KINDS: Record<string, string> = { message: "Mensaje", comment: "Comentario", post: "Publicación", profile: "Perfil", team: "Equipo" };

/** Console: what players reported, what the AI held back, and the AI's own log. */
export default async function Moderation() {
  const supabase = await db();
  const t = await getT();
  const [reports, modLog, enforced] = await Promise.all([
    supabase.from("reports").select("id,reason,post_id,user_id,created_at,source,profiles!reports_user_id_fkey(display_name,handle)").is("handled_at", null).order("created_at").limit(50),
    supabase.from("moderation_log").select("id,kind,action,category,excerpt,note,created_at,user_id,profiles(display_name,handle)").order("created_at", { ascending: false }).limit(40),
    supabase.rpc("mod_enforced"),
  ]);
  const ai = { text: !!(await appKey("ANTHROPIC_API_KEY")), images: !!(await appKey("OPENAI_API_KEY")), signing: !!process.env.MOD_SECRET, enforced: enforced.data === true };
  const held = (reports.data ?? []).filter((r) => r.source === "ai");
  const user = (reports.data ?? []).filter((r) => r.source !== "ai");
  const row = (r: NonNullable<typeof reports.data>[number]) => (
    <tr key={r.id}>
      <td>{r.profiles ? <Link href={`/admin/players/${r.user_id}`}>@{r.profiles.handle}</Link> : "—"}</td>
      <td>{r.reason}</td>
      <td>{r.post_id ? <Link href={`/p/${r.post_id}`} className="cback">{t("Ver video")}</Link> : <span className="mut">{t("Jugador")}</span>}</td>
      <td className="mut num">{ago(r.created_at, t)}</td>
      <td>{r.post_id && (
        <div className="row g8" style={{ justifyContent: "flex-end" }}>
          <Form action={staffAction} className="row"><input type="hidden" name="a" value="close" /><input type="hidden" name="report" value={r.id} /><input type="hidden" name="show" value="1" /><Submit small kind="sec">{r.source === "ai" ? t("Aprobar y publicar") : t("Está bien")}</Submit></Form>
          <Form action={staffAction} className="row"><input type="hidden" name="a" value="close" /><input type="hidden" name="report" value={r.id} /><input type="hidden" name="show" value="0" /><Submit small kind="sec">{r.source === "ai" ? t("Mantener oculto") : t("Ocultar video")}</Submit></Form>
        </div>
      )}</td>
    </tr>
  );
  const table = (rows: typeof user) => (
    <div className="ctable-wrap"><table className="ctable">
      <thead><tr><th>{t("Jugador")}</th><th>{t("Motivo")}</th><th>{t("Contenido")}</th><th className="num">{t("Cuándo")}</th><th /></tr></thead>
      <tbody>{rows.map(row)}</tbody>
    </table></div>
  );
  return (
    <>
      <CHead title={t("Moderación")} sub={t("La IA bloquea mensajes, comentarios y nombres que rompen las reglas, y deja en revisión las fotos y videos dudosos. Nunca suspende a nadie: eso lo decide el equipo.")} />

      <CBox title={t("Estado de la IA")}>
        <div className="chips">
          <span className={`tag${ai.text ? " ok" : " bad"}`}>{t("Texto (Claude)")}: {ai.text ? t("activo") : t("sin configurar")}</span>
          <span className={`tag${ai.images ? " ok" : " bad"}`}>{t("Fotos y videos (OpenAI)")}: {ai.images ? t("activo") : t("sin configurar")}</span>
          <span className={`tag${ai.signing ? " ok" : " bad"}`}>{t("Firma del servidor")}: {ai.signing ? t("activa") : t("sin configurar")}</span>
          <span className={`tag${ai.enforced ? " ok" : ""}`}>{t("Bloqueo en la base de datos")}: {ai.enforced ? t("activo") : t("apagado")}</span>
        </div>
        {(!ai.text || !ai.images) && <p className="t13 mut" style={{ marginTop: 10 }}>{t("Faltan claves de API. Míralas en Ajustes → Integraciones.")} <Link href="/admin/settings" className="cback">{t("Ir a Ajustes")}</Link></p>}
      </CBox>

      <CBox title={t("En revisión por la IA ({n})", { n: held.length })}>
        {held.length === 0 ? <p className="t14 mut">{t("Nada en revisión.")}</p> : table(held)}
      </CBox>
      <CBox title={t("Reportes de jugadores ({n})", { n: user.length })}>
        {user.length === 0 ? <p className="t14 mut">{t("No hay reportes abiertos.")}</p> : table(user)}
      </CBox>

      <div className="cgrid">
        <CBox><TryModerator /></CBox>
        <CBox title={t("Registro de la IA")}>
          {(modLog.data ?? []).length === 0 ? <p className="t14 mut">{t("La IA no bloqueó nada todavía.")}</p> : (
            <div className="ctable-wrap"><table className="ctable"><tbody>
              {modLog.data!.map((l) => (
                <tr key={l.id}>
                  <td><span className={`tag${l.action === "held" ? "" : " bad"}`}>{t(l.action === "held" ? "En revisión" : "Bloqueado")}</span></td>
                  <td><span className="mut">{t(KINDS[l.kind] ?? l.kind)} · {l.category}</span>{l.excerpt ? <div className="t13">“{l.excerpt}”</div> : null}</td>
                  <td>{l.profiles ? <Link href={`/admin/players/${l.user_id}`}>@{l.profiles.handle}</Link> : "—"}</td>
                  <td className="num mut">{ago(l.created_at, t)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </CBox>
      </div>
    </>
  );
}
