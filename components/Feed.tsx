"use client";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/motion/Go";
import { browserDb } from "@/lib/supabase/browser";
import { compact } from "@/lib/format";
import type { FeedPost } from "@/lib/feed";
import { Icon } from "./Icon";
import { AUTOPLAY_EMBEDS, embedPoster, embedSrc, soundMessage, type EmbedKind } from "@/lib/embeds";
import { useT } from "./I18n";
import { AvatarBust } from "./AvatarBust";
import { readAvatar } from "@/lib/avatar";

/** Full-screen vertical clips. The one on screen plays by itself (uploads, YouTube and TikTok, muted until the
 *  player turns sound on, then sound stays on for the next ones); the others pause, and embeds off screen are
 *  just a still, so the feed stays light. */
export function Feed({ posts, me }: { posts: FeedPost[]; me: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [sound, setSound] = useState(false);
  useEffect(() => {
    const items = wrap.current?.querySelectorAll<HTMLElement>("section.post") ?? [];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting && e.intersectionRatio > 0.6) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { threshold: [0, 0.6, 1] });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [posts]);
  return (
    <div className="feedwrap" ref={wrap}>
      {posts.map((p, i) => <Post key={p.id} p={p} me={me} i={i} active={i === active} near={Math.abs(i - active) <= 1} sound={sound} setSound={setSound} />)}
    </div>
  );
}

const SITE: Record<string, string> = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" };

type PostProps = { p: FeedPost; me: string; i: number; active: boolean; near: boolean; sound: boolean; setSound: (f: (s: boolean) => boolean) => void };

function Post({ p: post, me, i, active, near, sound, setSound }: PostProps) {
  const [liked, setLiked] = useState(post.liked);
  const [count, setCount] = useState(post.likes);
  const [heart, setHeart] = useState(0);
  const [prog, setProg] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const embed = post.kind === "tiktok" || post.kind === "youtube" || post.kind === "instagram" || post.kind === "facebook";
  const auto = AUTOPLAY_EMBEDS.includes(post.kind as EmbedKind);
  const [follows, setFollows] = useState(post.following);
  const counted = useRef(false);
  const lastTap = useRef(0);
  const t = useT();
  // the clip on screen plays, the rest pause (and rewind once they're out of reach)
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (active) v.play().catch(() => {});
    else { v.pause(); if (!near) v.currentTime = 0; }
  }, [active, near]);
  // sound on/off reaches an embed player that's already playing
  function tellEmbed() {
    if (!auto || !frame.current?.contentWindow) return;
    frame.current.contentWindow.postMessage(soundMessage(post.kind as "tiktok" | "youtube", sound), "*");
  }
  useEffect(tellEmbed);
  function toggleSound() {
    setSound((s) => !s);
  }
  async function toggle(force?: boolean) {
    const db = browserDb();
    const next = force ?? !liked;
    if (next === liked) { if (next) setHeart((h) => h + 1); return; }
    if (next) { setHeart((h) => h + 1); navigator.vibrate?.(12); }
    setLiked(next); setCount((c) => c + (next ? 1 : -1));
    const { error } = next ? await db.from("likes").insert({ post_id: post.id, user_id: me }) : await db.from("likes").delete().eq("post_id", post.id).eq("user_id", me);
    if (error) { setLiked(!next); setCount((c) => c + (next ? -1 : 1)); }
  }
  async function follow() {
    const next = !follows;
    setFollows(next);
    const db = browserDb();
    const { error } = next ? await db.from("follows").insert({ follower: me, followee: post.user.id }) : await db.from("follows").delete().eq("follower", me).eq("followee", post.user.id);
    if (error) setFollows(!next);
  }
  /** a view counts once per clip per visit, after a second of play */
  function onTime(v: HTMLVideoElement) {
    setProg(v.currentTime / (v.duration || 1));
    if (!counted.current && v.currentTime > 1 && !post.mine) {
      counted.current = true;
      void browserDb().rpc("view_post", { p_post: post.id });
    }
  }
  async function share() {
    const url = `${location.origin}/p/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url, title: "Venze" });
      else { await navigator.clipboard.writeText(url); }
    } catch { /* the person closed the share sheet */ }
  }
  /** One tap: sound on/off. Two quick taps: like, with a big heart. */
  function tap() {
    if (post.team) { toggleSound(); return; }   // team videos aren't posts: nothing to like
    const now = Date.now();
    if (now - lastTap.current < 300) { void toggle(true); lastTap.current = 0; return; }
    lastTap.current = now;
    setTimeout(() => { if (lastTap.current === now && (post.kind === "video" || auto)) toggleSound(); }, 310);
  }
  return (
    <section className={`post${active ? " on" : ""}`} data-i={i}>
      {embed ? (
        active ? (
          <iframe ref={frame} className={`media embed ${post.kind}`} src={embedSrc({ kind: post.kind as EmbedKind, id: post.embedId ?? "" }, { play: true, origin: typeof location === "undefined" ? undefined : location.origin })}
            title={post.caption ?? t("Video")} onLoad={() => { setLoading(false); setTimeout(tellEmbed, 600); }}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        ) : embedPoster({ kind: post.kind as EmbedKind, id: post.embedId ?? "" })
          ? <img className="media poster" src={embedPoster({ kind: post.kind as EmbedKind, id: post.embedId ?? "" }) ?? ""} alt="" loading="lazy" />
          : <div className={`media poster ${post.kind}`} aria-hidden />
      ) : post.kind === "video" ? (
        <video ref={video} src={post.url} loop muted={!sound} playsInline preload={near ? "auto" : "metadata"} onClick={tap}
          onTimeUpdate={(e) => onTime(e.currentTarget)} onPause={() => setPaused(true)} onPlay={() => setPaused(false)}
          onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)} onCanPlay={() => setLoading(false)} />
      ) : <img className="media" src={post.url} alt={post.caption ?? ""} onClick={tap} />}
      {auto && active && <button type="button" className="tapzone" onClick={tap} aria-label={sound ? t("Silenciar") : t("Activar sonido")} />}
      {active && loading && (post.kind === "video" || embed) && <span className="fload" aria-hidden />}
      {active && !sound && (post.kind === "video" || auto) && <button type="button" className="soundhint" onClick={toggleSound}><Icon name="mute" size={16} /> {t("Toca para activar el sonido")}</button>}
      {heart > 0 && <span key={heart} className="bigheart" aria-hidden><svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /></svg>
        {Array.from({ length: 8 }, (_, k) => <i key={k} className="spark" style={{ "--a": `${k * 45}deg` } as React.CSSProperties} />)}</span>}
      {post.kind === "video" && active && paused && !loading && <span className="fplay" aria-hidden><Icon name="play" size={34} /></span>}
      {post.kind === "video" && <div className="progress"><i style={{ "--p": prog } as React.CSSProperties} /></div>}
      <div className="grad" />
      {post.team ? <div className="rail">{auto && <button onClick={toggleSound} aria-label={sound ? t("Silenciar") : t("Activar sonido")}><Icon name={sound ? "sound" : "mute"} /></button>}</div> : <div className="rail">
        <button onClick={() => void toggle()} className={liked ? "liked" : ""} aria-label={t("Me gusta")}><Icon name="heart" />{compact(count)}</button>
        <Link href={`/p/${post.id}`} aria-label={t("Comentarios")}><Icon name="comment" />{compact(post.comments)}</Link>
        <button onClick={() => void share()} aria-label={t("Compartir")}><Icon name="share" />{t("Compartir")}</button>
        {(post.kind === "video" || auto) && <button onClick={toggleSound} aria-label={sound ? t("Silenciar") : t("Activar sonido")}><Icon name={sound ? "sound" : "mute"} /></button>}
      </div>}
      <div className="meta">
        {embed
          ? <div className="row g8"><span className="b t16">{post.author ?? SITE[post.kind]}</span><span className={`pill${post.team ? " acc" : ""}`}>{post.team ? (post.kind === "instagram" ? "Reels" : post.short ? "Shorts" : t("Tu equipo")) : post.short ? "Shorts" : SITE[post.kind]}</span></div>
          : <div className="row g8">
              <Link href={`/u/${post.user.handle}`} className={`fav${readAvatar(post.user.avatar) ? " block" : ""}`} aria-label={post.user.name}>{readAvatar(post.user.avatar) ? <AvatarBust cfg={readAvatar(post.user.avatar)!} size={40} /> : post.user.name.slice(0, 2).toUpperCase()}</Link>
              <Link href={`/u/${post.user.handle}`} className="b t16 ell">@{post.user.handle}</Link>
              {!post.mine && <button type="button" className={`ffollow${follows ? " on" : ""}`} onClick={() => void follow()}>{follows ? t("Siguiendo") : t("Seguir")}</button>}
              {post.goal && <span className="pill acc">⚽ {t("Gol")}</span>}
            </div>}
        {post.caption && <p className="t15 mt8 caption">{post.caption.split(/(#[\p{L}\p{N}_]+)/u).map((w, i) => w.startsWith("#") ? <span key={i} className="acc b">{w}</span> : w)}</p>}
        {post.court && <span className="chip mt8"><Icon name="pin" size={14} />{post.court}</span>}
      </div>
    </section>
  );
}
