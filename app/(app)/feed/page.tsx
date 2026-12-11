import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { Feed } from "@/components/Feed";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/motion/Screen";
import { isDistrict } from "@/lib/districts";
import { after } from "next/server";
import { refreshTeams, teamFeed } from "@/lib/teams";
import { interleave } from "@/lib/youtube";
import { getT } from "@/lib/i18n/server";
import { FirstGamePrompt } from "@/components/FirstGamePrompt";
import { PROMO } from "@/lib/invite";

/** The feed: players from your district first, then everyone, plus TikTok/YouTube picks from the Venze team. */
export default async function FeedPage({ searchParams }: { searchParams: Promise<{ tab?: string; welcome?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const q = await searchParams;
  const tb = q.tab;
  const tab = tb === "following" ? "following" : tb === "crew" ? "crew" : tb === "trending" ? "trending" : "foryou";
  let userIds: string[] | undefined;
  if (tab === "following") userIds = ((await supabase.from("follows").select("followee").eq("follower", me.id)).data ?? []).map((f) => f.followee);
  if (tab === "crew") userIds = me.crew ? ((await supabase.from("crew_members").select("user_id").eq("crew_id", me.crew.id)).data ?? []).map((m) => m.user_id) : [];
  const teams = [me.profile.fav_club, me.profile.fav_national].filter((x): x is string => !!x);
  const [local, team, organized, invites] = await Promise.all([
    loadFeed(supabase, me.id, { userIds, limit: tab === "trending" ? 60 : undefined, district: tab === "foryou" && isDistrict(me.profile.area) ? me.profile.area : undefined }),
    tab === "foryou" ? teamFeed(supabase, teams) : Promise.resolve([]),
    supabase.from("games").select("id", { count: "exact", head: true }).eq("created_by", me.id),
    supabase.rpc("my_invites"),
  ]);
  // right after onboarding, your team's official videos come first; after that, your district's players
  // first with your team's videos mixed in (1 after every 3)
  // trending: the last two weeks' clips with the most likes and views
  // eslint-disable-next-line react-hooks/purity -- a server render: the time is read once per request
  const since = Date.now() - 14 * 24 * 3600 * 1000;
  const posts = tab === "trending"
    ? local.filter((p) => new Date(p.created_at).getTime() >= since && (p.kind === "video" || p.kind === "image")).sort((a, b) => (b.likes * 5 + b.views) - (a.likes * 5 + a.views))
    : q.welcome ? [...team, ...local] : interleave(local, team);
  const firstGame = (organized.count ?? 0) === 0;
  if (teams.length) after(() => refreshTeams(supabase, teams));
  return (
    <>
      {firstGame && <FirstGamePrompt amount={PROMO.amount} need={PROMO.invites} invites={invites.data ?? 0} />}
      <div className="feedtop ftop">
        <Link href="/feed" className={tab === "foryou" ? "on" : ""}>{t("Para ti")}</Link>
        <Link href="/feed?tab=following" className={tab === "following" ? "on" : ""}>{t("Siguiendo")}</Link>
        <Link href="/feed?tab=trending" className={tab === "trending" ? "on" : ""}>{t("Tendencias")}</Link>
        <Link href="/feed?tab=crew" className={tab === "crew" ? "on" : ""}>{t("Equipo")}</Link>
        <span className="sp" />
        <Link href="/crew?tab=friends" aria-label={t("Buscar jugadores")} className="ftop-ic"><Icon name="search" /></Link>
      </div>
      {posts.length ? <Feed posts={posts} me={me.id} /> : (
        <Screen className="page feedempty">
          <div className="empty card">
            {tab === "following" ? t("Sigue a jugadores para ver sus videos aquí.") : tab === "trending" ? t("Aún no hay videos en tendencia esta semana.") : tab === "crew" ? (me.crew ? t("Tu equipo aún no sube videos.") : t("Únete a un equipo para ver sus videos.")) : t("Aún no hay videos. Sube el primero.")}
            <Link href="/post/new" className="btn pri mt16">{t("Subir un video")}</Link>
          </div>
        </Screen>
      )}
    </>
  );
}
