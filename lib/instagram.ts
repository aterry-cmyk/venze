/** Clubs' public Instagram Reels, asked for by Venze's own Instagram professional account (Meta's Business Discovery).
 *  The feed plays them with Instagram's embed player; nothing is downloaded. Server only. */

const GRAPH = "https://graph.facebook.com";

/** "@realmadrid", "realmadrid" or an instagram.com profile link → the username Meta knows it by. */
export function parseHandle(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (!/^(www\.)?instagram\.com$/.test(u.hostname)) return null;
    s = u.pathname.split("/").filter(Boolean)[0] ?? "";
  } catch { /* not a link */ }
  s = s.replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
}

/** A post's link → its shortcode (what the embed player takes). */
export function shortcodeOf(permalink: string | undefined) {
  return permalink?.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{6,40})/)?.[1] ?? null;
}

type GraphError = { error?: { message?: string; code?: number; error_subcode?: number } };

/** Meta's error codes → what staff can do about them. */
export function graphProblem(e: GraphError["error"], context: "connect" | "club" = "connect"): string {
  const code = e?.code;
  if (code === 190 || code === 102) return "Meta rechazó el token: venció o no es de esta app. Genera uno nuevo en el Explorador de la API Graph.";
  if (code === 101 || (code === 1 && /client.?secret|client.?id|app.?secret/i.test(e?.message ?? ""))) return "El ID de la app o la clave secreta no coinciden. Cópialos de Configuración → Básica en tu app de Meta.";
  if (code === 10 || code === 200 || code === 3) return "Falta un permiso. Al generar el token marca instagram_basic, instagram_manage_insights, pages_show_list, pages_read_engagement y business_management.";
  if (code === 4 || code === 17 || code === 32 || code === 613) return "Meta pide esperar un poco (demasiadas consultas). Prueba en unos minutos.";
  if (context === "club" && (code === 110 || code === 100)) return "No encontré esa cuenta en Instagram, o no es una cuenta profesional (de empresa o creador).";
  return `Meta no respondió bien${code ? ` (código ${code})` : ""}. Revisa los pasos e intenta de nuevo.`;
}

class Graph extends Error {
  constructor(public problem: string) { super(problem); }
}

async function graph<T>(path: string, params: Record<string, string>, fetcher: typeof fetch, context: "connect" | "club" = "connect"): Promise<T> {
  const url = `${GRAPH}/${path}?${new URLSearchParams(params)}`;
  let res: Response;
  try {
    res = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Graph("No pude conectar con Meta. Intenta de nuevo en un momento.");
  }
  const body = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok || body.error) throw new Graph(graphProblem(body.error, context));
  return body;
}

export type Reel = { id: string; caption: string; published: string; author: string };

type Media = { id: string; media_type?: string; permalink?: string; caption?: string; timestamp?: string };

/** A club's newest Reels (public, from a professional account), newest first. */
export async function latestReels(igUserId: string, token: string, username: string, fetcher: typeof fetch = fetch, limit = 12): Promise<Reel[]> {
  const fields = `business_discovery.username(${username}){username,media.limit(30){media_type,permalink,caption,timestamp}}`;
  const r = await graph<{ business_discovery?: { username?: string; media?: { data?: Media[] } } }>(igUserId, { fields, access_token: token }, fetcher, "club");
  const author = `@${r.business_discovery?.username ?? username}`;
  const out: Reel[] = [];
  for (const m of r.business_discovery?.media?.data ?? []) {
    const id = shortcodeOf(m.permalink);
    if (!id || !m.timestamp || m.media_type !== "VIDEO") continue;   // every video on Instagram is a Reel now
    out.push({ id, caption: (m.caption ?? "").replace(/\s+/g, " ").trim().slice(0, 200), published: new Date(m.timestamp).toISOString(), author });
    if (out.length >= limit) break;
  }
  return out;
}

export type Connection = { token: string; igUserId: string; username: string; page: string };

/**
 * What staff paste (the app's ID and secret, and a token from the Graph API Explorer) → a connection that doesn't expire:
 * the short token becomes a long-lived one, which gives the Page's own token, and the Page leads to its Instagram account.
 * The secret is used once here and never saved. Last, it asks for its own Reels to prove Business Discovery works.
 */
export async function connect(input: { appId: string; appSecret: string; token: string }, fetcher: typeof fetch = fetch): Promise<{ ok: true; c: Connection } | { ok: false; error: string }> {
  const appId = input.appId.trim(), appSecret = input.appSecret.trim(), short = input.token.trim();
  if (!/^\d{5,25}$/.test(appId)) return { ok: false, error: "El ID de la app son solo números. Está arriba en el panel de tu app de Meta." };
  if (!/^[a-f0-9]{20,64}$/i.test(appSecret)) return { ok: false, error: "La clave secreta de la app no tiene el formato correcto (Configuración → Básica → Mostrar)." };
  if (short.length < 40 || /\s/.test(short)) return { ok: false, error: "Pega el token completo del Explorador de la API Graph." };
  try {
    const long = await graph<{ access_token?: string }>("oauth/access_token", { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: short }, fetcher);
    if (!long.access_token) return { ok: false, error: "Meta no devolvió un token. Genera uno nuevo e intenta otra vez." };
    const pages = await graph<{ data?: { id: string; name: string; access_token?: string; instagram_business_account?: { id: string; username?: string } }[] }>(
      "me/accounts", { fields: "name,access_token,instagram_business_account{id,username}", limit: "50", access_token: long.access_token }, fetcher);
    const page = (pages.data ?? []).find((p) => p.instagram_business_account?.id && p.access_token);
    if (!page) return { ok: false, error: "No encontré una página de Facebook con una cuenta de Instagram profesional conectada. Al generar el token, elige la página y la cuenta de Instagram de Venze." };
    const ig = page.instagram_business_account!;
    const username = ig.username?.toLowerCase();
    if (!username || !/^[a-z0-9._]{1,30}$/.test(username)) return { ok: false, error: "La cuenta de Instagram conectada no tiene un usuario válido." };
    await latestReels(ig.id, page.access_token!, username, fetcher, 1);
    return { ok: true, c: { token: page.access_token!, igUserId: ig.id, username, page: page.name } };
  } catch (e) {
    return { ok: false, error: e instanceof Graph ? e.problem : "No pude conectar con Meta. Intenta de nuevo en un momento." };
  }
}

/** For staff typing a club's account: does Meta find it? (null = yes) */
export async function checkClub(igUserId: string, token: string, username: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  try { await latestReels(igUserId, token, username, fetcher, 1); return null; }
  catch (e) { return e instanceof Graph ? e.problem : "No pude conectar con Meta."; }
}
