import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { signed } from "@/lib/media";
import { PlayerCard } from "@/components/Profile";
import { Avatar } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/motion/Screen";

export default async function Me() {
  const me = await requireMe();
  const supabase = await db();
  const posts = await loadFeed(supabase, me.id, { userIds: [me.id], limit: 30 });
  const photo = me.profile.avatar_path ? (await signed(supabase, [me.profile.avatar_path])).get(me.profile.avatar_path) : null;
  return (
    <Screen>
      <div className="top">
        <Avatar name={me.profile.display_name} size={46} ring />
        <div style={{ minWidth: 0 }}><div className="b t16 ell">{me.profile.display_name}</div><div className="t12 mut">@{me.profile.handle}{me.profile.position ? ` · ${me.profile.position}` : ""}{me.crew ? ` · ${me.crew.name}` : ""}</div></div>
        <span className="sp" />
        <Link href="/me/edit" className="iconbtn glass dark" aria-label="Settings"><Icon name="gear" /></Link>
      </div>
      <PlayerCard stats={me.stats} posts={posts} profile={me.profile} photo={photo} crew={me.crew?.name} />
      <div className="grid2 mt16">
        <Link href="/goals" className="btn sec">Goals</Link>
        <Link href="/post/new" className="btn pri">Post a clip</Link>
      </div>
      {(me.stats.verified || me.stats.level >= 25 || me.stats.platinum) && <Link href="/review" className="btn sec mt12">Review goals</Link>}
      <Link href="/how" className="btn sec mt12">How Venze works</Link>
      {me.staff && <Link href="/admin" className="btn sec mt12">Staff</Link>}
    </Screen>
  );
}
