import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { Avatar, Lvl, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { ago } from "@/lib/format";
import { comment, deletePost, report } from "@/app/actions/social";
import { Screen } from "@/components/motion/Screen";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const [p] = await loadFeed(supabase, me.id, { postId: id, limit: 1 });
  if (!p) notFound();
  const { data: comments } = await supabase.from("comments").select("id,body,created_at,user_id,profiles(display_name,handle)").eq("post_id", id).order("created_at").limit(200);
  return (
    <Screen>
      <Top title="CLIP" back="/feed" />
      <div className="card" style={{ overflow: "hidden" }}>
        {p.kind === "video" ? <video src={p.url} controls playsInline loop style={{ width: "100%", maxHeight: "70dvh", background: "#000" }} /> : <img src={p.url} alt="" style={{ width: "100%" }} />}
        <div className="pad">
          <div className="row g8"><Link href={`/u/${p.user.handle}`} className="b">@{p.user.handle}</Link><Lvl tier={p.user.tier} level={p.user.level} /><span className="sp" /><span className="t12 mut2">{ago(p.created_at)}</span></div>
          {p.caption && <p className="t14 mt8">{p.caption}</p>}
          <div className="t13 mut mt8">{p.likes} likes{p.court ? ` · ${p.court}` : ""}</div>
        </div>
      </div>
      <div className="sec">Comments</div>
      <div className="card list">
        {(comments ?? []).map((c) => (
          <div key={c.id} className="li" style={{ alignItems: "flex-start" }}>
            <Avatar name={c.profiles?.display_name ?? "Player"} size={32} />
            <div style={{ flex: 1 }}><span className="b t14">{c.profiles?.display_name ?? "Player"}</span> <span className="t12 mut2">{ago(c.created_at)}</span><div className="t14">{c.body}</div></div>
          </div>
        ))}
        {(comments ?? []).length === 0 && <div className="li t13 mut">No comments yet.</div>}
      </div>
      <Form action={comment} className="row g8 mt12"><input type="hidden" name="post" value={id} /><input className="input" name="body" maxLength={300} placeholder="Add a comment" required /><Submit small>Send</Submit></Form>
      <div className="mt24">
        {p.mine ? (
          <Form action={deletePost}><input type="hidden" name="post" value={id} /><Submit kind="sec" small>Delete clip</Submit></Form>
        ) : (
          <details className="card pad"><summary className="t14 b">Report this clip</summary>
            <Form action={report} className="stack mt12"><input type="hidden" name="post" value={id} />
              <select className="input" name="reason" defaultValue="Inappropriate"><option>Inappropriate</option><option>Someone filmed without agreeing</option><option>Hate or harassment</option><option>Spam</option><option>Fake goal</option></select>
              <Submit kind="sec">Send report</Submit></Form>
          </details>
        )}
      </div>
    </Screen>
  );
}
