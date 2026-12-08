import { notFound, redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { signed } from "@/lib/media";
import { PlayerCard } from "@/components/Profile";
import { Avatar, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { block, follow, report } from "@/app/actions/social";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function Player({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const me = await requireMe();
  if (handle === me.profile.handle) redirect("/me");
  const supabase = await db();
  const { data: p } = must(await supabase.from("profiles").select("*, player_stats(*), crew_members(crews(id,name))").eq("handle", handle).maybeSingle(), "profiles");
  if (!p || !p.player_stats) notFound();
  const [posts, f, fc] = await Promise.all([
    loadFeed(supabase, me.id, { userIds: [p.id], limit: 30 }),
    supabase.from("follows").select("follower").eq("follower", me.id).eq("followee", p.id).maybeSingle(),
    supabase.from("follows").select("follower", { count: "exact", head: true }).eq("followee", p.id),
  ]);
  const crew = p.crew_members?.crews;
  const photo = p.avatar_path ? (await signed(supabase, [p.avatar_path])).get(p.avatar_path) : null;
  return (
    <Screen>
      <Top title="PLAYER" back="/feed" />
      <div className="row g12" style={{ marginBottom: 16 }}>
        <Avatar name={p.display_name} size={54} ring />
        <div className="grow">
          <div className="b t16 ell">{p.display_name}</div>
          <div className="t12 mut">@{p.handle}{p.position ? ` · ${p.position}` : ""}{crew ? ` · ${crew.name}` : ""} · {fc.count ?? 0} followers</div>
          {p.bio && <div className="t13 mt8">{p.bio}</div>}
        </div>
        {!p.is_minor && (
          <Form action={follow} className=""><input type="hidden" name="user" value={p.id} /><input type="hidden" name="handle" value={handle} /><input type="hidden" name="on" value={f.data ? "0" : "1"} />
            <Submit small kind={f.data ? "sec" : "pri"}>{f.data ? "Following" : "Follow"}</Submit></Form>
        )}
      </div>
      <PlayerCard stats={p.player_stats} posts={posts} profile={p} photo={photo} crew={crew?.name} />
      <details className="card pad mt24"><summary className="t14 b">Block or report</summary>
        <div className="stack mt12">
          <Form action={block}><input type="hidden" name="user" value={p.id} /><Submit kind="sec">Block @{p.handle}</Submit></Form>
          <Form action={report}><input type="hidden" name="user" value={p.id} />
            <select className="input" name="reason" defaultValue="Harassment"><option>Harassment</option><option>Fake scores</option><option>Impersonation</option><option>Inappropriate content</option></select>
            <Submit kind="sec">Report</Submit></Form>
        </div>
      </details>
    </Screen>
  );
}
