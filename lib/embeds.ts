/** A TikTok, YouTube, Instagram or Facebook link pasted by staff → what the feed embeds. Only each site's own official
 *  player is used; nothing is downloaded. */
export type EmbedKind = "tiktok" | "youtube" | "instagram" | "facebook";
export type Embed = { kind: EmbedKind; id: string; author: string | null };

/** TikTok and YouTube players start by themselves (muted); Instagram and Facebook only play on a tap — their rule. */
export const AUTOPLAY_EMBEDS: readonly EmbedKind[] = ["tiktok", "youtube"];

export function parseEmbed(raw: string): Embed | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "tiktok.com") {
    const m = u.pathname.match(/^\/(@[\w.-]+)\/video\/(\d{8,25})/);
    return m ? { kind: "tiktok", id: m[2], author: m[1] } : null;
  }
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return /^[\w-]{11}$/.test(id) ? { kind: "youtube", id, author: null } : null;
  }
  if (host === "youtube.com") {
    const id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1] ?? "";
    return /^[\w-]{11}$/.test(id) ? { kind: "youtube", id, author: null } : null;
  }
  if (host === "instagram.com") {
    const m = u.pathname.match(/^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{6,40})/);
    return m ? { kind: "instagram", id: m[1], author: null } : null;
  }
  if (host === "facebook.com" || host === "web.facebook.com") {
    const id = u.searchParams.get("v") ?? u.pathname.match(/\/(?:videos|reel)\/(?:[\w.-]+\/)?(\d{6,25})/)?.[1] ?? "";
    return /^\d{6,25}$/.test(id) ? { kind: "facebook", id, author: null } : null;
  }
  return null;
}

/** Facebook's short links (fb.watch/…, facebook.com/share/…) only say where the video is when you open them. */
export function needsRedirect(raw: string) {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.replace(/^www\.|^m\./, "");
    return host === "fb.watch" || (host === "facebook.com" && u.pathname.startsWith("/share/"));
  } catch { return false; }
}

/** The official embed player for a post. `play`: starts by itself, muted (browsers only allow muted autoplay),
 *  with no player chrome, and listens for mute/unmute messages from the feed. */
export function embedSrc(e: Pick<Embed, "kind" | "id">, opts: { play?: boolean; origin?: string } = {}) {
  if (e.kind === "instagram") return `https://www.instagram.com/p/${e.id}/embed/`;
  if (e.kind === "facebook") return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(`https://www.facebook.com/watch/?v=${e.id}`)}&show_text=false&width=480`;
  if (e.kind === "tiktok") {
    const p = opts.play ? "&autoplay=1&controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0" : "";
    return `https://www.tiktok.com/player/v1/${e.id}?loop=1&music_info=1&description=1&rel=0${p}`;
  }
  const p = opts.play ? `&autoplay=1&mute=1&loop=1&playlist=${e.id}&controls=0&enablejsapi=1${opts.origin ? `&origin=${encodeURIComponent(opts.origin)}` : ""}` : "";
  return `https://www.youtube-nocookie.com/embed/${e.id}?playsinline=1&rel=0&modestbranding=1${p}`;
}

/** A still for an embed that isn't on screen (YouTube serves one; TikTok doesn't without its API). */
export function embedPoster(e: Pick<Embed, "kind" | "id">) {
  return e.kind === "youtube" ? `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg` : null;
}

/** The message that mutes or unmutes an embed player that's already playing. */
export function soundMessage(kind: "tiktok" | "youtube", on: boolean) {
  return kind === "youtube"
    ? JSON.stringify({ event: "command", func: on ? "unMute" : "mute", args: [] })
    : { type: on ? "unMute" : "mute", value: null, "x-tiktok-player": true };
}
