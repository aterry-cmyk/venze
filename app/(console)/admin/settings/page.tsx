import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { requireMe } from "@/lib/me";
import { Form, Submit } from "@/components/Form";
import { addStaff, connectInstagram, disconnectInstagram, removeStaff, saveAppKey } from "@/app/actions/console";
import { appKey, isBoxKey, META_KEYS } from "@/lib/keys";
import { AUDIT_VERBS, auditRows } from "@/lib/console";
import { CBox, CHead, ago } from "@/components/console/ui";

/** Each server key the app reads, what it turns on, and whether it's set (never its value). */
const KEYS: [string, string][] = [
  ["ANTHROPIC_API_KEY", "Moderador con IA: mensajes, comentarios, textos y nombres"],
  ["OPENAI_API_KEY", "Moderador con IA: fotos y fotogramas de video"],
  ["MOD_SECRET", "Firma lo que aprueba el moderador (la base de datos lo verifica)"],
  ["YOUTUBE_API_KEY", "Videos oficiales de clubes y selecciones en el feed"],
  ["INGEST_KEY", "Permite al servidor guardar los videos de los equipos"],
  ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "Avisos en el teléfono: clave pública para registrar dispositivos"],
  ["VAPID_PRIVATE_KEY", "Avisos en el teléfono: firma cada aviso"],
  ["PUSH_KEY", "Avisos en el teléfono: solo la base de datos puede pedir que se envíe un aviso"],
  ["APNS_KEY_ID", "Avisos en la app de iPhone: el ID de la clave de Apple (10 letras y números)"],
  ["APNS_KEY_P8", "Avisos en la app de iPhone: el archivo AuthKey_….p8 de Apple (pega todo su texto)"],
  ["GOOGLE_MAPS_API_KEY", "Buscador de canchas (Canchas → Buscar)"],
  ["SITE_URL", "Dirección de los enlaces de invitación (opcional, para tu dominio)"],
  ["MERCH_URL", "Botón de Merch en el perfil (opcional)"],
];

/** Console: integrations, who is on the Venze team, and everything the team has done. */
export default async function Settings() {
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const [members, audit, boxed] = await Promise.all([supabase.rpc("staff_members"), auditRows(supabase, 100), supabase.rpc("staff_app_keys")]);
  if (members.error) console.error("staff_members failed:", members.error.code, members.error.message);
  if (boxed.error) console.error("staff_app_keys failed:", boxed.error.code, boxed.error.message);
  const inBox = new Set(boxed.data ?? []);
  const isSet = (k: string) => inBox.has(k) || !!process.env[k];
  const igOn = META_KEYS.every((k) => inBox.has(k));
  const igName = igOn ? await appKey("META_IG_USERNAME") : undefined;
  const missing = KEYS.filter(([k]) => !isSet(k)).length;
  return (
    <>
      <CHead title={t("Ajustes")} sub={t("Integraciones, el equipo de Venze y el registro de todo lo que hace el equipo.")} />

      <CBox title={t("Integraciones")} right={<span className="t13 mut">{missing ? t("{n} sin configurar", { n: missing }) : t("Todo configurado")}</span>}>
        <div className="ctable-wrap"><table className="ctable">
          <thead><tr><th>{t("Clave")}</th><th>{t("Para qué sirve")}</th><th>{t("Estado")}</th><th>{t("Pegar la clave aquí")}</th></tr></thead>
          <tbody>{KEYS.map(([k, what]) => (
            <tr key={k}>
              <td><code>{k}</code></td>
              <td className="mut">{t(what)}</td>
              <td>{isSet(k) ? <span className="tag ok">{t("Configurada")}</span> : <span className="tag bad">{t("Falta")}</span>}</td>
              <td>{isBoxKey(k) ? (
                <div className="keybox">
                  <Form action={saveAppKey} className="row">
                    <input type="hidden" name="name" value={k} />
                    <input className="input" type="password" name="value" autoComplete="off" spellCheck={false} aria-label={t("Clave {k}", { k })} placeholder={inBox.has(k) ? t("Pegar una nueva para cambiarla") : t("Pega la clave")} />
                    <Submit small>{t("Guardar")}</Submit>
                  </Form>
                  {inBox.has(k) && (
                    <Form action={saveAppKey} confirm="¿Quitar esta clave? Lo que la usa se apaga hasta que pegues otra.">
                      <input type="hidden" name="name" value={k} /><input type="hidden" name="remove" value="1" />
                      <Submit small kind="sec">{t("Quitar")}</Submit>
                    </Form>
                  )}
                </div>
              ) : <span className="mut t13">{t("Solo en Vercel")}</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="t13 mut" style={{ marginTop: 10 }}>{t("Pega una clave y toca Guardar: se prueba con el proveedor y funciona al instante, sin desplegar. Nunca se vuelve a mostrar. Una clave pegada aquí reemplaza la de Vercel.")}</p>
      </CBox>

      <CBox title={t("Instagram: Reels de los clubes")} id="instagram" right={igOn ? <span className="tag ok">{t("Conectado como @{u}", { u: igName ?? "?" })}</span> : <span className="tag bad">{t("Sin conectar")}</span>}>
        <p className="t14 mut">{t("La cuenta de Instagram de Venze le pide a Meta los Reels públicos de cada club (los que pones en Clubes → Instagram oficial) y el feed los muestra con el reproductor de Instagram. No se descarga nada. Solo funciona con cuentas profesionales de los clubes.")}</p>
        {igOn ? (
          <div className="row g8 mt12">
            <Form action={disconnectInstagram} confirm="¿Desconectar Instagram? Los Reels nuevos dejan de llegar hasta que conectes otra vez.">
              <Submit small kind="sec">{t("Desconectar")}</Submit>
            </Form>
            <Link href="/admin/teams" className="t13">{t("Poner el Instagram de cada club →")}</Link>
          </div>
        ) : (
          <div className="cgrid mt12">
            <ol className="t14 stack igsteps">
              <li>{t("En la app de Instagram de Venze: Configuración → Tipo de cuenta → cámbiala a cuenta profesional (Empresa) y conéctala a la página de Facebook de Venze.")}</li>
              <li>{t("Entra a developers.facebook.com con tu Facebook → Mis apps → Crear app → tipo «Empresa» (Business). Ponle de nombre Venze.")}</li>
              <li>{t("En la app: Configuración de la app → Básica. Copia el «Identificador de la app» y la «Clave secreta» (toca Mostrar).")}</li>
              <li>{t("Herramientas → Explorador de la API Graph. Elige tu app arriba a la derecha. En Permisos agrega: instagram_basic, instagram_manage_insights, pages_show_list, pages_read_engagement y business_management.")}</li>
              <li>{t("Toca «Generate Access Token», elige la página de Venze y la cuenta de Instagram de Venze, acepta, y copia el token.")}</li>
              <li>{t("Pega los tres aquí y toca Conectar. Venze hace el token permanente; la clave secreta no se guarda.")}</li>
            </ol>
            <Form action={connectInstagram} className="stack">
              <div className="field"><label htmlFor="ig-app">{t("Identificador de la app")}</label><input id="ig-app" className="input" name="app_id" inputMode="numeric" autoComplete="off" required placeholder="1234567890123456" /></div>
              <div className="field"><label htmlFor="ig-secret">{t("Clave secreta de la app")}</label><input id="ig-secret" className="input" name="app_secret" type="password" autoComplete="off" spellCheck={false} required /></div>
              <div className="field"><label htmlFor="ig-token">{t("Token del Explorador de la API Graph")}</label><textarea id="ig-token" className="input" name="token" rows={3} autoComplete="off" spellCheck={false} required placeholder="EAA…" /></div>
              <Submit small pending={t("Conectando…")}>{t("Conectar Instagram")}</Submit>
            </Form>
          </div>
        )}
      </CBox>

      <div className="cgrid">
        <CBox title={t("Equipo de Venze")}>
          <div className="ctable-wrap"><table className="ctable"><tbody>
            {(members.data ?? []).map((m) => (
              <tr key={m.user_id}>
                <td><Link href={`/admin/players/${m.user_id}`}><span className="b">{m.display_name ?? "—"}</span> <span className="mut">@{m.handle ?? "?"}</span></Link>{m.user_id === me.id ? <span className="tag" style={{ marginLeft: 6 }}>{t("tú")}</span> : null}</td>
                <td className="num">
                  {(members.data ?? []).length > 1 && (
                    <Form action={removeStaff} className="row" confirm="¿Sacar a esta persona del equipo de Venze? Perderá el acceso a la consola.">
                      <input type="hidden" name="user" value={m.user_id} /><Submit small kind="sec">{t("Sacar del equipo")}</Submit>
                    </Form>
                  )}
                </td>
              </tr>
            ))}
          </tbody></table></div>
        </CBox>
        <CBox title={t("Agregar al equipo")}>
          <Form action={addStaff} className="stack" confirm="¿Dar acceso a la consola a esta persona? Podrá suspender jugadores y moderar contenido.">
            <div className="field"><label htmlFor="sh">{t("Usuario del jugador")}</label><input id="sh" className="input" name="handle" required maxLength={21} placeholder="@usuario" /></div>
            <p className="t12 mut">{t("Tiene que tener cuenta en Venze y ser mayor de 16. Tendrá acceso a toda la consola.")}</p>
            <Submit small pending={t("Agregando…")}>{t("Agregar")}</Submit>
          </Form>
        </CBox>
      </div>

      <CBox title={t("Registro de acciones")} id="audit">
        {audit.length === 0 ? <p className="t14 mut">{t("Todavía no hay acciones registradas.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Quién")}</th><th>{t("Qué")}</th><th>{t("A quién")}</th><th>{t("Detalle")}</th><th className="num">{t("Cuándo")}</th></tr></thead>
            <tbody>{audit.map((a) => (
              <tr key={a.id}>
                <td>@{a.actorHandle ?? "?"}</td>
                <td>{t(AUDIT_VERBS[a.action] ?? a.action)}</td>
                <td>{a.target ? <Link href={`/admin/players/${a.target}`}>@{a.targetHandle ?? "?"}</Link> : "—"}</td>
                <td className="mut">{a.detail ?? ""}</td>
                <td className="num mut">{ago(a.created_at, t)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </CBox>
    </>
  );
}
