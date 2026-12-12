import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { createEvent } from "@/app/actions/events";
import { handleScouting, markRewardPaid, postEmbed } from "@/app/actions/staff";
import { CourtPicker } from "@/components/CourtPicker";
import { TzField, WhenFields } from "@/components/LocalTime";
import { Screen } from "@/components/motion/Screen";
import { getT } from "@/lib/i18n/server";
import { TryModerator } from "@/components/TryModerator";

export default async function Admin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const t = await getT();
  const q = (await searchParams).q?.toLowerCase().replace(/[^a-z0-9_.]/g, "");
  const [disputes, reports, player, events, courts, rewards, scouts, modLog, enforced] = await Promise.all([
    supabase.from("disputes").select("id,reason,game_id,games(id,home_score,away_score,mode,tournament_id,score_reports(role,home_score,away_score))").is("resolved_at", null).order("created_at").limit(30),
    supabase.from("reports").select("id,reason,post_id,user_id,created_at,source,profiles!reports_user_id_fkey(display_name,handle)").is("handled_at", null).order("created_at").limit(50),
    q ? supabase.from("profiles").select("id,handle,display_name,player_stats(level,verified,platinum)").eq("handle", q).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("tournaments").select("id,name,status,kickoff_at,prize_paid_at,tournament_entries(count)").eq("official", true).order("kickoff_at", { ascending: false }).limit(20),
    supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60),
    supabase.from("promo_rewards").select("user_id,invites,claimed_at,paid_at,note,profiles!promo_rewards_user_id_fkey(display_name,handle)").order("claimed_at", { ascending: false }).limit(50),
    supabase.from("scouting_requests").select("user_id,created_at,handled_at,profiles!scouting_requests_user_id_fkey(display_name,handle,player_stats(games,level))").order("created_at", { ascending: false }).limit(50),
    supabase.from("moderation_log").select("id,kind,action,category,excerpt,note,created_at,profiles(display_name,handle)").order("created_at", { ascending: false }).limit(30),
    supabase.rpc("mod_enforced"),
  ]);
  const ai = { text: !!process.env.ANTHROPIC_API_KEY, images: !!process.env.OPENAI_API_KEY, signing: !!process.env.MOD_SECRET, enforced: enforced.data === true };
  return (
    <Screen>
      <Top title={t("EQUIPO VENZE")} back="/me" />
      <div className="grid2">
        <Link href="/admin/courts" className="btn sec">{t("Canchas")}</Link>
        <a href="#feed" className="btn sec">{t("Videos del feed")}</a>
      </div>
      <Link href="/admin/teams" className="btn sec mt8">{t("Equipos y sus canales de YouTube")}</Link>
      <div className="sec">{t("Eventos oficiales")}</div>
      {(events.data ?? []).length > 0 && (
        <div className="card list">{events.data!.map((ev) => (
          <Link key={ev.id} href={`/championships/${ev.id}`} className="li">
            <div className="grow"><div className="b t15 ell">{ev.name}</div><div className="t12 mut">{t("{n}/8 equipos", { n: ev.tournament_entries?.[0]?.count ?? 0 })} · {t(ev.status === "registration" ? "inscripciones" : ev.status === "bracket" ? "en juego" : "terminado")}{ev.status === "finished" ? ` · ${t(ev.prize_paid_at ? "premio pagado" : "premio sin pagar")}` : ""}</div></div>
          </Link>
        ))}</div>
      )}
      <details className="card pad mt12">
        <summary className="b t15">{t("Crear un evento oficial")}</summary>
        <Form action={createEvent} className="stack mt12">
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
      </details>
      <div className="sec" id="feed">{t("Videos para el feed")}</div>
      <Form action={postEmbed} className="card pad stack">
        <p className="t13 mut">{t("Pega el enlace de un video de TikTok o YouTube (de jugadores, creadores o canales oficiales de ligas). Se reproduce con el reproductor oficial; no se descarga nada.")}</p>
        <div className="field"><label htmlFor="em-url">{t("Enlace")}</label><input className="input" id="em-url" name="url" type="url" placeholder={t("https://www.tiktok.com/@usuario/video/...")} required /></div>
        <div className="grid2">
          <div className="field"><label htmlFor="em-author">{t("Autor (opcional)")}</label><input className="input" id="em-author" name="author" maxLength={60} placeholder={t("@creador o canal")} /></div>
          <div className="field"><label htmlFor="em-cap">{t("Texto")}</label><input className="input" id="em-cap" name="caption" maxLength={300} placeholder={t("Golazo de la fecha")} /></div>
        </div>
        <Submit pending={t("Publicando…")}>{t("Publicar en el feed")}</Submit>
      </Form>

      <div className="sec">{t("Partidos en revisión")}</div>
      {(disputes.data ?? []).length === 0 ? <Empty prop={false}>{t("No hay reclamos abiertos.")}</Empty> : disputes.data!.map((d) => (
        <div key={d.id} className="card pad mt8">
          <Link href={`/games/${d.game_id}`} className="b t15">{t("Partido")} · {d.games?.mode}</Link>
          <div className="t13 mut">{d.reason}</div>
          <div className="t13 mt8">{d.games?.score_reports?.map((r) => `${r.role}: ${r.home_score}–${r.away_score}`).join(" · ")}</div>
          <Form action={staffAction} className="row g8 mt12"><input type="hidden" name="a" value="resolve" /><input type="hidden" name="game" value={d.game_id} />
            <input className="input" name="home" type="number" min={0} placeholder={t("Local")} required /><input className="input" name="away" type="number" min={0} placeholder={t("Visita")} required />
            <Submit small>{t("Confirmar")}</Submit></Form>
        </div>
      ))}
      <div className="sec">{t("Reportes")}</div>
      {(reports.data ?? []).length === 0 ? <Empty prop={false}>{t("No hay reportes abiertos.")}</Empty> : (
        <div className="card list">{reports.data!.map((r) => (
          <div key={r.id} className="li" style={{ flexWrap: "wrap" }}>
            <div className="grow">
              <div className="row g8"><span className={`pill${r.source === "ai" ? " acc" : ""}`}>{r.source === "ai" ? t("IA · en revisión") : t("Reporte")}</span>{r.profiles && <span className="t12 mut">@{r.profiles.handle}</span>}</div>
              <div className="b t14 mt8">{r.reason}</div>
              <div className="t12 mut">{r.post_id ? <Link href={`/p/${r.post_id}`}>{t("Ver video")}</Link> : t("Jugador")}</div>
            </div>
            {r.post_id && (
              <div className="row g8">
                <Form action={staffAction}><input type="hidden" name="a" value="close" /><input type="hidden" name="report" value={r.id} /><input type="hidden" name="show" value="1" /><Submit small kind="sec">{r.source === "ai" ? t("Aprobar y publicar") : t("Está bien")}</Submit></Form>
                <Form action={staffAction}><input type="hidden" name="a" value="close" /><input type="hidden" name="report" value={r.id} /><input type="hidden" name="show" value="0" /><Submit small kind="sec">{r.source === "ai" ? t("Mantener oculto") : t("Ocultar video")}</Submit></Form>
              </div>
            )}
          </div>
        ))}</div>
      )}
      <div className="sec">{t("Moderación IA")}</div>
      <div className="card pad stack">
        <div className="row g8" style={{ flexWrap: "wrap" }}>
          <span className={`pill${ai.text ? " acc" : ""}`}>{t("Texto (Claude)")}: {ai.text ? t("activo") : t("sin configurar")}</span>
          <span className={`pill${ai.images ? " acc" : ""}`}>{t("Fotos y videos (OpenAI)")}: {ai.images ? t("activo") : t("sin configurar")}</span>
          <span className={`pill${ai.signing && ai.enforced ? " acc" : ""}`}>{t("Bloqueo en la base de datos")}: {ai.enforced ? t("activo") : t("apagado")}</span>
        </div>
        <p className="t12 mut">{t("La IA bloquea mensajes, comentarios y nombres que rompen las reglas, y deja en revisión las fotos y videos dudosos. Nunca suspende a nadie: eso lo decide el equipo.")}</p>
      </div>
      <TryModerator />
      {(modLog.data ?? []).length > 0 && (
        <div className="card list mt8">{modLog.data!.map((l) => (
          <div key={l.id} className="li"><div className="grow">
            <div className="row g8"><span className="pill">{t(l.action === "held" ? "En revisión" : "Bloqueado")}</span><span className="t12 mut">{t(({ message: "Mensaje", comment: "Comentario", post: "Publicación", profile: "Perfil", team: "Equipo" } as Record<string, string>)[l.kind] ?? l.kind)} · {l.category}{l.profiles ? ` · @${l.profiles.handle}` : ""}</span></div>
            {l.excerpt && <div className="t14 mt8">“{l.excerpt}”</div>}
            {l.note && <div className="t12 mut mt8">{l.note}</div>}
          </div></div>
        ))}</div>
      )}

      <div className="sec">{t("Jugador")}</div>
      <form className="row g8"><input className="input" name="q" defaultValue={q} placeholder={t("usuario")} /><button className="btn sec inline">{t("Buscar")}</button></form>
      {player.data && (
        <div className="card pad mt8">
          <div className="b t15">{player.data.display_name} · @{player.data.handle} · {t("Nivel {n}", { n: player.data.player_stats?.level ?? "" })}</div>
          <div className="grid2 mt12">
            <Form action={staffAction}><input type="hidden" name="a" value="verify" /><input type="hidden" name="user" value={player.data.id} /><input type="hidden" name="v" value={player.data.player_stats?.verified ? "0" : "1"} /><Submit small kind="sec">{t(player.data.player_stats?.verified ? "Quitar verificado" : "Verificar")}</Submit></Form>
            {!player.data.player_stats?.platinum && <Form action={staffAction}><input type="hidden" name="a" value="invite" /><input type="hidden" name="user" value={player.data.id} /><Submit small kind="sec">{t("Invitar a Major")}</Submit></Form>}
          </div>
        </div>
      )}
      <div className="sec" id="promo">{t("Premios del primer partido")}</div>
      {(rewards.data ?? []).length === 0 ? <Empty prop={false}>{t("Nadie pidió su premio todavía.")}</Empty> : (
        <div className="card list">{rewards.data!.map((r) => (
          <div key={r.user_id} className="li">
            <div className="grow"><div className="b t14">{r.profiles?.display_name} · @{r.profiles?.handle}</div>
              <div className="t12 mut">{t("{n} amigos verificados", { n: r.invites })}{r.paid_at ? ` · ${t("Pagado")}${r.note ? `: ${r.note}` : ""}` : ""}</div></div>
            {!r.paid_at && <Form action={markRewardPaid} className="row g8"><input type="hidden" name="user" value={r.user_id} />
              <input className="input" name="note" placeholder={t("Cómo se pagó")} maxLength={200} style={{ height: 38, width: 130 }} /><Submit small>{t("Pagado")}</Submit></Form>}
          </div>
        ))}</div>
      )}
      <div className="sec" id="scouting">{t("Pedidos de scouting")}</div>
      {(scouts.data ?? []).length === 0 ? <Empty prop={false}>{t("No hay pedidos de scouting.")}</Empty> : (
        <div className="card list">{scouts.data!.map((r) => (
          <div key={r.user_id} className="li">
            <Link href={`/u/${r.profiles?.handle}`} className="grow"><div className="b t14">{r.profiles?.display_name} · @{r.profiles?.handle}</div>
              <div className="t12 mut">{t("{n} partidos · nivel {l}", { n: r.profiles?.player_stats?.games ?? 0, l: r.profiles?.player_stats?.level ?? 0 })}{r.handled_at ? ` · ${t("Atendido")}` : ""}</div></Link>
            {!r.handled_at && <Form action={handleScouting}><input type="hidden" name="user" value={r.user_id} /><Submit small kind="sec">{t("Atendido")}</Submit></Form>}
          </div>
        ))}</div>
      )}
    </Screen>
  );
}
