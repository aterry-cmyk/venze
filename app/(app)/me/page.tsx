import Link from "@/components/motion/Go";
import { siteUrl } from "@/lib/site";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { signed } from "@/lib/media";
import { recentForm } from "@/lib/progress";
import { PlayerCard } from "@/components/Profile";
import { Avatar } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/motion/Screen";
import { FanBadges } from "@/components/FanBadges";
import { TIERS, progress, tierFor } from "@/lib/tiers";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";
import { headers } from "next/headers";
import { Form, Submit } from "@/components/Form";
import { claimReward, requestScouting } from "@/app/actions/account";
import { PROMO, inviteLink } from "@/lib/invite";
import { whatsappShare } from "@/lib/share";
import { compact } from "@/lib/format";
import { weeklyPoints } from "@/lib/performance";
import { Performance } from "@/components/Performance";
import { ProfileTabs } from "@/components/ProfileTabs";
import { Trophies } from "@/components/Trophies";
import { loadCabinet } from "@/lib/trophies";
import { merchUrl } from "@/lib/merch";

const POS: Record<string, string> = { GK: "Arquero", DF: "Defensa", MF: "Medio", FW: "Delantero" };

export default async function Me() {
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const [posts, form, invites, duel, reward, scout, likes, followers, perf, cab] = await Promise.all([
    loadFeed(supabase, me.id, { userIds: [me.id], limit: 30 }), recentForm(supabase, me.id),
    supabase.rpc("my_invites"), supabase.rpc("my_first_duel"),
    supabase.from("promo_rewards").select("paid_at").eq("user_id", me.id).maybeSingle(),
    supabase.from("scouting_requests").select("handled_at").eq("user_id", me.id).maybeSingle(),
    supabase.from("posts").select("views").eq("user_id", me.id).limit(2000),
    supabase.from("follows").select("follower", { count: "exact", head: true }).eq("followee", me.id),
    weeklyPoints(supabase, me.id), loadCabinet(supabase, me.id),
  ]);
  const top = [...posts].filter((p) => p.kind === "video" || p.kind === "image").sort((a, b) => b.likes - a.likes).slice(0, 3);
  const clipGrid = (list: typeof posts) => list.length === 0 ? <p className="t13 mut">{t("Aún no hay videos.")}</p> : (
    <div className="tclips">
      {list.map((p) => (
        <Link key={p.id} href={`/p/${p.id}`} className="tclip">
          {p.kind === "video" ? <video src={`${p.url}#t=0.5`} muted playsInline preload="metadata" /> : <img src={p.url} alt="" />}
          <span className="tclip-p"><Icon name="feed" size={18} /></span>
          <span className="tclip-n"><Icon name="heart" size={13} />{compact(p.likes)}</span>
        </Link>
      ))}
    </div>
  );
  const h = await headers();
  const link = inviteLink(siteUrl(h), me.profile.handle);
  const friends = invites.data ?? 0, played = !!duel.data;
  const merch = !!merchUrl();
  const tier = tierFor(me.stats.level, me.stats.platinum), pr = progress(me.stats.points, me.stats.platinum);
  const until = me.stats.suspended_until ? new Date(me.stats.suspended_until) : null;
  // eslint-disable-next-line react-hooks/purity -- a server render: the time is read once per request
  const suspended = until && until.getTime() > Date.now() ? until.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", timeZone: "America/Lima" }) : null;
  const photo = me.profile.avatar_path ? (await signed(supabase, [me.profile.avatar_path])).get(me.profile.avatar_path) : null;
  return (
    <Screen>
      <div className="top">
        <span className="sp" />
        <Link href="/me/edit" className="iconbtn" aria-label={t("Ajustes")}><Icon name="gear" /></Link>
      </div>
      <div className="phx">
        <Link href="/me/avatar" className="phx-av" aria-label={t("Tu avatar")}><Avatar name={me.profile.display_name} url={photo} cfg={me.profile.avatar_cfg} size={84} ring /><span className="phx-edit"><Icon name="plus" size={14} /></span></Link>
        <div style={{ minWidth: 0 }}>
          <div className="phx-nm ell">{me.profile.display_name}{me.stats.verified && <span className="ver" title={t("Verificado")}><Icon name="check" /></span>}</div>
          <div className="phx-sub ell">{me.profile.position ? `${POS[me.profile.position] ? t(POS[me.profile.position]) : me.profile.position} · ` : ""}{TIERS[tier].name} <Icon name="crown" size={15} className="crown" /></div>
          <div className="t13 mut2 ell">@{me.profile.handle}{me.profile.area ? ` · ${me.profile.area}` : ""}</div>
        </div>
      </div>
      <div className="pstat3">
        <div><b>{compact((likes.data ?? []).reduce((a, p) => a + (p.views ?? 0), 0))}</b><small>{t("Vistas")}</small></div>
        <div><b>{compact(followers.count ?? 0)}</b><small>{t("Seguidores")}</small></div>
        <div><b>{compact(me.stats.games)}</b><small>{t("Partidos")}</small></div>
      </div>
      {/* fair play: a suspension, or under 60% reliability (friendly games only) */}
      {suspended ? (
        <div className="card pad fp-warn mt12"><Icon name="timer" /><div><b>{t("Suspendido hasta el {d}", { d: suspended })}</b><p className="t13 mut">{t("Faltaste a demasiados partidos. Vuelves con 60% de confiabilidad.")}</p></div></div>
      ) : me.stats.fair_play < 60 ? (
        <div className="card pad fp-warn mt12"><Icon name="shield" /><div><b>{t("Confiabilidad {n}%", { n: me.stats.fair_play })}</b><p className="t13 mut">{t("Por ahora solo puedes jugar partidos amistosos. Cada partido con check-in suma 1%.")}</p></div></div>
      ) : null}
      {!me.stats.platinum && (
        <Link href="/path" className="plv block">
          <div className="plv-bar"><i style={{ width: `${Math.max(3, pr.pct)}%` }} /></div>
          <div className="row"><b>{t("Nivel {n}", { n: pr.level })}</b><span className="sp" /><span className="mut t14">{t("{x} XP para el siguiente nivel", { x: compact(Math.max(0, pr.need - pr.into)) })}</span></div>
        </Link>
      )}
      <ProfileTabs
        overview={<>
          <Performance per={perf.per} recent={perf.recent} change={perf.change} />
          <div className="row sec-row"><span className="sec">{t("Mejores videos")}</span><span className="sp" /><Link href={`/u/${me.profile.handle}`} className="seeall">{t("Ver todos")} <Icon name="arrow" /></Link></div>
          {clipGrid(top)}
          <div className="mt16"><FanBadges ids={[me.profile.fav_club, me.profile.fav_national]} /></div>
          {me.crew && (
            <Link href="/crew" className="card li mt12" style={{ borderRadius: 20 }}>
              <span className="crest" style={{ width: 42, height: 42, fontSize: 14 }}>{me.crew.tag ?? me.crew.name.slice(0, 2).toUpperCase()}</span>
              <div className="grow ell"><div className="b t15 ell">{me.crew.name}</div><div className="t12 mut">{t("Tu equipo")}</div></div>
              <Icon name="chev" />
            </Link>
          )}
          <div className="qa-grid mt16">
            <Link href="/post/new?goal=1" className="qa-tile hot"><Icon name="ball" /><b>{t("Subir un gol")}</b><small>{t("Un gol en video cuenta en tu perfil.")}</small></Link>
            <Link href="/post/new" className="qa-tile"><Icon name="camera" /><b>{t("Subir video")}</b><small>{t("Jugadas, entrenos, lo que quieras.")}</small></Link>
            <Link href="/goals" className="qa-tile"><Icon name="flag" /><b>{t("Retos")}</b><small>{t("Grábalo · sube de nivel")}</small></Link>
            <Link href="/ranking" className="qa-tile"><Icon name="trophy" /><b>{t("Ranking")}</b><small>{t("Los que más suman en Venze")}</small></Link>
          </div>
          <div className="card list mt12">
            {(me.stats.verified || me.stats.level >= 21 || me.stats.platinum) && <Link href="/review" className="li"><Icon name="check" /><span className="grow b t15">{t("Revisar retos")}</span><Icon name="chev" /></Link>}
            <Link href="/championships" className="li"><Icon name="trophy" /><span className="grow b t15">{t("Torneos")}</span><Icon name="chev" /></Link>
            <Link href="/how" className="li"><Icon name="play" /><span className="grow b t15">{t("Cómo funciona Venze")}</span><Icon name="chev" /></Link>
            {me.staff && <Link href="/admin" className="li"><Icon name="shield" /><span className="grow b t15">{t("Equipo Venze")}</span><Icon name="chev" /></Link>}
          </div>
        </>}
        trophies={<Trophies cab={cab} stats={me.stats} uid="me" />}
        clips={clipGrid(posts.filter((p) => p.kind === "video" || p.kind === "image"))}
        stats={<PlayerCard stats={me.stats} posts={posts} profile={me.profile} photo={photo} crew={me.crew?.name} form={form} noLevel noClips />}
      />

      {/* the first-game promo: a 1v1 you organized and played, plus friends who verified their phone */}
      <div className="sec">{t("Gana {amount}", { amount: PROMO.amount })}</div>
      <div className="card pad stack glow-edge">
        {reward.data ? (
          <p className="t15 b">{reward.data.paid_at ? t("Tu premio está pagado. ¡Gracias por traer a tu gente!") : t("Premio pedido. El equipo de Venze te contactará para pagarte.")}</p>
        ) : (
          <>
            <div className="row g8"><Icon name={played ? "check" : "ball"} /><span className="t14 grow">{t("Organiza y juega tu primer 1v1")}</span>{!played && <Link href="/games/new?mode=1v1" className="joinpill">{t("Crear")}</Link>}</div>
            <div className="row g8"><Icon name={friends >= PROMO.invites ? "check" : "users"} /><span className="t14 grow">{t("Invita a {n} amigos que verifiquen su número", { n: PROMO.invites })}</span><b className="t14">{Math.min(friends, PROMO.invites)}/{PROMO.invites}</b></div>
            <div className="prog"><i style={{ width: `${Math.max(3, (Math.min(friends, PROMO.invites) / PROMO.invites) * 100)}%` }} /></div>
            <a href={whatsappShare(t("Juega conmigo en Venze: canchas, partidos y tus goles. Entra con mi enlace: {link}", { link }))} className="btn sec" target="_blank" rel="noopener noreferrer">{t("Invitar por WhatsApp")}</a>
            <p className="t12 mut2 ell">{link}</p>
            {played && friends >= PROMO.invites && <Form action={claimReward}><Submit pending={t("Enviando…")}>{t("Pedir mi premio")}</Submit></Form>}
            <p className="t12 mut2">{t("El equipo de Venze revisa cada premio y te contacta para pagarte.")}</p>
          </>
        )}
      </div>

      <div className="sec">{t("Cuenta")}</div>
      <div className="card list">
        {scout.data ? (
          <div className="li"><Icon name="star" /><div className="grow"><div className="b t15">{t("Scouting")}</div><div className="t12 mut">{scout.data.handled_at ? t("El equipo de Venze ya revisó tu pedido.") : t("Pedido enviado. El equipo de Venze te contactará.")}</div></div></div>
        ) : me.stats.games >= 50 ? (
          <Form action={requestScouting} className="li"><Icon name="star" /><div className="grow"><div className="b t15">{t("Scouting")}</div><div className="t12 mut">{t("Muestra tu perfil a scouts y clubes.")}</div></div><Submit small pending="…">{t("Pedir")}</Submit></Form>
        ) : (
          <div className="li" style={{ opacity: 0.7 }}><Icon name="lock" /><div className="grow"><div className="b t15">{t("Scouting")}</div><div className="t12 mut">{t("Se abre a los 50 partidos. Llevas {n}.", { n: me.stats.games })}</div></div></div>
        )}
        {merch && <Link href="/merch" className="li"><Icon name="flame" /><div className="grow"><div className="b t15">{t("Merch")}</div><div className="t12 mut">{t("La tienda de Venze")}</div></div><Icon name="chev" /></Link>}
        <Link href="/me/delete" className="li danger"><Icon name="x" /><div className="grow"><div className="b t15">{t("Eliminar cuenta")}</div><div className="t12 mut">{t("Borra tu perfil y tus videos.")}</div></div><Icon name="chev" /></Link>
      </div>
    </Screen>
  );
}
