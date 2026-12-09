import Link from "@/components/motion/Go";
import { headers } from "next/headers";
import { Crest } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { LocalTime } from "@/components/LocalTime";
import { EventBoard, EventHero } from "@/components/EventBoard";
import { acceptWaiver, markPrizePaid, registerCrew, staffRegisterCrew, startEvent, withdrawCrew } from "@/app/actions/events";
import { addDraftTeam, enterDraft, leaveDraft, removeDraftTeam, startDraft } from "@/app/actions/draft";
import { POSITIONS } from "@/lib/draft";
import { WAIVER, registrationOpen, type PublicEvent } from "@/lib/events";
import { qrSvg } from "@/lib/qr";
import type { Me } from "@/lib/me";
import type { Row } from "@/lib/database.types";
import { db } from "@/lib/supabase/server";
import { must } from "@/lib/must";

type Supa = Awaited<ReturnType<typeof db>>;

/** An official Venze event, seen from inside the app: register, sign the waiver, run it. */
export async function EventView({ t, me, supabase, staffCrewTag }: { t: Row<"tournaments">; me: Me; supabase: Supa; staffCrewTag?: string }) {
  const { data } = must(await supabase.rpc("public_event", { p_slug: t.slug! }), "public_event");
  const e = data as unknown as PublicEvent;
  const myCrew = me.crew;
  const captain = myCrew?.role === "captain";
  const canRun = me.staff || t.created_by === me.id;
  const open = registrationOpen(e);
  const draft = t.entry === "draft";
  const entered = !draft && !!myCrew && e.crews.some((c) => c.tag === myCrew.tag);

  const [mine, roster, members, code, staffCrew, pool, teams] = await Promise.all([
    supabase.from("tournament_roster").select("crew_id,waiver_accepted_at,checked_in_at").eq("tournament_id", t.id).eq("user_id", me.id).maybeSingle(),
    myCrew ? supabase.from("tournament_roster").select("user_id,waiver_accepted_at,checked_in_at,profiles(display_name)").eq("tournament_id", t.id).eq("crew_id", myCrew.id) : null,
    captain && open && !t.invite_only ? supabase.from("crew_members").select("user_id,role,profiles(display_name,handle)").eq("crew_id", myCrew!.id).limit(40) : null,
    canRun && e.status !== "finished" ? supabase.rpc("event_code", { p_t: t.id }) : null,
    me.staff && staffCrewTag && !draft ? supabase.from("crews").select("id,name,tag,crew_members(user_id,profiles(display_name))").eq("tag", staffCrewTag.toUpperCase()).maybeSingle() : null,
    draft ? supabase.from("draft_pool").select("user_id").eq("tournament_id", t.id).eq("user_id", me.id).maybeSingle() : null,
    draft ? supabase.from("tournament_roster").select("crew_id,crews(name,tag),profiles(display_name,handle)").eq("tournament_id", t.id).eq("captain", true) : null,
  ]);
  const myTeam = draft && mine.data ? (teams?.data ?? []).find((x) => x.crew_id === mine.data!.crew_id)?.crews : null;
  const onRoster = new Set((roster?.data ?? []).map((r) => r.user_id));
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const checkInUrl = code?.data ? `${origin}/e/${e.slug}/in?code=${code.data}` : null;
  const qr = checkInUrl ? await qrSvg(checkInUrl) : null;

  return (
    <>
      <EventHero e={e} prizePaid={!!t.prize_paid_at} />
      <Link href={`/e/${e.slug}`} className="btn sec mt12"><Icon name="share" size={16} /> Página pública para compartir</Link>

      {draft && (
        <>
          <Link href={`/e/${e.slug}/draft`} className={`btn ${t.draft_state === "live" ? "pri" : "sec"} mt12`}>
            {t.draft_state === "live" ? "El draft está en vivo · míralo" : t.draft_state === "done" ? "Ver resultados del draft" : "Sala del draft"}
          </Link>
          <div className="card paper pad mt12 stack">
            <div className="b t15">Cómo funciona este evento</div>
            <p className="t14 lh155">Te inscribes solo, sin equipo. Venze nombra {e.size} capitanes y en la noche del draft eligen a sus jugadores en vivo, uno por uno{t.draft_at ? <>, desde el <LocalTime iso={t.draft_at} /></> : null}. {t.pick_seconds} s por elección, {t.draft_rounds} rondas, en serpiente.</p>
          </div>
          {myTeam && <div className="card pad mt12 row g12"><Crest tag={myTeam.tag} size={40} /><div className="grow t14"><b>Juegas por {myTeam.name}.</b> <span className="mut">{mine.data?.checked_in_at ? "Check-in listo." : "Escanea el QR en la cancha para hacer check-in."}</span></div></div>}
          {pool?.data && t.draft_state === "pool" && (
            <Form action={leaveDraft} className="card pad mt12 stack">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">Estás en el draft</div>
              <p className="t13 mut">Los capitanes verán tu nombre, nivel y posición. Mira la sala del draft esa noche: te avisamos cuando te elijan.</p>
              <Submit kind="sec" small>Salir del draft</Submit>
            </Form>
          )}
          {!pool?.data && !mine.data && open && (
            <>
              <div className="sec">Inscríbete al draft</div>
              <Form action={enterDraft} className="stack">
                <input type="hidden" name="t" value={t.id} />
                <div className="field"><label htmlFor="dr-pos">Posición</label><select className="input" id="dr-pos" name="position" defaultValue={me.profile.position ?? ""}>
                  <option value="">Cualquiera</option>{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></div>
                <div className="field"><label htmlFor="dr-pitch">Tu mensaje para los capitanes</label><input className="input" id="dr-pitch" name="pitch" maxLength={140} placeholder="Zurdo, no paro de correr." /></div>
                <div className="card paper waiver"><ol>{WAIVER.map((p) => <li key={p}>{p}</li>)}</ol></div>
                <label className="row g8 t14"><input type="checkbox" name="agree" className="check" required /> Acepto el deslinde y que mi nombre, nivel y posición se muestren en el tablero público del draft</label>
                <Submit pending="Inscribiendo…">Inscribirme al draft</Submit>
              </Form>
            </>
          )}
        </>
      )}

      {/* the player */}
      {!draft && mine.data && !mine.data.waiver_accepted_at && (
        <>
          <div className="sec">Tu deslinde</div>
          <div className="card paper waiver"><ol>{WAIVER.map((p) => <li key={p}>{p}</li>)}</ol></div>
          <Form action={acceptWaiver} className="stack mt12">
            <input type="hidden" name="t" value={t.id} />
            <label className="row g8 t14"><input type="checkbox" name="agree" className="check" required /> Lo leí y acepto</label>
            <Submit pending="Guardando…">Aceptar deslinde</Submit>
          </Form>
        </>
      )}
      {!draft && mine.data?.waiver_accepted_at && (
        <div className="card pad mt12 row g12">
          <Icon name="check" />
          <div className="grow t14"><b>Estás en la lista.</b> <span className="mut">Deslinde aceptado{mine.data.checked_in_at ? " · check-in listo" : ". Escanea el QR en la cancha para hacer check-in."}</span></div>
        </div>
      )}

      {/* the captain */}
      {!draft && captain && open && !t.invite_only && members?.data && (
        <>
          <div className="sec">{entered ? "Tu lista" : `Inscribir a ${myCrew!.name}`}</div>
          <Form action={registerCrew} className="stack">
            <input type="hidden" name="t" value={t.id} />
            <div className="card list">
              {members.data.map((m) => (
                <label key={m.user_id} className="ev-roster">
                  <input type="checkbox" name="u" value={m.user_id} className="check" defaultChecked={entered ? onRoster.has(m.user_id) : true} />
                  <span className="b t14 grow ell">{m.profiles?.display_name ?? "Jugador"}</span>
                  {m.role === "captain" && <span className="pill acc">Capitán</span>}
                </label>
              ))}
            </div>
            <p className="t12 mut">Elige de {t.roster_min} a {t.roster_max} jugadores, todos con {e.min_age} años o más el día del evento. Cada uno acepta el deslinde en la app antes de jugar.</p>
            <Submit pending="Saving…">{entered ? "Actualizar lista" : `Inscribir a ${myCrew!.name}`}</Submit>
          </Form>
          {entered && <Form action={withdrawCrew} className="mt8"><input type="hidden" name="t" value={t.id} /><Submit kind="sec">Retirar al equipo</Submit></Form>}
        </>
      )}
      {captain && entered && (roster?.data ?? []).length > 0 && (
        <>
          <div className="sec">Waivers · {(roster!.data ?? []).filter((r) => r.waiver_accepted_at).length}/{roster!.data!.length}</div>
          <div className="card list">
            {roster!.data!.map((r) => (
              <div key={r.user_id} className="li">
                <span className="b t14 grow ell">{r.profiles?.display_name ?? "Jugador"}</span>
                <span className={`pill ${r.waiver_accepted_at ? "acc" : ""}`}>{r.checked_in_at ? "Check-in" : r.waiver_accepted_at ? "Aceptó" : "Pendiente"}</span>
              </div>
            ))}
          </div>
          <p className="t12 mut mt8">El equipo necesita {t.roster_min} deslindes aceptados antes del inicio para jugar.</p>
        </>
      )}
      {!draft && !myCrew && open && !t.invite_only && <p className="t13 mut mt12">Los capitanes inscriben a su equipo. <Link href="/crew" className="ul">Busca o arma un equipo</Link>.</p>}
      {!draft && myCrew && !captain && !entered && open && !t.invite_only && <p className="t13 mut mt12">Pídele a tu capitán que inscriba a {myCrew.name}.</p>}
      {!draft && t.invite_only && e.status === "registration" && !entered && <p className="t13 mut mt12">Solo por invitación: Venze inscribe a los equipos clasificados.</p>}

      {/* the organiser */}
      {canRun && (
        <>
          <div className="sec">Organizar el evento</div>
          {qr && (
            <div className="card pad stack">
              <div className="b t15">QR de check-in</div>
              <p className="t13 mut">Imprímelo o muéstralo en la cancha. Los jugadores lo escanean, entran y quedan con check-in para todos sus partidos. Abre 3 horas antes del inicio.</p>
              <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
              <div className="center mono">Código {code!.data}</div>
            </div>
          )}
          {draft && me.staff && t.draft_state === "pool" && (
            <div className="card pad stack mt12">
              <div className="b t15">Capitanes · {(teams?.data ?? []).length}/{e.size}</div>
              <p className="t13 mut">Nombra {e.size} capitanes del draft ({e.pool} inscritos). Cada capitán lidera un equipo; el orden se sortea al empezar el draft.</p>
              {(teams?.data ?? []).length > 0 && (
                <div className="card list">
                  {teams!.data!.map((x) => (
                    <Form key={x.crew_id} action={removeDraftTeam} className="li">
                      <input type="hidden" name="t" value={t.id} /><input type="hidden" name="crew" value={x.crew_id} />
                      <Crest tag={x.crews?.tag ?? "?"} size={30} />
                      <div className="grow" style={{ minWidth: 0 }}><div className="b t14 ell">{x.crews?.name}</div><div className="t12 mut">@{x.profiles?.handle}</div></div>
                      <Submit small kind="sec">Quitar</Submit>
                    </Form>
                  ))}
                </div>
              )}
              {(teams?.data ?? []).length < e.size && (
                <Form action={addDraftTeam} className="stack">
                  <input type="hidden" name="t" value={t.id} />
                  <div className="field"><label htmlFor="cap-h">Capitán (usuario, debe estar inscrito)</label><input className="input" id="cap-h" name="captain" placeholder="@usuario" required /></div>
                  <div className="grid2">
                    <div className="field"><label htmlFor="cap-n">Nombre del equipo</label><input className="input" id="cap-n" name="name" minLength={3} maxLength={30} required /></div>
                    <div className="field"><label htmlFor="cap-t">Sigla</label><input className="input" id="cap-t" name="tag" pattern="[A-Za-z0-9]{2,3}" maxLength={3} placeholder="NS" required /></div>
                  </div>
                  <Submit small kind="sec">Nombrar capitán</Submit>
                </Form>
              )}
              <Form action={startDraft} className="stack"><input type="hidden" name="t" value={t.id} /><Submit pending="Empezando…">Empezar el draft</Submit></Form>
            </div>
          )}
          {e.status === "registration" && (!draft || t.draft_state === "done") && (
            <Form action={startEvent} className="card pad stack mt12">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">Sortear los grupos</div>
              <p className="t13 mut">Necesita los {e.size} equipos, cada uno con {t.roster_min} deslindes aceptados. Los grupos A y B se sortean; los partidos de grupo van cada 30 minutos en dos canchas desde el inicio, semis a la 1h40 y final a las 2h20.</p>
              <Submit kind="sec" pending="Sorteando…">Empezar el evento</Submit>
            </Form>
          )}
          {me.staff && e.status === "finished" && !t.prize_paid_at && (
            <Form action={markPrizePaid} className="card pad stack mt12">
              <input type="hidden" name="t" value={t.id} />
              <div className="b t15">Premio</div>
              <p className="t13 mut">Paga al capitán ganador fuera de la app y luego regístralo aquí.</p>
              <Submit kind="sec">Marcar premio pagado</Submit>
            </Form>
          )}
          {me.staff && e.status === "registration" && !draft && (
            <div className="card pad stack mt12">
              <div className="b t15">Inscribir a un equipo</div>
              <p className="t13 mut">Para equipos invitados o clasificados. Cada jugador igual acepta el deslinde.</p>
              <form className="row g8"><input className="input" name="crew" defaultValue={staffCrewTag} placeholder="Sigla" maxLength={4} /><button className="btn sec inline">Buscar</button></form>
              {staffCrewTag && !staffCrew?.data && <p className="t13 mut">No hay equipo con esa sigla.</p>}
              {staffCrew?.data && (
                <Form action={staffRegisterCrew} className="stack">
                  <input type="hidden" name="t" value={t.id} /><input type="hidden" name="crew" value={staffCrew.data.id} />
                  <div className="row g8"><Crest tag={staffCrew.data.tag} size={30} /><span className="b">{staffCrew.data.name}</span></div>
                  <div className="card list">
                    {staffCrew.data.crew_members.map((m) => (
                      <label key={m.user_id} className="ev-roster"><input type="checkbox" name="u" value={m.user_id} className="check" defaultChecked /><span className="t14 grow ell">{m.profiles?.display_name ?? "Jugador"}</span></label>
                    ))}
                  </div>
                  <Submit kind="sec">Inscribir a {staffCrew.data.name}</Submit>
                </Form>
              )}
            </div>
          )}
        </>
      )}

      <EventBoard e={e} gameHref={(id) => `/games/${id}`} />
    </>
  );
}
