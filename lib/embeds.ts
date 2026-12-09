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

/** The official embed player for a post. */
export function embedSrc(e: Pick<Embed, "kind" | "id">) {
  return e.kind === "tiktok"
    ? `https://www.tiktok.com/player/v1/${e.id}?loop=1&music_info=1&description=1&rel=0`
    : `https://www.youtube-nocookie.com/embed/${e.id}?playsinline=1&rel=0&modestbranding=1`;
}
