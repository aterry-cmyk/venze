import Link from "@/components/motion/Go";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { createEvent } from "@/app/actions/events";
import { postEmbed } from "@/app/actions/staff";
import { CourtPicker } from "@/components/CourtPicker";
import { TzField, WhenFields } from "@/components/LocalTime";
import { Screen } from "@/components/motion/Screen";

export default async function Admin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const q = (await searchParams).q?.toLowerCase().replace(/[^a-z0-9_.]/g, "");
  const [disputes, reports, player, events, courts] = await Promise.all([
    supabase.from("disputes").select("id,reason,game_id,games(id,home_score,away_score,mode,tournament_id,score_reports(role,home_score,away_score))").is("resolved_at", null).order("created_at").limit(30),
    supabase.from("reports").select("id,reason,post_id,user_id,created_at").is("handled_at", null).order("created_at").limit(50),
    q ? supabase.from("profiles").select("id,handle,display_name,player_stats(level,verified,platinum)").eq("handle", q).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("tournaments").select("id,name,status,kickoff_at,prize_paid_at,tournament_entries(count)").eq("official", true).order("kickoff_at", { ascending: false }).limit(20),
    supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60),
  ]);
  return (
    <Screen>
      <Top title="EQUIPO VENZE" back="/me" />
      <div className="grid2">
        <Link href="/admin/courts" className="btn sec">Canchas</Link>
        <a href="#feed" className="btn sec">Videos del feed</a>
      </div>
      <Link href="/admin/teams" className="btn sec mt8">Equipos y sus canales de YouTube</Link>
      <div className="sec">Eventos oficiales</div>
      {(events.data ?? []).length > 0 && (
        <div className="card list">{events.data!.map((t) => (
          <Link key={t.id} href={`/championships/${t.id}`} className="li">
            <div className="grow"><div className="b t15 ell">{t.name}</div><div className="t12 mut">{t.tournament_entries?.[0]?.count ?? 0}/8 equipos · {t.status === "registration" ? "inscripciones" : t.status === "bracket" ? "en juego" : "terminado"}{t.status === "finished" ? (t.prize_paid_at ? " · premio pagado" : " · premio sin pagar") : ""}</div></div>
          </Link>
        ))}</div>
      )}
      <details className="card pad mt12">
        <summary className="b t15">Crear un evento oficial</summary>
        <Form action={createEvent} className="stack mt12">
          <p className="t13 mut">8 equipos, dos grupos de cuatro, los dos primeros a semis y luego la final. Entrada libre; tú pones el premio. Los equipos se inscriben como equipo, o se arman en un draft en vivo con 8 capitanes y jugadores que se inscriben solos.</p>
          <div className="field"><label htmlFor="ev-name">Nombre</label><input className="input" id="ev-name" name="name" minLength={3} maxLength={50} placeholder="Copa Venze · Surco" required /></div>
          <div className="field"><label htmlFor="ev-slug">Enlace público</label><input className="input" id="ev-slug" name="slug" pattern="[a-z0-9-]{3,40}" placeholder="copa-venze-surco" required /><small className="t12 mut">venze-app.vercel.app/e/&lt;esto&gt; · minúsculas, números y guiones</small></div>
          <div className="grid2">
            <div className="field"><label htmlFor="ev-format">Formato</label><select className="input" id="ev-format" name="format" defaultValue="5v5">{["3v3", "5v5", "7v7"].map((f) => <option key={f}>{f}</option>)}</select></div>
            <div className="field"><label htmlFor="ev-age">Edad mínima</label><input className="input" id="ev-age" name="min_age" type="number" min={16} max={30} defaultValue={18} required /></div>
          </div>
          <CourtPicker fallback={courts.data ?? []} />
          <TzField />
          <WhenFields dateLabel="Día del evento" timeLabel="Primer partido" ahead={60 * 24 * 14} />
          <div className="field"><label htmlFor="ev-close">Cierre de inscripciones</label><select className="input" id="ev-close" name="close_hours" defaultValue="24">
            <option value="2">2 horas antes</option><option value="24">1 día antes</option><option value="72">3 días antes</option><option value="168">1 semana antes</option>
          </select></div>
          <div className="field"><label htmlFor="ev-prize">Premio</label><input className="input" id="ev-prize" name="prize" maxLength={80} defaultValue="$500 + trofeo" /></div>
          <div className="field"><label htmlFor="ev-desc">Descripción</label><textarea className="input" id="ev-desc" name="description" maxLength={600} rows={3} placeholder="Ocho equipos. Una noche. Grupos, semis, final." /></div>
          <div className="field"><label htmlFor="ev-venue">En la cancha</label><input className="input" id="ev-venue" name="venue_note" maxLength={120} placeholder="Entrada por la Av. Benavides · llegar 30 min antes" /></div>
          <div className="field"><label>Cómo se arman los equipos</label><div className="seg">
            <label><input type="radio" name="entry" value="crews" defaultChecked /><span>Se inscriben equipos</span></label>
            <label><input type="radio" name="entry" value="draft" /><span>Draft de jugadores</span></label>
          </div></div>
          <details className="card pad">
            <summary className="b t14">Ajustes del draft (solo draft)</summary>
            <div className="stack mt12">
              <div className="field"><label htmlFor="ev-draft">Noche del draft</label><select className="input" id="ev-draft" name="draft_hours" defaultValue="72">
                <option value="2">2 horas antes del inicio</option><option value="24">1 día antes</option><option value="72">3 días antes</option><option value="168">1 semana antes</option>
              </select><small className="t12 mut">Las inscripciones cierran cuando empiezas el draft. El cierre de arriba no aplica.</small></div>
              <div className="grid2">
                <div className="field"><label htmlFor="ev-rounds">Rondas</label><select className="input" id="ev-rounds" name="rounds" defaultValue="6">{[2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} (equipo de {n + 1})</option>)}</select></div>
                <div className="field"><label htmlFor="ev-clock">Tiempo por elección</label><select className="input" id="ev-clock" name="pick_seconds" defaultValue="90">{[45, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n}s</option>)}</select></div>
              </div>
            </div>
          </details>
          <label className="row g8 t14"><input type="checkbox" name="invite_only" className="check" /> Solo por invitación (eventos de equipos: Venze inscribe a los equipos, p. ej. la Final Four)</label>
          <Submit pending="Creando…">Crear evento</Submit>
        </Form>
      </details>
      <div className="sec" id="feed">Videos para el feed</div>
      <Form action={postEmbed} className="card pad stack">
        <p className="t13 mut">Pega el enlace de un video de TikTok o YouTube (de jugadores, creadores o canales oficiales de ligas). Se reproduce con el reproductor oficial; no se descarga nada.</p>
        <div className="field"><label htmlFor="em-url">Enlace</label><input className="input" id="em-url" name="url" type="url" placeholder="https://www.tiktok.com/@usuario/video/..." required /></div>
        <div className="grid2">
          <div className="field"><label htmlFor="em-author">Autor (opcional)</label><input className="input" id="em-author" name="author" maxLength={60} placeholder="@creador o canal" /></div>
          <div className="field"><label htmlFor="em-cap">Texto</label><input className="input" id="em-cap" name="caption" maxLength={300} placeholder="Golazo de la fecha" /></div>
        </div>
        <Submit pending="Publicando…">Publicar en el feed</Submit>
      </Form>

      <div className="sec">Partidos en revisión</div>
      {(disputes.data ?? []).length === 0 ? <Empty>No hay reclamos abiertos.</Empty> : disputes.data!.map((d) => (
        <div key={d.id} className="card pad mt8">
          <Link href={`/games/${d.game_id}`} className="b t15">Partido · {d.games?.mode}</Link>
          <div className="t13 mut">{d.reason}</div>
          <div className="t13 mt8">{d.games?.score_reports?.map((r) => `${r.role}: ${r.home_score}–${r.away_score}`).join(" · ")}</div>
          <Form action={staffAction} className="row g8 mt12"><input type="hidden" name="a" value="resolve" /><input type="hidden" name="game" value={d.game_id} />
            <input className="input" name="home" type="number" min={0} placeholder="Local" required /><input className="input" name="away" type="number" min={0} placeholder="Visita" required />
            <Submit small>Confirmar</Submit></Form>
        </div>
      ))}
      <div className="sec">Reportes</div>
      {(reports.data ?? []).length === 0 ? <Empty>No hay reportes abiertos.</Empty> : (
        <div className="card list">{reports.data!.map((r) => (
          <div key={r.id} className="li"><div className="grow"><div className="b t14">{r.reason}</div><div className="t12 mut">{r.post_id ? <Link href={`/p/${r.post_id}`}>Video</Link> : "Jugador"}</div></div>
            {r.post_id && <Form action={staffAction} className=""><input type="hidden" name="a" value="hide" /><input type="hidden" name="post" value={r.post_id} /><Submit small kind="sec">Ocultar video</Submit></Form>}
          </div>
        ))}</div>
      )}
      <div className="sec">Jugador</div>
      <form className="row g8"><input className="input" name="q" defaultValue={q} placeholder="usuario" /><button className="btn sec inline">Buscar</button></form>
      {player.data && (
        <div className="card pad mt8">
          <div className="b t15">{player.data.display_name} · @{player.data.handle} · Nivel {player.data.player_stats?.level}</div>
          <div className="grid2 mt12">
            <Form action={staffAction}><input type="hidden" name="a" value="verify" /><input type="hidden" name="user" value={player.data.id} /><input type="hidden" name="v" value={player.data.player_stats?.verified ? "0" : "1"} /><Submit small kind="sec">{player.data.player_stats?.verified ? "Quitar verificado" : "Verificar"}</Submit></Form>
            {!player.data.player_stats?.platinum && <Form action={staffAction}><input type="hidden" name="a" value="invite" /><input type="hidden" name="user" value={player.data.id} /><Submit small kind="sec">Invitar a Platinum</Submit></Form>}
          </div>
        </div>
      )}
    </Screen>
  );
}
