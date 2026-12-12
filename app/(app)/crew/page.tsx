import Link from "@/components/motion/Go";
import { siteUrl } from "@/lib/site";
import { headers } from "next/headers";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Avatar, Crest, Empty, Lvl, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Form, Submit } from "@/components/Form";
import { crewRecord } from "@/lib/crews";
import { tierFor } from "@/lib/tiers";
import { whatsappShare } from "@/lib/share";
import { answerRequest, leaveCrew, requestCrew, setRole } from "@/app/actions/crew";
import { follow } from "@/app/actions/social";
import { Screen } from "@/components/motion/Screen";
import { SegNav } from "@/components/SegNav";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n";

type Supa = Awaited<ReturnType<typeof db>>;
type Me = Awaited<ReturnType<typeof requireMe>>;

/** Equipo: your team (with an invite link that lets people straight in) and your friends. */
export default async function Equipo({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; joined?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const { q, tab: tb, joined } = await searchParams;
  const tab = tb === "friends" ? "friends" : "team";
  const body = tab === "friends" ? await Friends({ meId: me.id, q, supabase, t }) : me.crew ? await MyTeam({ me, supabase, t }) : await NoTeam({ me, q, supabase, t });
  // the team chat: a clear button with the last message and how many are new
  const [unread, lastMsg] = me.crew && tab === "team" ? await Promise.all([
    supabase.rpc("team_chat_unread"),
    supabase.from("messages").select("body,user_id,profiles(display_name)").eq("crew_id", me.crew.id).order("id", { ascending: false }).limit(1).maybeSingle(),
  ]) : [null, null];
  const n = unread?.data ?? 0, lm = lastMsg?.data;
  return (
    <Screen>
      <Top title={t("EQUIPO")} />
      <SegNav className="two" label={t("Ver")} items={[
        { href: "/crew", label: t("Mi equipo"), on: tab === "team" },
        { href: "/crew?tab=friends", label: t("Amigos"), on: tab === "friends" },
      ]} />
      {joined && <p className="okmsg mt12">{t("¡Bienvenido al equipo!")}</p>}
      {me.crew && tab === "team" && (
        <Link href="/crew/chat" className={`tchat${n > 0 ? " new" : ""}`}>
          <span className="tchat-ic"><Icon name="chat" />{n > 0 && <b className="tchat-n">{n > 9 ? "9+" : n}</b>}</span>
          <span className="grow ell">
            <span className="b t16 block">{t("Chat del equipo")}</span>
            <span className="t13 mut ell block">{n > 0 ? (n === 1 ? t("1 mensaje nuevo") : t("{n} mensajes nuevos", { n })) + (lm ? ` · ${lm.profiles?.display_name ?? ""}: ${lm.body}` : "")
              : lm ? `${lm.user_id === me.id ? t("Tú") : lm.profiles?.display_name ?? ""}: ${lm.body}` : t("Escríbele a tu equipo")}</span>
          </span>
          <Icon name="chev" />
        </Link>
      )}
      {body}
    </Screen>
  );
}

async function NoTeam({ me, q, supabase, t }: { me: Me; q?: string; supabase: Supa; t: T }) {
  let query = supabase.from("crews").select("id,name,tag,area,open,youth").is("event_id", null).eq("youth", me.profile.is_minor).order("created_at", { ascending: false }).limit(30);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const [{ data: crews }, { data: reqs }] = await Promise.all([query, supabase.from("crew_requests").select("crew_id").eq("user_id", me.id)]);
  const asked = new Set((reqs ?? []).map((r) => r.crew_id));
  return (
    <>
      <div className="card tier pad mt12">
        <div className="h fs28">{t("Arma tu equipo")}</div>
        <p className="t14 mut mt8">{t("Crea tu equipo y comparte el enlace en el grupo de WhatsApp: el que lo abre, entra directo.")}{me.profile.is_minor ? ` ${t("Tu equipo será juvenil (menores de 16).")}` : ""}</p>
        <Link href="/crews/new" className="btn pri mt12">{t("Crear equipo")}</Link>
        <p className="t12 mut mt12">{t("¿Te pasaron un enlace de invitación? Ábrelo y listo.")}</p>
      </div>
      <form className="row g8 mt16"><input className="input" name="q" defaultValue={q} placeholder={t("Buscar equipos")} /><button className="btn sec inline">{t("Buscar")}</button></form>
      <div className="card list mt12">
        {(crews ?? []).map((c) => (
          <div key={c.id} className="li">
            <Crest tag={c.tag} size={42} />
            <Link href={`/crews/${c.id}`} className="grow"><div className="b t15 ell">{c.name}</div><div className="t12 mut">{c.area ?? "—"}{c.open ? "" : ` · ${t("solo con invitación")}`}</div></Link>
            {asked.has(c.id) ? <span className="pill acc">{t("Enviada")}</span> : c.open && (
              <Form action={requestCrew} className=""><input type="hidden" name="crew" value={c.id} /><Submit small>{t("Pedir entrar")}</Submit></Form>
            )}
          </div>
        ))}
        {(crews ?? []).length === 0 && <div className="li t14 mut">{q ? t("Aún no hay equipos con ese nombre. Crea el primero.") : t("Aún no hay equipos. Crea el primero.")}</div>}
      </div>
    </>
  );
}

async function MyTeam({ me, supabase, t }: { me: Me; supabase: Supa; t: T }) {
  const crew = me.crew!;
  const captain = crew.role === "captain";
  const [members, requests, rec, code] = await Promise.all([
    supabase.from("crew_members").select("user_id,role,profiles(display_name,handle,player_stats(level,platinum))").eq("crew_id", crew.id).order("role").limit(30),
    captain ? supabase.from("crew_requests").select("user_id,profiles(display_name,handle)").eq("crew_id", crew.id) : Promise.resolve({ data: [] }),
    crewRecord(supabase, crew.id),
    supabase.rpc("crew_invite"),
  ]);
  const h = await headers();
  const link = code.data ? `${siteUrl(h)}/join/${code.data}` : null;
  return (
    <>
      <div className="card tier pad row g12 mt12">
        <Crest tag={crew.tag} size={64} />
        <div className="grow">
          <div className="h ell fs30">{crew.name}</div>
          <div className="t13 mut">{[crew.area, crew.youth ? t("juvenil") : null, captain ? t("Capitán") : t("Jugador")].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      {link && (
        <div className="card pad stack mt12">
          <div className="b t15">{t("Invita a tu equipo")}</div>
          <p className="t13 mut">{t("Quien abra este enlace entra al equipo al instante.")}</p>
          <a className="btn pri" href={whatsappShare(`⚽ ${t("Únete a {name} en Venze: {link}", { name: crew.name, link })}`)} target="_blank" rel="noreferrer"><Icon name="share" size={16} /> {t("Invitar por WhatsApp")}</a>
          <code className="t12 mut ell">{link}</code>
        </div>
      )}
      <div className="grid3 mt12">
        {[[t("Ganados"), rec.w], [t("Empates"), rec.d], [t("Perdidos"), rec.l]].map(([l, v]) => (
          <div key={l} className="card pad center"><div className="num fs30">{v}</div><div className="t12 mut">{l}</div></div>
        ))}
      </div>
      <div className="grid2 mt12">
        <Link href="/games/new" className="btn sec">{captain ? t("Retar a un equipo") : t("Organizar")}</Link>
        <Link href="/zones" className="btn sec">{t("Zonas")}</Link>
      </div>

      {captain && (requests.data ?? []).length > 0 && (
        <><div className="sec">{t("Solicitudes")}</div>
          <div className="card list">{requests.data!.map((r) => (
            <div key={r.user_id} className="li">
              <Avatar name={r.profiles?.display_name ?? t("Jugador")} size={36} />
              <span className="b t15 grow">{r.profiles?.display_name}</span>
              <Form action={answerRequest} className=""><input type="hidden" name="crew" value={crew.id} /><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="accept" value="1" /><Submit small>{t("Aceptar")}</Submit></Form>
              <Form action={answerRequest} className=""><input type="hidden" name="crew" value={crew.id} /><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="accept" value="0" /><Submit small kind="sec">{t("No")}</Submit></Form>
            </div>
          ))}</div></>
      )}

      <div className="sec">{t("Jugadores")} · {members.data?.length ?? 0}</div>
      {(members.data ?? []).length === 0 ? <Empty>{t("Solo tú por ahora. Comparte el enlace.")}</Empty> : (
        <div className="card list">
          {members.data!.map((m) => {
            const st = m.profiles?.player_stats;
            const tier = tierFor(st?.level ?? 0, st?.platinum ?? false);
            return (
              <div key={m.user_id} className="li">
                <Avatar name={m.profiles?.display_name ?? t("Jugador")} size={38} />
                <Link href={m.profiles ? `/u/${m.profiles.handle}` : "#"} className="grow">
                  <div className="b t15 ell">{m.profiles?.display_name ?? t("Jugador")}{m.user_id === me.id ? ` ${t("(tú)")}` : ""}</div>
                  <Lvl tier={tier} level={st?.level ?? 0} />
                </Link>
                {m.role === "captain" && <span className="pill acc">{t("Capitán")}</span>}
                {captain && m.user_id !== me.id && (
                  <details className="rel"><summary className="iconbtn" aria-label={t("Más")}><Icon name="more" /></summary>
                    <div className="card pad stack" style={{ position: "absolute", right: 0, zIndex: 5, width: 190 }}>
                      <Form action={setRole} className=""><input type="hidden" name="user" value={m.user_id} /><input type="hidden" name="role" value={m.role === "captain" ? "member" : "captain"} /><Submit small kind="sec">{m.role === "captain" ? t("Quitar capitán") : t("Hacer capitán")}</Submit></Form>
                      <Form action={setRole} className=""><input type="hidden" name="user" value={m.user_id} /><input type="hidden" name="role" value="remove" /><Submit small kind="sec">{t("Sacar del equipo")}</Submit></Form>
                    </div>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      )}
      <Form action={leaveCrew} className="mt24" confirm="¿Salir del equipo?"><Submit kind="danger">{t("Salir del equipo")}</Submit></Form>
    </>
  );
}

/** Friends: who you follow, and the people you've actually played with lately. */
async function Friends({ meId, q, supabase, t }: { meId: string; q?: string; supabase: Supa; t: T }) {
  const [following, followers, recent] = await Promise.all([
    supabase.from("follows").select("followee,profiles!follows_followee_fkey(display_name,handle,area)").eq("follower", meId).limit(200),
    supabase.from("follows").select("follower").eq("followee", meId).limit(500),
    supabase.from("game_players").select("game_id").eq("user_id", meId).not("checked_in_at", "is", null).order("joined_at", { ascending: false }).limit(10),
  ]);
  const followsMe = new Set((followers.data ?? []).map((f) => f.follower));
  const iFollow = new Set((following.data ?? []).map((f) => f.followee));
  const gameIds = (recent.data ?? []).map((r) => r.game_id);
  const played = gameIds.length
    ? await supabase.from("game_players").select("user_id,profiles(display_name,handle,area)").in("game_id", gameIds).not("checked_in_at", "is", null).neq("user_id", meId).limit(100)
    : { data: [] as { user_id: string; profiles: { display_name: string; handle: string; area: string | null } | null }[] };
  const seen = new Set<string>();
  const suggest = (played.data ?? []).filter((p) => {
    if (iFollow.has(p.user_id) || seen.has(p.user_id) || !p.profiles) return false;
    seen.add(p.user_id); return true;
  }).slice(0, 12);
  const handle = q?.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_.]/g, "");
  const found = handle ? (await supabase.from("profiles").select("id,display_name,handle,area").ilike("handle", `${handle}%`).neq("id", meId).limit(10)).data ?? [] : [];

  const row = (id: string, name: string, h: string, sub: string, on: boolean) => (
    <div key={id} className="li">
      <Avatar name={name} size={38} />
      <Link href={`/u/${h}`} className="grow" style={{ minWidth: 0 }}><div className="b t15 ell">{name}</div><div className="t12 mut ell">@{h}{sub ? ` · ${sub}` : ""}</div></Link>
      <Form action={follow} className=""><input type="hidden" name="user" value={id} /><input type="hidden" name="handle" value={h} /><input type="hidden" name="on" value={on ? "0" : "1"} />
        <Submit small kind={on ? "sec" : "pri"}>{on ? t("Siguiendo") : t("Seguir")}</Submit></Form>
    </div>
  );
  return (
    <>
      <form className="row g8 mt12"><input type="hidden" name="tab" value="friends" /><input className="input" name="q" defaultValue={q} placeholder={t("Buscar por usuario")} autoCapitalize="none" /><button className="btn sec inline">{t("Buscar")}</button></form>
      {handle && (found.length ? <div className="card list mt12">{found.map((p) => row(p.id, p.display_name, p.handle, p.area ?? "", iFollow.has(p.id)))}</div> : <p className="t13 mut mt12">{t("Nadie con ese usuario.")}</p>)}
      {suggest.length > 0 && (
        <><div className="sec">{t("Jugaste con")}</div>
          <div className="card list">{suggest.map((p) => row(p.user_id, p.profiles!.display_name, p.profiles!.handle, p.profiles!.area ?? "", false))}</div></>
      )}
      <div className="sec">{t("Amigos")} · {following.data?.length ?? 0}</div>
      {(following.data ?? []).length === 0 ? <Empty>{t("Sigue a la gente con la que juegas. Después de cada partido te sugerimos a quién.")}</Empty> : (
        <div className="card list">
          {following.data!.map((f) => f.profiles && row(f.followee, f.profiles.display_name, f.profiles.handle, followsMe.has(f.followee) ? t("se siguen") : f.profiles.area ?? "", true))}
        </div>
      )}
    </>
  );
}
