import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { liftSuspension, setPostHidden, suspendPlayer } from "@/app/actions/console";
import { AUDIT_VERBS, auditRows } from "@/lib/console";
import { COUNTRIES, isCountry } from "@/lib/areas/countries";
import { tierFor, TIERS } from "@/lib/tiers";
import { CBox, CHead, GAME_STATUS, Kpi, ago } from "@/components/console/ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Console: one player — who they are, how they play, what's been reported, and the staff tools. */
export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await db();
  const t = await getT();
  const [p, s, crew, games, reports, mod, invite, audit, posts] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("player_stats").select("*").eq("user_id", id).maybeSingle(),
    supabase.from("crew_members").select("role,crews(id,name,tag)").eq("user_id", id).maybeSingle(),
    supabase.from("game_players").select("joined_at,checked_in_at,side,games(id,mode,starts_at,status,home_score,away_score,cost_total)").eq("user_id", id).order("joined_at", { ascending: false }).limit(10),
    supabase.from("reports").select("id,reason,source,created_at,handled_at,post_id").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    supabase.from("moderation_log").select("id,kind,action,category,excerpt,created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    supabase.from("platinum_invites").select("user_id").eq("user_id", id).maybeSingle(),
    auditRows(supabase, 100),
    supabase.from("posts").select("id,caption,media_kind,embed_kind,is_goal,hidden,views,created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(12),
  ]);
  if (!p.data || !s.data) notFound();
  const pr = p.data, st = s.data;
  const tier = tierFor(st.level, st.platinum);
  const susp = st.suspended_until && new Date(st.suspended_until) > new Date();
  const until = susp ? new Date(st.suspended_until!).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" }) : "";
  const country = isCountry(pr.country) ? t(COUNTRIES[pr.country].name) : pr.country;
  const mine = audit.filter((a) => a.target === id).slice(0, 10);
  return (
    <>
      <CHead title={pr.display_name} sub={`@${pr.handle} · ${[pr.area, pr.state, country].filter(Boolean).join(", ")}`} back={{ href: "/admin/players", label: t("Jugadores") }}>
        <Link href={`/u/${pr.handle}`} className="btn sec sm inline">{t("Ver perfil público")}</Link>
      </CHead>

      <div className="chips" style={{ marginBottom: 16 }}>
        <span className="tag">{TIERS[tier].name} · {t("Nivel {n}", { n: st.level })}</span>
        {susp && <span className="tag bad">{t("Suspendido hasta el {d}", { d: until })}</span>}
        {st.verified && <span className="tag ok">{t("Verificado")}</span>}
        {pr.is_minor && <span className="tag">{t("Menor de 16")}</span>}
        {invite.data && <span className="tag ok">{t("Invitado a Major")}</span>}
        {crew.data?.crews && <span className="tag">{crew.data.crews.name} ({crew.data.crews.tag}) · {t(crew.data.role === "captain" ? "Capitán" : "Jugador")}</span>}
      </div>

      <div className="kpis">
        <Kpi label={t("Puntos")} value={st.points} />
        <Kpi label={t("Partidos")} value={st.games} note={t("{w} G · {d} E · {l} P", { w: st.wins, d: st.draws, l: st.losses })} />
        <Kpi label={t("MVP")} value={st.mvps} />
        <Kpi label={t("Fair play")} value={`${st.fair_play}%`} note={t("{n} faltas · {s} suspensiones", { n: st.no_shows, s: st.suspensions })} tone={st.fair_play < 60 ? "warn" : undefined} />
      </div>

      <div className="cgrid">
        <CBox title={susp ? t("Suspensión") : t("Suspender")}>
          {susp ? (
            <Form action={liftSuspension} className="stack">
              <p className="t14">{t("No puede unirse a partidos hasta el {d}.", { d: until })}</p>
              <input type="hidden" name="user" value={id} />
              <Submit small kind="sec" pending={t("Levantando…")}>{t("Levantar la suspensión")}</Submit>
            </Form>
          ) : (
            <Form action={suspendPlayer} className="stack" confirm="¿Suspender a este jugador? Le llegará un aviso con el motivo.">
              <input type="hidden" name="user" value={id} />
              <div className="grid2">
                <div className="field"><label htmlFor="sd">{t("Días")}</label>
                  <select id="sd" className="input" name="days" defaultValue="7">{[1, 3, 7, 14, 30, 90, 365].map((d) => <option key={d} value={d}>{t("{n} días", { n: d })}</option>)}</select></div>
                <div className="field"><label htmlFor="sr">{t("Motivo (lo verá el jugador)")}</label><input id="sr" className="input" name="reason" minLength={3} maxLength={200} required placeholder={t("Insultos en el chat del partido")} /></div>
              </div>
              <Submit small kind="danger" pending={t("Suspendiendo…")}>{t("Suspender")}</Submit>
            </Form>
          )}
        </CBox>
        <CBox title={t("Herramientas")}>
          <div className="row g8" style={{ flexWrap: "wrap" }}>
            <Form action={staffAction} className="row"><input type="hidden" name="a" value="verify" /><input type="hidden" name="user" value={id} /><input type="hidden" name="v" value={st.verified ? "0" : "1"} />
              <Submit small kind="sec">{t(st.verified ? "Quitar verificado" : "Verificar")}</Submit></Form>
            {!st.platinum && !invite.data && <Form action={staffAction} className="row" confirm="¿Invitar a este jugador a Major League Venze?"><input type="hidden" name="a" value="invite" /><input type="hidden" name="user" value={id} />
              <Submit small kind="sec">{t("Invitar a Major")}</Submit></Form>}
          </div>
          <p className="t12 mut" style={{ marginTop: 10 }}>{t("Se unió {x} · posición {p} · pie {f}", { x: ago(pr.created_at, t), p: pr.position ?? "—", f: pr.foot ?? "—" })}</p>
        </CBox>
      </div>

      <CBox title={t("Últimos partidos")}>
        {(games.data ?? []).length === 0 ? <p className="t14 mut">{t("Todavía no jugó.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Partido")}</th><th>{t("Cuándo")}</th><th>{t("Estado")}</th><th>{t("Resultado")}</th><th>{t("Check-in")}</th></tr></thead>
            <tbody>{games.data!.map((g) => g.games && (
              <tr key={g.games.id}>
                <td><Link href={`/games/${g.games.id}`}>{g.games.mode} · {Number(g.games.cost_total) > 0 ? t("Con pago") : t("Sin pago")}</Link></td>
                <td className="mut">{ago(g.games.starts_at, t)}</td>
                <td>{t(GAME_STATUS[g.games.status] ?? g.games.status)}</td>
                <td>{g.games.home_score != null ? `${g.games.home_score}–${g.games.away_score}` : "—"}</td>
                <td>{g.checked_in_at ? <span className="tag ok">{t("Sí")}</span> : <span className="tag">{t("No")}</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </CBox>

      <div className="cgrid">
        <CBox title={t("Reportes sobre este jugador")}>
          {(reports.data ?? []).length === 0 ? <p className="t14 mut">{t("Ninguno.")}</p> : reports.data!.map((r) => (
            <div key={r.id} className="t14" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <span className={`tag${r.handled_at ? "" : " bad"}`}>{r.source === "ai" ? t("IA") : t("Reporte")}{r.handled_at ? ` · ${t("cerrado")}` : ""}</span> {r.reason} <span className="mut">· {ago(r.created_at, t)}</span>
            </div>
          ))}
        </CBox>
        <CBox title={t("Bloqueado por la IA")}>
          {(mod.data ?? []).length === 0 ? <p className="t14 mut">{t("Nada.")}</p> : mod.data!.map((m) => (
            <div key={m.id} className="t14" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <span className="tag">{m.category}</span> {m.excerpt ? `“${m.excerpt}”` : ""} <span className="mut">· {ago(m.created_at, t)}</span>
            </div>
          ))}
        </CBox>
      </div>

      <CBox title={t("Publicaciones")}>
        {(posts.data ?? []).length === 0 ? <p className="t14 mut">{t("No publicó nada todavía.")}</p> : (
          <div className="ctable-wrap"><table className="ctable"><tbody>
            {posts.data!.map((v) => (
              <tr key={v.id}>
                <td><Link href={`/p/${v.id}`}>{v.caption || t("Sin texto")}</Link></td>
                <td><div className="chips">
                  <span className="tag">{v.embed_kind ? ({ tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" }[v.embed_kind] ?? v.embed_kind) : t(v.media_kind === "video" ? "Video" : "Foto")}</span>
                  {v.is_goal && <span className="tag ok">{t("Gol")}</span>}
                  {v.hidden && <span className="tag bad">{t("oculto")}</span>}
                </div></td>
                <td className="num">{t("{n} vistas", { n: v.views ?? 0 })}</td>
                <td className="num mut">{ago(v.created_at, t)}</td>
                <td className="num">
                  <Form action={setPostHidden} className="row" confirm={v.hidden ? undefined : "¿Ocultar esta publicación del feed?"}>
                    <input type="hidden" name="post" value={v.id} /><input type="hidden" name="hide" value={v.hidden ? "0" : "1"} />
                    <Submit small kind="sec">{t(v.hidden ? "Mostrar" : "Ocultar")}</Submit>
                  </Form>
                </td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </CBox>

      <CBox title={t("Acciones del equipo sobre este jugador")}>
        {mine.length === 0 ? <p className="t14 mut">{t("Ninguna todavía.")}</p> : mine.map((a) => (
          <div key={a.id} className="t14" style={{ padding: "6px 0" }}>@{a.actorHandle ?? "?"} {t(AUDIT_VERBS[a.action] ?? a.action)} @{pr.handle}{a.detail ? <span className="mut"> · {a.detail}</span> : null} <span className="mut">· {ago(a.created_at, t)}</span></div>
        ))}
      </CBox>
    </>
  );
}
