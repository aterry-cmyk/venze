"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { browserDb } from "@/lib/supabase/browser";
import { compact } from "@/lib/format";
import type { FeedPost } from "@/lib/feed";
import { Icon } from "./Icon";
import { Lvl } from "./ui";

/** Full-screen vertical clips: the one on screen plays, the rest pause. */
export function Feed({ posts, me }: { posts: FeedPost[]; me: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vids = wrap.current?.querySelectorAll("video") ?? [];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting && e.intersectionRatio > 0.6) v.play().catch(() => {}); else v.pause();
      }
    }, { threshold: [0, 0.6, 1] });
    vids.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, [posts]);
  return (
    <div className="feedwrap" ref={wrap}>
      {posts.map((p) => <Post key={p.id} p={p} me={me} />)}
    </div>
  );
}

function Post({ p, me }: { p: FeedPost; me: string }) {
  const [liked, setLiked] = useState(p.liked);
  const [count, setCount] = useState(p.likes);
  const [muted, setMuted] = useState(true);
  async function toggle() {
    const db = browserDb();
    const next = !liked;
    setLiked(next); setCount((c) => c + (next ? 1 : -1));
    const { error } = next ? await db.from("likes").insert({ post_id: p.id, user_id: me }) : await db.from("likes").delete().eq("post_id", p.id).eq("user_id", me);
    if (error) { setLiked(!next); setCount((c) => c + (next ? -1 : 1)); }
  }
  return (
    <section className="post">
      {p.kind === "video" ? (
        <video src={p.url} loop muted={muted} playsInline preload="metadata" onClick={() => setMuted((m) => !m)} />
      ) : <img className="media" src={p.url} alt={p.caption ?? ""} onDoubleClick={toggle} />}
      <div className="grad" />
      <div className="rail">
        <Link href={`/u/${p.user.handle}`} className="av ring" style={{ width: 46, height: 46 }}>{p.user.name.slice(0, 2).toUpperCase()}</Link>
        <button onClick={toggle} className={liked ? "liked" : ""} aria-label="Like"><Icon name="heart" />{compact(count)}</button>
        <Link href={`/p/${p.id}`} aria-label="Comments"><Icon name="comment" />{compact(p.comments)}</Link>
        {p.kind === "video" && <button onClick={() => setMuted((m) => !m)} aria-label={muted ? "Sound on" : "Sound off"}><Icon name="music" />{muted ? "Off" : "On"}</button>}
      </div>
      <div className="meta">
        <div className="row g8"><Link href={`/u/${p.user.handle}`} className="b t16">@{p.user.handle}</Link><Lvl tier={p.user.tier} level={p.user.level} /></div>
        {p.caption && <p className="t14 mt8" style={{ lineHeight: 1.4 }}>{p.caption}</p>}
        {p.court && <span className="chip mt8"><Icon name="pin" size={14} />{p.court}</span>}
      </div>
    </section>
  );
}
