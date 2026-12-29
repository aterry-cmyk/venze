/** Official team channels on YouTube: what staff type → a channel id, and the channel's latest embeddable uploads. */

/** "UC…" ids, channel URLs, "@handle" or youtube.com/@handle links. */
export function parseChannel(raw: string): { id: string } | { handle: string } | null {
  const s = raw.trim();
  if (/^UC[A-Za-z0-9_-]{22}$/.test(s)) return { id: s };
  if (/^@[\w.-]{3,30}$/.test(s)) return { handle: s };
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (!/^(www\.|m\.)?youtube\.com$/.test(u.hostname)) return null;
  const id = u.pathname.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1];
  if (id) return { id };
  const handle = u.pathname.match(/^\/(@[\w.-]{3,30})/)?.[1];
  return handle ? { handle } : null;
}

const API = "https://www.googleapis.com/youtube/v3";

async function get<T>(path: string, key: string): Promise<T> {
  const res = await fetch(`${API}/${path}&key=${encodeURIComponent(key)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`YouTube ${res.status}`);
  return res.json() as Promise<T>;
}

/** A handle → its channel id (1 quota unit). */
export async function channelIdFor(handle: string, key: string) {
  const r = await get<{ items?: { id: string }[] }>(`channels?part=id&forHandle=${encodeURIComponent(handle)}`, key);
  return r.items?.[0]?.id ?? null;
}

export type Upload = { id: string; title: string; channel: string; published: string; short?: boolean };

type Items = { items?: { snippet: { title: string; channelTitle: string; publishedAt: string; resourceId: { videoId: string } } }[] };
const toUploads = (l: Items, short: boolean): Upload[] =>
  (l.items ?? []).map((i) => ({ id: i.snippet.resourceId.videoId, title: i.snippet.title, channel: i.snippet.channelTitle, published: i.snippet.publishedAt, short }));

/** The newest uploads and Shorts of each channel that YouTube allows to be embedded (3 quota units per channel).
 *  A channel's Shorts are its "UUSH" list; a channel with no Shorts simply has none. */
export async function latestUploads(channelIds: string[], key: string, perChannel = 10): Promise<Upload[]> {
  const out: Upload[] = [];
  for (const ch of channelIds) {
    const [list, shorts] = await Promise.all([
      get<Items>(`playlistItems?part=snippet&maxResults=${perChannel}&playlistId=UU${ch.slice(2)}`, key),
      get<Items>(`playlistItems?part=snippet&maxResults=${perChannel}&playlistId=UUSH${ch.slice(2)}`, key).catch(() => ({ items: [] }) as Items),
    ]);
    const shortIds = new Set(toUploads(shorts, true).map((s) => s.id));
    const seen = new Set<string>();
    const items = [...toUploads(shorts, true), ...toUploads(list, false).map((u) => ({ ...u, short: shortIds.has(u.id) }))]
      .filter((u) => !seen.has(u.id) && !!seen.add(u.id));
    if (!items.length) continue;
    const status = await get<{ items?: { id: string; status: { embeddable: boolean; privacyStatus: string } }[] }>(`videos?part=status&id=${items.map((i) => i.id).join(",")}`, key);
    const ok = new Set((status.items ?? []).filter((v) => v.status.embeddable && v.status.privacyStatus === "public").map((v) => v.id));
    out.push(...items.filter((i) => ok.has(i.id)));
  }
  return out;
}

/** Mix `extra` into `main`: one extra item after every `every` main items (the rest of `extra` is dropped). */
export function interleave<T, U = T>(main: T[], extra: U[], every = 3): (T | U)[] {
  if (!extra.length) return main;
  const out: (T | U)[] = [];
  let e = 0;
  main.forEach((m, i) => {
    out.push(m);
    if ((i + 1) % every === 0 && e < extra.length) out.push(extra[e++]);
  });
  // with almost no local posts, the team videos carry the feed
  if (main.length < every) out.push(...extra.slice(e, e + 6));
  return out;
}
