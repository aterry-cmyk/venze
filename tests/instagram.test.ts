import { describe, expect, it } from "vitest";
import { checkClub, connect, graphProblem, latestReels, parseHandle, shortcodeOf } from "@/lib/instagram";

/** A fake Meta: answers by path, records every URL asked for. */
function meta(routes: Record<string, unknown>, status: Record<string, number> = {}) {
  const asked: URL[] = [];
  const fetcher = (async (input: RequestInfo | URL) => {
    const u = new URL(String(input));
    asked.push(u);
    const key = Object.keys(routes).find((k) => u.pathname.endsWith(k));
    if (!key) return new Response(JSON.stringify({ error: { code: 100, message: "Unknown path" } }), { status: 400 });
    return new Response(JSON.stringify(routes[key]), { status: status[key] ?? 200 });
  }) as typeof fetch;
  return { fetcher, asked };
}

const MEDIA = { business_discovery: { username: "realmadrid", media: { data: [
  { id: "1", media_type: "VIDEO", permalink: "https://www.instagram.com/reel/DAbc123xyz_/", caption: "¡Golazo!\n#HalaMadrid", timestamp: "2026-12-28T20:00:00+0000" },
  { id: "2", media_type: "IMAGE", permalink: "https://www.instagram.com/p/DPhoto12345/", caption: "Foto", timestamp: "2026-12-28T19:00:00+0000" },
  { id: "3", media_type: "CAROUSEL_ALBUM", permalink: "https://www.instagram.com/p/DCarousel12/", timestamp: "2026-12-28T18:00:00+0000" },
  { id: "4", media_type: "VIDEO", permalink: "https://www.instagram.com/p/DVideo12345/", timestamp: "2026-12-27T18:00:00+0000" },
] } } };

describe("instagram handles and links", () => {
  it("reads @user, user and profile links", () => {
    expect(parseHandle("@RealMadrid")).toBe("realmadrid");
    expect(parseHandle("fcbarcelona")).toBe("fcbarcelona");
    expect(parseHandle("https://www.instagram.com/club.alianza_lima/?hl=es")).toBe("club.alianza_lima");
    expect(parseHandle("https://tiktok.com/@x")).toBeNull();
    expect(parseHandle("has space")).toBeNull();
    expect(parseHandle("")).toBeNull();
  });
  it("takes the shortcode out of a post link", () => {
    expect(shortcodeOf("https://www.instagram.com/reel/DAbc123xyz_/")).toBe("DAbc123xyz_");
    expect(shortcodeOf("https://www.instagram.com/p/C1-2_3abc/")).toBe("C1-2_3abc");
    expect(shortcodeOf("https://example.com/reel/abc")).toBeNull();
  });
});

describe("a club's Reels", () => {
  it("keeps only videos, newest first, with the club's name and a tidy caption", async () => {
    const { fetcher, asked } = meta({ "/17841400000000000": MEDIA });
    const reels = await latestReels("17841400000000000", "PAGE_TOKEN", "realmadrid", fetcher);
    expect(reels).toEqual([
      { id: "DAbc123xyz_", caption: "¡Golazo! #HalaMadrid", published: "2026-12-28T20:00:00.000Z", author: "@realmadrid" },
      { id: "DVideo12345", caption: "", published: "2026-12-27T18:00:00.000Z", author: "@realmadrid" },
    ]);
    expect(asked[0].searchParams.get("fields")).toContain("business_discovery.username(realmadrid)");
    expect(asked[0].searchParams.get("access_token")).toBe("PAGE_TOKEN");
  });
  it("says plainly when the club's account isn't found or isn't professional", async () => {
    const { fetcher } = meta({ "/1784": { error: { code: 110, message: "Invalid user id" } } }, { "/1784": 400 });
    expect(await checkClub("1784", "T", "someone.personal", fetcher)).toMatch(/cuenta profesional/);
  });
});

describe("connecting Venze's Instagram", () => {
  const good = { appId: "1234567890123456", appSecret: "0123456789abcdef0123456789abcdef", token: "EAA" + "x".repeat(120) };
  const pages = { data: [
    { id: "p1", name: "Otra página", access_token: "OTHER" },
    { id: "p2", name: "Venze", access_token: "PAGE_TOKEN", instagram_business_account: { id: "17841400000000000", username: "VenzeApp" } },
  ] };

  it("turns the short token into the Page's permanent one and finds the Instagram account", async () => {
    const { fetcher, asked } = meta({ "/oauth/access_token": { access_token: "LONG_USER_TOKEN", expires_in: 5183944 }, "/me/accounts": pages, "/17841400000000000": MEDIA });
    const r = await connect(good, fetcher);
    expect(r).toEqual({ ok: true, c: { token: "PAGE_TOKEN", igUserId: "17841400000000000", username: "venzeapp", page: "Venze" } });
    expect(asked[0].searchParams.get("grant_type")).toBe("fb_exchange_token");
    expect(asked[1].searchParams.get("access_token")).toBe("LONG_USER_TOKEN");
    expect(asked[2].searchParams.get("access_token")).toBe("PAGE_TOKEN");
  });
  it("refuses what isn't shaped right before asking Meta", async () => {
    const { fetcher, asked } = meta({});
    expect(await connect({ ...good, appId: "venze" }, fetcher)).toMatchObject({ ok: false, error: expect.stringMatching(/solo números/) });
    expect(await connect({ ...good, appSecret: "secret!" }, fetcher)).toMatchObject({ ok: false });
    expect(await connect({ ...good, token: "short" }, fetcher)).toMatchObject({ ok: false });
    expect(asked).toHaveLength(0);
  });
  it("explains an expired token, a wrong secret, a missing permission and a missing Instagram link", async () => {
    const expired = meta({ "/oauth/access_token": { error: { code: 190, message: "Error validating access token" } } }, { "/oauth/access_token": 400 });
    expect(await connect(good, expired.fetcher)).toMatchObject({ ok: false, error: expect.stringMatching(/venció/) });
    const secret = meta({ "/oauth/access_token": { error: { code: 1, message: "Error validating client secret." } } }, { "/oauth/access_token": 400 });
    expect(await connect(good, secret.fetcher)).toMatchObject({ ok: false, error: expect.stringMatching(/clave secreta/) });
    const noIg = meta({ "/oauth/access_token": { access_token: "L" }, "/me/accounts": { data: [pages.data[0]] } });
    expect(await connect(good, noIg.fetcher)).toMatchObject({ ok: false, error: expect.stringMatching(/página de Facebook/) });
    const perm = meta({ "/oauth/access_token": { access_token: "L" }, "/me/accounts": pages, "/17841400000000000": { error: { code: 10, message: "Permission" } } }, { "/17841400000000000": 403 });
    expect(await connect(good, perm.fetcher)).toMatchObject({ ok: false, error: expect.stringMatching(/instagram_manage_insights/) });
  });
  it("never puts Meta's own message or a token in what staff see", () => {
    expect(graphProblem({ code: 999, message: "internal EAAsecret" })).not.toContain("EAA");
  });
});
