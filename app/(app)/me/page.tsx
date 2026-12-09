import Link from "@/components/motion/Go";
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

const POS: Record<string, string> = { GK: "Arquero", DF: "Defensa", MF: "Medio", FW: "Delantero" };

export default async function Me() {
  const me = await requireMe();
  const supabase = await db();
  const [posts, form] = await Promise.all([loadFeed(supabase, me.id, { userIds: [me.id], limit: 30 }), recentForm(supabase, me.id)]);
  const photo = me.profile.avatar_path ? (await signed(supabase, [me.profile.avatar_path])).get(me.profile.avatar_path) : null;
  return (
    <Screen>
      <div className="top">
        <Avatar name={me.profile.display_name} size={46} ring />
        <div style={{ minWidth: 0 }}><div className="b t16 ell">{me.profile.display_name}</div>
          <div className="t12 mut ell">@{me.profile.handle}{me.profile.position ? ` · ${POS[me.profile.position] ?? me.profile.position}` : ""}{me.profile.area ? ` · ${me.profile.area}` : ""}{me.crew ? ` · ${me.crew.name}` : ""}</div></div>
        <span className="sp" />
        <Link href="/me/edit" className="iconbtn glass dark" aria-label="Ajustes"><Icon name="gear" /></Link>
      </div>
      <FanBadges ids={[me.profile.fav_club, me.profile.fav_national]} />
      <div className="mt12" />
      <PlayerCard stats={me.stats} posts={posts} profile={me.profile} photo={photo} crew={me.crew?.name} form={form} />
      <div className="grid2 mt16">
        <Link href="/post/new?goal=1" className="btn pri">Subir un gol</Link>
        <Link href="/post/new" className="btn sec">Subir video</Link>
      </div>
      <div className="grid2 mt12">
        <Link href="/goals" className="btn sec">Retos</Link>
        <Link href="/championships" className="btn sec">Torneos</Link>
      </div>
      {(me.stats.verified || me.stats.level >= 25 || me.stats.platinum) && <Link href="/review" className="btn sec mt12">Revisar retos</Link>}
      <Link href="/how" className="btn sec mt12">Cómo funciona Venze</Link>
      {me.staff && <Link href="/admin" className="btn sec mt12">Equipo Venze</Link>}
    </Screen>
  );
}
