"use client";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/motion/Go";
import { browserDb } from "@/lib/supabase/browser";
import { compact } from "@/lib/format";
import type { FeedPost } from "@/lib/feed";
import { Icon } from "./Icon";
import { Lvl } from "./ui";
import { embedSrc } from "@/lib/embeds";
import { useT } from "./I18n";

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

function Post({ p: post, me }: { p: FeedPost; me: string }) {
  const [liked, setLiked] = useState(post.liked);
  const [count, setCount] = useState(post.likes);
  const [muted, setMuted] = useState(true);
  const [heart, setHeart] = useState(0);
  const [prog, setProg] = useState(0);
  const lastTap = useRef(0);
  const t = useT();
  async function toggle(force?: boolean) {
    const db = browserDb();
    const next = force ?? !liked;
    if (next === liked) { if (next) setHeart((h) => h + 1); return; }
    if (next) setHeart((h) => h + 1);
    setLiked(next); setCount((c) => c + (next ? 1 : -1));
    const { error } = next ? await db.from("likes").insert({ post_id: post.id, user_id: me }) : await db.from("likes").delete().eq("post_id", post.id).eq("user_id", me);
    if (error) { setLiked(!next); setCount((c) => c + (next ? -1 : 1)); }
  }
  /** One tap: sound on/off. Two quick taps: like, with a big heart. */
  function tap() {
    const now = Date.now();
    if (now - lastTap.current < 300) { void toggle(true); lastTap.current = 0; return; }
    lastTap.current = now;
    setTimeout(() => { if (lastTap.current === now && post.kind === "video") setMuted((m) => !m); }, 310);
  }
  return (
    <section className="post">
      {post.kind === "tiktok" || post.kind === "youtube" ? (
        <iframe className="media embed" src={embedSrc({ kind: post.kind, id: post.embedId ?? "" })} title={post.caption ?? t("Video")} loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      ) : post.kind === "video" ? (
        <video src={post.url} loop muted={muted} playsInline preload="metadata" onClick={tap}
          onTimeUpdate={(e) => setProg(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} />
      ) : <img className="media" src={post.url} alt={post.caption ?? ""} onClick={tap} />}
      {heart > 0 && <span key={heart} className="bigheart" aria-hidden><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /></svg></span>}
      {post.kind === "video" && <div className="progress"><i style={{ "--p": prog } as React.CSSProperties} /></div>}
      <div className="grad" />
      {post.team ? <div className="rail" /> : <div className="rail">
        {post.kind !== "tiktok" && post.kind !== "youtube" && <Link href={`/u/${post.user.handle}`} className="av ring" style={{ width: 46, height: 46 }}>{post.user.name.slice(0, 2).toUpperCase()}</Link>}
        <button onClick={() => void toggle()} className={liked ? "liked" : ""} aria-label={t("Me gusta")}><Icon name="heart" />{compact(count)}</button>
        <Link href={`/p/${post.id}`} aria-label={t("Comentarios")}><Icon name="comment" />{compact(post.comments)}</Link>
        {post.kind === "video" && <button onClick={() => setMuted((m) => !m)} aria-label={muted ? t("Activar sonido") : t("Silenciar")}><Icon name="music" />{muted ? t("No") : t("Sí")}</button>}
      </div>}
      <div className="meta">
        {post.kind === "tiktok" || post.kind === "youtube"
          ? <div className="row g8"><span className="b t16">{post.author ?? (post.kind === "tiktok" ? "TikTok" : "YouTube")}</span><span className={`pill${post.team ? " acc" : ""}`}>{post.team ? t("Tu equipo") : post.kind === "tiktok" ? "TikTok" : "YouTube"}</span></div>
          : <div className="row g8"><Link href={`/u/${post.user.handle}`} className="b t16">@{post.user.handle}</Link><Lvl tier={post.user.tier} level={post.user.level} />{post.goal && <span className="pill acc">⚽ {t("Gol")}</span>}</div>}
        {post.caption && <p className="t14 mt8 caption">{post.caption}</p>}
        {post.court && <span className="chip mt8"><Icon name="pin" size={14} />{post.court}</span>}
      </div>
    </section>
  );
}
