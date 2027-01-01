import { generateKeyPairSync, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { APNS_HOST, apnsJwt, apnsPayload, deliverIos, pemFrom, type ApnsConnect } from "@/lib/apns";
import { PushRequest } from "@/lib/push";

// a throwaway P-256 key, the kind Apple issues as AuthKey_XXXX.p8
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const p8 = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const oneLine = p8.replace(/\n/g, "");               // what pasting the file into the console's one-line box gives
const body = oneLine.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "");
const cfg = { keyId: "ABC123DEFG", teamId: "WW6H53PH68", topic: "com.venze.app", pem: pemFrom(body) };
const tok = (c: string) => c.repeat(64);

describe("iPhone push through Apple", () => {
  it("rebuilds the key whether it's the whole file, one pasted line, or only its body", () => {
    expect(pemFrom(p8)).toBe(pemFrom(oneLine));
    expect(pemFrom(body)).toBe(pemFrom(p8));
  });

  it("signs the token Apple asks for with the push key", () => {
    const jwt = apnsJwt(cfg, 1_800_000_000_000);
    const [h, c, s] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "ES256", kid: "ABC123DEFG" });
    expect(JSON.parse(Buffer.from(c, "base64url").toString())).toEqual({ iss: "WW6H53PH68", iat: 1_800_000_000 });
    expect(verify("sha256", Buffer.from(`${h}.${c}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
  });

  it("accepts a push for iPhones only, and still refuses one with no devices", () => {
    expect(PushRequest.safeParse({ ios: [{ token: tok("a"), env: "production", lang: "en" }], title: "x", link: "/" }).success).toBe(true);
    expect(PushRequest.safeParse({ title: "x", link: "/" }).success).toBe(false);
    expect(PushRequest.safeParse({ ios: [{ token: "nope", env: "production", lang: "en" }], title: "x", link: "/" }).success).toBe(false);
  });

  it("sends each phone the message in its language, to its Apple server, and reports dead phones", async () => {
    const r = PushRequest.parse({
      ios: [{ token: tok("a"), env: "production", lang: "en" }, { token: tok("b"), env: "sandbox", lang: "pt" },
            { token: tok("c"), env: "production", lang: "es" }, { token: tok("d"), env: "production", lang: "es" }],
      title: "Chat del partido", body: "Ana: Llego en 10", link: "/games/1", tag: "game-1",
    });
    const calls: { host: string; path: string; headers: Record<string, string>; body: string }[] = [];
    const closed: string[] = [];
    const connect: ApnsConnect = (host) => ({
      post: async (path, headers, b) => {
        calls.push({ host, path, headers, body: b });
        if (path.endsWith(tok("c"))) return { status: 410, reason: "Unregistered" };
        if (path.endsWith(tok("d"))) return { status: 500, reason: "InternalServerError" };
        return { status: 200 };
      },
      close: () => closed.push(host),
    });
    const res = await deliverIos(r, cfg, connect, 1_800_000_000_000);
    expect(res).toEqual({ sent: 2, gone: [tok("c")] });   // a server error isn't a dead phone
    const a = calls.find((x) => x.path.endsWith(tok("a")))!, b = calls.find((x) => x.path.endsWith(tok("b")))!;
    expect(a.host).toBe(APNS_HOST.production);
    expect(b.host).toBe(APNS_HOST.sandbox);
    expect(a.headers).toMatchObject({ "apns-topic": "com.venze.app", "apns-push-type": "alert", "apns-collapse-id": "game-1" });
    expect(a.headers.authorization.startsWith("bearer ")).toBe(true);
    expect(JSON.parse(a.body)).toEqual(apnsPayload(r, { lang: "en" }));
    expect(JSON.parse(a.body).aps.alert.title).not.toBe("Chat del partido");   // translated for the English phone
    expect(JSON.parse(a.body).link).toBe("/games/1");
    expect(closed.sort()).toEqual([APNS_HOST.production, APNS_HOST.sandbox]);
  });
});
