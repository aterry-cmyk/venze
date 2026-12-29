/** A TikTok or YouTube link pasted by staff → what the feed embeds. Only official players (TikTok's and YouTube's own) are used. */
export type Embed = { kind: "tiktok" | "youtube"; id: string; author: string | null };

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
  return null;
}

/** The official embed player for a post. `play`: starts by itself, muted (browsers only allow muted autoplay),
 *  with no player chrome, and listens for mute/unmute messages from the feed. */
export function embedSrc(e: Pick<Embed, "kind" | "id">, opts: { play?: boolean; origin?: string } = {}) {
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
export function soundMessage(kind: Embed["kind"], on: boolean) {
  return kind === "youtube"
    ? JSON.stringify({ event: "command", func: on ? "unMute" : "mute", args: [] })
    : { type: on ? "unMute" : "mute", value: null, "x-tiktok-player": true };
}
