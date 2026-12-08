import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { Feed } from "@/components/Feed";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/motion/Screen";

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireMe();
  const supabase = await db();
  const tab = (await searchParams).tab === "following" ? "following" : (await searchParams).tab === "crew" ? "crew" : "foryou";
  let userIds: string[] | undefined;
  if (tab === "following") userIds = ((await supabase.from("follows").select("followee").eq("follower", me.id)).data ?? []).map((f) => f.followee);
  if (tab === "crew") userIds = me.crew ? ((await supabase.from("crew_members").select("user_id").eq("crew_id", me.crew.id)).data ?? []).map((m) => m.user_id) : [];
  const posts = await loadFeed(supabase, me.id, { userIds });
  return (
    <>
      <div className="feedtop">
        <Link href="/feed?tab=following" className={tab === "following" ? "on" : ""}>Following</Link>
        <Link href="/feed" className={tab === "foryou" ? "on" : ""}>For you</Link>
        <Link href="/feed?tab=crew" className={tab === "crew" ? "on" : ""}>Crew</Link>
        <Link href="/post/new" aria-label="New clip" style={{ position: "absolute", right: 16, color: "#fff" }}><Icon name="camera" /></Link>
      </div>
      {posts.length ? <Feed posts={posts} me={me.id} /> : (
        <Screen className="page feedempty">
          <div className="empty card">
            {tab === "following" ? "Follow players to see their clips here." : tab === "crew" ? (me.crew ? "Your crew hasn't posted yet." : "Join a crew to see its clips.") : "No clips yet. Post the first one."}
            <Link href="/post/new" className="btn pri mt16">Post a clip</Link>
          </div>
        </Screen>
      )}
    </>
  );
}
