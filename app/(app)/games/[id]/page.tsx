import Link from "@/components/motion/Go";
import { siteUrl } from "@/lib/site";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, BT, Crest, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { CheckIn } from "@/components/CheckIn";
import { Chat } from "@/components/Chat";
import { CheckinNote, LocalTime } from "@/components/LocalTime";
import { MatchdayIntro, ResultMoment } from "@/components/motion/Moments";
import { CountUp } from "@/components/motion/CountUp";
import { GAME_SELECT, STATUS_LABEL, capacity, scoreReportsOpen, voteOpen } from "@/lib/games";
import { modeName, sideSize } from "@/lib/tiers";
import {perPlayer } from "@/lib/districts";
import { money, regionOf } from "@/lib/region";
import { timeZoneOf } from "@/lib/areas";
import { cancelGame, setCarrier, disputeGame, joinGame, leaveGame, makeTeams, reportScore, setPaid, setPayTo, voteResult } from "@/app/actions/game";
import { Screen } from "@/components/motion/Screen";
import { headers } from "next/headers";
import { bookingLink, whatsappShare } from "@/lib/share";
import { regionTime } from "@/lib/region";
import { must } from "@/lib/must";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";

const NONE = ["00000000-0000-0000-0000-000000000000"];

export default async function Game({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const { data: g } = must(await supabase.from("games").select(GAME_SELECT).eq("id", id).maybeSingle(), "games");
  if (!g) notFound();
  const ids = g.game_players.map((p) => p.user_id);
  const [profiles, reports, ledger, msgs, votes, pay] = await Promise.all([
    supabase.from("profiles").select("id,display_name,handle").in("id", ids.length ? ids : NONE),
    g.tournament_id ? supabase.from("score_reports").select("*").eq("game_id", id) : Promise.resolve({ data: [] as { reporter: string; role: string; home_score: number; away_score: number; tiebreak: string | null }[] }),
    supabase.from("points_ledger").select("amount,kind").eq("game_id", id).eq("user_id", me.id),
    supabase.from("messages").select("id,user_id,body,created_at").eq("game_id", id).order("id").limit(100),
    supabase.from("game_votes").select("user_id,result,mvp").eq("game_id", id),
    supabase.from("game_private").select("pay_to").eq("game_id", id).maybeSingle(),
  ]);
  const names = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.display_name]));
  const handles = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p.handle]));
  // prices and times follow the game's country (and the court's state, for its time zone)
  const gr = regionOf(g.country, timeZoneOf(g.country, g.courts?.state));
  const mine = g.game_players.find((p) => p.user_id === me.id);
  const side = (s: string) => g.game_players.filter((p) => p.side === s);
  const training = g.mode === "training";
  const pickup = !g.tournament_id;
  const crewGame = !!(g.home_crew || g.away_crew);
  const size = sideSize(g.mode);
  const cap = capacity(size, g.mode);
  const joined = side("home").length + side("away").length;
  const each = perPlayer(g.cost_total, cap);
  const boss = g.carrier ?? g.created_by; // whoever is in charge: the carrier, else the organizer
  const organizer = boss === me.id;
  const founder = g.created_by === me.id;
  const open = g.status === "scheduled";
  // eslint-disable-next-line react-hooks/purity -- a server render: the time is read once per request
  const checkinOpen = Date.now() >= new Date(g.starts_at).getTime() - 30 * 60000;
  const checkedIn = g.game_players.filter((p) => p.checked_in_at && p.side !== "scorekeeper");
  const voting = pickup && !training && !g.settled_at && ["scheduled", "awaiting", "confirmed"].includes(g.status) && voteOpen(g.starts_at, g.duration_min);
  const canVote = voting && !!mine?.checked_in_at && mine.side !== "scorekeeper";
  const myVote = (votes.data ?? []).find((v) => v.user_id === me.id);
  const tally = (r: string) => (votes.data ?? []).filter((v) => v.result === r).length;
  const need = Math.max(2, Math.ceil(checkedIn.length / 2));
  const earned = (ledger.data ?? []).reduce((s, r) => s + r.amount, 0);
  const homeName = g.home?.name ?? (training ? t("Entrenamiento") : t("Equipo A")), awayName = g.away?.name ?? t("Equipo B");
  const homeTag = g.home?.tag ?? "A", awayTag = g.away?.tag ?? "B";
  const winner = g.winner ?? (g.home_score != null && g.away_score != null
    ? (g.home_score > g.away_score ? "home" : g.away_score > g.home_score ? "away" : g.tiebreak ?? "draw") : null);
  const final = !training && (g.status === "confirmed" || g.status === "played");
  const scoreText = g.home_score != null && g.away_score != null ? `${g.home_score}–${g.away_score}` : winner === "draw" ? t("EMPATE") : winner ? t("GANA {x}", { x: winner === "home" ? homeTag : awayTag }) : "";
  const inGame = !!mine;
  const h = await headers();
  const link = `${siteUrl(h)}/games/${id}`;
  const mode = t(modeName(g.mode));
  const book = bookingLink(g.courts?.contact, t("Hola, vi la cancha {name} en Venze. Quisiera reservar {time} para un partido {mode}. ¿Está disponible y cuánto sería?", { name: g.courts?.name ?? "", time: regionTime(g.starts_at, gr, lang), mode }));
  const share = whatsappShare(`${t("⚽ Partido {mode} en {court}, {time}.", { mode, court: g.courts?.name ?? t("la cancha"), time: regionTime(g.starts_at, gr, lang) })}${each ? ` ${t("{x} c/u.", { x: money(each, gr) ?? "" })}` : ""}${cap ? ` ${t("Quedan {n} cupos.", { n: Math.max(cap - joined, 0) })}` : ""} ${t("Apúntate en Venze: {link}", { link })}`);

  // tournaments keep the captains' score report
  const kicked = scoreReportsOpen(g.starts_at);
  const canReport = !pickup && !!mine?.checked_in_at && mine.captain && kicked && (open || g.status === "awaiting");
  const first = reports.data?.[0];
  const myReport = reports.data?.find((r) => r.reporter === me.id);

  const roster = (s: "home" | "away") => (
    <div className="card list">
      {side(s).map((p) => (
        <Link key={p.user_id} href={handles[p.user_id] ? `/u/${handles[p.user_id]}` : "#"} className="li">
          <Avatar name={names[p.user_id] ?? t("Jugador")} size={34} />
          <span className="t14 b ell grow">{names[p.user_id] ?? t("Jugador")}{p.user_id === boss ? <span className="mut2 t12"> · {t("lleva el partido")}</span> : p.user_id === g.created_by ? <span className="mut2 t12"> · {t("organizó")}</span> : null}</span>
          {inGame && g.cost_total && p.paid && <span className="pill acc">{t("Pagó")}</span>}
          {p.checked_in_at && <span style={{ color: "var(--a)" }} title={t("Check-in")}><Icon name="check" size={18} /></span>}
        </Link>
      ))}
      {side(s).length === 0 && <div className="li t13 mut">{t("Nadie todavía")}</div>}
    </div>
  );

  return (
    <Screen>
      <MatchdayIntro game={id} play={!!mine?.checked_in_at && open} home={homeName} away={training ? "" : awayName}
        homeTag={homeTag} awayTag={awayTag} mode={mode} court={g.courts?.name ?? ""} />
      <ResultMoment game={id} play={final && !!winner && !!mine?.checked_in_at} home={homeName} away={awayName}
        score={scoreText} points={earned} won={winner === "draw" ? null : mine?.side === winner} />
      <Top title={mode.toUpperCase()} back="/nearby?tab=games"
        right={<span className={`pill ${open ? "acc" : g.status === "awaiting" ? "live" : ""}`}>{voting && g.status !== "confirmed" ? t("Votando") : t(STATUS_LABEL[g.status] ?? "")}</span>} />

      <div className="card tier pad center">
        <div className="row" style={{ justifyContent: "space-around" }}>
          <div className="stack" style={{ alignItems: "center", gap: 6, width: 110 }}>
            <Crest tag={homeTag} size={58} />
            <span className="t13 b ell mw110">{homeName}</span>
          </div>
          {final && scoreText ? <span className={`score gradtext${scoreText.length > 5 ? " fs30" : ""}`}>{scoreText}</span> : <BT size={34}>{training ? t("ENTRENA") : "VS"}</BT>}
          {!training && (
            <div className="stack" style={{ alignItems: "center", gap: 6, width: 110 }}>
              <Crest tag={awayTag} size={58} alt />
              <span className="t13 b ell mw110">{awayName}</span>
            </div>
          )}
        </div>
        {g.tiebreak && <div className="t12 mut mt8">{t("Ganó en penales {x}", { x: g.tiebreak === "home" ? homeName : awayName })}</div>}
        <div className="t13 mut mt12 row g6" style={{ justifyContent: "center", flexWrap: "wrap" }}>
          <Icon name="clock" size={14} /><LocalTime iso={g.starts_at} /> · {g.duration_min} min ·
          <Link href={`/courts/${g.court_id}`} className="row g6 ul"><Icon name="pin" size={14} />{g.courts?.name}</Link>
        </div>
        {g.cost_total && (
          <div className="mt12 b t15">{t("Cancha {x}", { x: money(g.cost_total, gr) ?? "" })}{each ? <> · <span className="acc">{t("{x} c/u", { x: money(each, gr) ?? "" })}</span></> : null}</div>
        )}
        {!training && cap > 0 && open && <div className="t12 mut2 mt8">{t("{n}/{cap} jugadores", { n: joined, cap })} · {cap - joined > 0 ? t("quedan {n} cupos", { n: cap - joined }) : t("completo")}</div>}
        {g.notes && <div className="t12 mut2 mt8">{g.notes}</div>}
        {final && mine && <div className="mt12 h gradtext fs26">{earned > 0 ? <><CountUp to={earned} prefix="+" /> {t("puntos")}</> : t("Sin puntos en este partido")}</div>}
        {g.status === "played" && <div className="t13 mut mt8">{t("No hubo mayoría en la votación: el partido cuenta, sin ganador.")}</div>}
      </div>

      <div className="stack mt12">
        {/* joining */}
        {!mine && open && (crewGame ? (
          me.crew && (me.crew.id === g.home_crew || me.crew.id === g.away_crew)
            ? <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="crew" /><Submit>{t("Unirme con {x}", { x: me.crew.name })}</Submit></Form>
            : <p className="t13 mut center">{t("Partido entre dos equipos. Juegan sus jugadores.")}</p>
        ) : (cap === 0 || joined < cap) && (
          <Form action={joinGame}><input type="hidden" name="game" value={id} /><input type="hidden" name="side" value="any" />
            <Submit pending={t("Apuntándote…")}>{training ? t("Me apunto al entrenamiento") : `${t("Me apunto")}${each ? ` · ${money(each, gr)}` : ""}`}</Submit></Form>
        ))}

        {/* paying your share: the app shows the number, players pay however they like */}
        {mine && g.cost_total && !training && (
          <div className="card pad row g12">
            <Icon name="wallet" />
            <div className="grow t14">
              <div className="b">{each ? t("Tu parte: {x}", { x: money(each, gr) ?? "" }) : t("Cancha {x}", { x: money(g.cost_total, gr) ?? "" })}</div>
              <div className="mut t13">{pay.data?.pay_to ? <>{t("Pagar a:")} <b className="tx">{pay.data.pay_to}</b></> : t("Coordina el pago con quien lleva el partido.")}</div>
            </div>
            <span className={`pill ${mine.paid ? "acc" : ""}`}>{mine.paid ? t("Pagado") : t("Pendiente")}</span>
          </div>
        )}

        {/* check-in opens 30 minutes before kick-off (the database enforces it); before that, say when */}
        {mine && !mine.checked_in_at && (open || g.status === "awaiting") && (checkinOpen ? <CheckIn game={id} />
          : <CheckinNote startsAt={g.starts_at} />)}
        {mine?.checked_in_at && open && !voting && !training && <p className="okmsg center">{t("Check-in listo. Al final votan quién ganó y el MVP.")}</p>}

        {/* the organizer books the court on WhatsApp, with the game's day and time already written */}
        {open && founder && book && (
          <a className="btn sec book-wa" href={book} target="_blank" rel="noreferrer"><Icon name="chat" size={16} /> {t("Reservar la cancha por WhatsApp")}</a>
        )}
        {/* share comes after the main action */}
        {open && pickup && (mine || organizer) && (
          <a className="btn sec" href={share} target="_blank" rel="noreferrer"><Icon name="share" size={16} /> {t("Compartir por WhatsApp")}</a>
        )}

        {/* the vote */}
        {canVote && (
          <Form action={voteResult} className="card pad stack">
            <input type="hidden" name="game" value={id} />
            <div className="b t15">{myVote ? t("Tu voto (puedes cambiarlo)") : t("¿Quién ganó?")}</div>
            <div className="seg">
              <label><input type="radio" name="result" value="home" defaultChecked={myVote?.result === "home"} required /><span>{homeName}</span></label>
              <label><input type="radio" name="result" value="draw" defaultChecked={myVote?.result === "draw"} /><span>{t("Empate")}</span></label>
              <label><input type="radio" name="result" value="away" defaultChecked={myVote?.result === "away"} /><span>{awayName}</span></label>
            </div>
            <div className="field"><label htmlFor="mvp">{t("MVP del partido")}</label>
              <select className="input" id="mvp" name="mvp" defaultValue={myVote?.mvp ?? ""}>
                <option value="">{t("Nadie en especial")}</option>
                {checkedIn.filter((p) => p.user_id !== me.id).map((p) => <option key={p.user_id} value={p.user_id}>{names[p.user_id] ?? t("Jugador")}</option>)}
              </select>
            </div>
            <Submit pending={t("Votando…")}>{myVote ? t("Cambiar voto") : t("Votar")}</Submit>
            <p className="t12 mut">{t("Votos: {home} {a} · Empate {d} · {away} {b}. Se decide cuando {need} de {total} coinciden.", { home: homeName, a: tally("home"), d: tally("draw"), away: awayName, b: tally("away"), need, total: checkedIn.length })}</p>
          </Form>
        )}
        {voting && mine && !mine.checked_in_at && <p className="t13 mut center">{t("Solo votan los que hicieron check-in en la cancha.")}</p>}

        {/* tournaments: captains report the score */}
        {canReport && (
          <div className="card pad">
            {g.status === "awaiting" && first && !myReport ? (
              <>
                <div className="b t15">{t("El otro capitán reportó {x}", { x: `${first.home_score}–${first.away_score}` })}</div>
                <Form action={reportScore} className="stack mt12">
                  <input type="hidden" name="game" value={id} /><input type="hidden" name="home" value={first.home_score} /><input type="hidden" name="away" value={first.away_score} />
                  {first.tiebreak && <input type="hidden" name="tiebreak" value={first.tiebreak} />}
                  <Submit>{t("Confirmar {x}", { x: `${first.home_score}–${first.away_score}` })}</Submit>
                </Form>
                <p className="t12 mut mt12">{t("¿No fue así? Reporta lo que pasó:")}</p>
              </>
            ) : <div className="b t15">{myReport ? t("Reportaste {x}. ¿Cambiarlo?", { x: `${myReport.home_score}–${myReport.away_score}` }) : t("Reporta el marcador final")}</div>}
            <Form action={reportScore} className="stack mt12">
              <input type="hidden" name="game" value={id} />
              <div className="row g10">
                <div className="field grow"><label htmlFor="home">{homeName}</label><input className="input fs24 center" id="home" name="home" type="number" min={0} max={99} required /></div>
                <BT size={24}>–</BT>
                <div className="field grow"><label htmlFor="away">{awayName}</label><input className="input fs24 center" id="away" name="away" type="number" min={0} max={99} required /></div>
              </div>
              <div className="field"><label>{t("Si empatan, ¿quién ganó en penales?")}</label>
                <div className="seg"><label><input type="radio" name="tiebreak" value="home" /><span>{homeName}</span></label><label><input type="radio" name="tiebreak" value="away" /><span>{awayName}</span></label></div>
              </div>
              <Submit kind={g.status === "awaiting" ? "sec" : "pri"}>{t("Enviar marcador")}</Submit>
            </Form>
          </div>
        )}
        {!pickup && g.status === "awaiting" && mine?.captain && (
          <details className="card pad"><summary className="b t14">{t("Reclamar este resultado")}</summary>
            <Form action={disputeGame} className="stack mt12">
              <input type="hidden" name="game" value={id} />
              <textarea className="input" name="reason" minLength={3} maxLength={300} placeholder={t("¿Qué pasó?")} required />
              <Submit kind="sec">{t("Enviar reclamo")}</Submit>
            </Form>
          </details>
        )}
        {g.status === "disputed" && <p className="t13 mut center">{t("Los reportes no coinciden. El equipo de Venze lo revisa.")}</p>}

        {mine && open && !mine.checked_in_at && (
          <div className="grid2">
            <Form action={leaveGame} confirm="¿Salir del partido?"><input type="hidden" name="game" value={id} /><Submit kind="sec" small>{t("Salirme")}</Submit></Form>
            {organizer && pickup && <Form action={cancelGame} confirm="¿Cancelar el partido? Avisamos a todos los jugadores."><input type="hidden" name="game" value={id} /><Submit kind="danger" small>{t("Cancelar partido")}</Submit></Form>}
          </div>
        )}
      </div>

      {/* the organizer's tools */}
      {organizer && pickup && !training && open && (
        <>
          <div className="sec">{founder ? t("Organizas tú") : t("Llevas este partido")}</div>
          <div className="stack">
            {!crewGame && joined >= 2 && (
              <Form action={makeTeams} className="card pad stack">
                <input type="hidden" name="game" value={id} />
                <div className="b t15">{t("Armar equipos")}</div>
                <p className="t13 mut">{t("Reparte a los {n} jugadores en dos equipos parejos según su nivel.", { n: joined })}{g.teams_at ? ` ${t("Ya los armaste; puedes volver a hacerlo.")}` : ""}</p>
                <Submit kind="sec" small pending={t("Armando…")}>{g.teams_at ? t("Volver a armar") : t("Armar equipos parejos")}</Submit>
              </Form>
            )}
            {g.cost_total && (
              <div className="card list">
                <div className="li b t14">{t("¿Quién pagó?")} · {g.game_players.filter((p) => p.paid && p.side !== "scorekeeper").length}/{joined}</div>
                {g.game_players.filter((p) => p.side !== "scorekeeper").map((p) => (
                  <Form key={p.user_id} action={setPaid} className="li">
                    <input type="hidden" name="game" value={id} /><input type="hidden" name="user" value={p.user_id} /><input type="hidden" name="paid" value={p.paid ? "0" : "1"} />
                    <span className="t14 grow ell">{names[p.user_id] ?? t("Jugador")}</span>
                    <Submit small kind={p.paid ? "pri" : "sec"}>{p.paid ? `${t("Pagó")} ✓` : t("Marcar pagado")}</Submit>
                  </Form>
                ))}
              </div>
            )}
            <Form action={setPayTo} className="card pad stack">
              <input type="hidden" name="game" value={id} />
              <div className="field"><label htmlFor="pay_to">{t("Cómo te pagan (solo lo ven los jugadores)")}</label>
                <input className="input" id="pay_to" name="pay_to" maxLength={60} defaultValue={pay.data?.pay_to ?? ""} placeholder={t(gr.payApps)} /></div>
              <Submit small kind="sec">{t("Guardar")}</Submit>
            </Form>
          </div>
        </>
      )}

      {/* the game carrier: hand the match to a player who runs it */}
      {pickup && !training && open && (organizer || (founder && g.carrier)) && (
        <Form action={setCarrier} className="card pad stack mt12">
          <input type="hidden" name="game" value={id} />
          <div className="b t15">{t("Quién lleva el partido")}</div>
          <p className="t13 mut">{t("Pásaselo a un jugador que esté en el partido: arma los equipos, dice dónde pagar y marca quién pagó.")}{founder ? ` ${t("Puedes recuperarlo cuando quieras.")}` : ""}</p>
          <select className="input" name="user" defaultValue={g.carrier ?? ""} aria-label={t("Quién lleva el partido")}>
            <option value="">{founder ? t("Yo (quien organizó)") : t("{name} (organizó)", { name: (g.created_by && names[g.created_by]) || t("Quien organizó") })}</option>
            {g.game_players.filter((p) => p.user_id !== g.created_by && p.side !== "scorekeeper").map((p) => (
              <option key={p.user_id} value={p.user_id}>{names[p.user_id] ?? t("Jugador")}</option>
            ))}
          </select>
          <Submit small kind="sec" pending={t("Guardando…")}>{t("Guardar")}</Submit>
        </Form>
      )}

      <div className="sec">{homeName} · {side("home").length}{training ? "" : `/${size}`}</div>
      {roster("home")}
      {!training && <><div className="sec">{awayName} · {side("away").length}/{size}</div>{roster("away")}</>}

      {mine && !me.profile.is_minor && (
        <>
          <div className="sec">{t("Chat del partido")}</div>
          <Chat gameId={id} me={me.id} initial={msgs.data ?? []} names={names} bar={false} />
        </>
      )}
    </Screen>
  );
}
