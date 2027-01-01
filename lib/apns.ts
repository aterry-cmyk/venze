// iPhone push: delivers a notification to the Venze app through Apple's push service (APNs), in each phone's
// language, the same message the browsers get (lib/push.ts). Server only.
import http2 from "node:http2";
import { sign } from "node:crypto";
import { appKey } from "./keys";
import { pushMessage, type PushRequest } from "./push";

export type ApnsConfig = { keyId: string; teamId: string; topic: string; pem: string };
type Device = PushRequest["ios"][number];

/** The Apple push key as a PEM, from the key pasted in the console (only its body is kept) or a whole .p8 file. */
export function pemFrom(p8: string) {
  const body = p8.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s/g, "");
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END PRIVATE KEY-----\n`;
}

/** Set up once the Apple push key is in the console (Ajustes → Integraciones) or in Vercel. */
export async function apnsConfig(): Promise<ApnsConfig | null> {
  const [keyId, p8] = await Promise.all([appKey("APNS_KEY_ID"), appKey("APNS_KEY_P8")]);
  if (!keyId || !p8) return null;
  return { keyId, pem: pemFrom(p8), teamId: process.env.APNS_TEAM_ID || "WW6H53PH68", topic: process.env.APNS_TOPIC || "com.venze.app" };
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** The token Apple asks for: ES256, signed with the push key, valid for an hour. */
export function apnsJwt(c: Pick<ApnsConfig, "keyId" | "teamId" | "pem">, now = Date.now()) {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }));
  const claims = b64url(JSON.stringify({ iss: c.teamId, iat: Math.floor(now / 1000) }));
  const sig = sign("sha256", Buffer.from(`${head}.${claims}`), { key: c.pem, dsaEncoding: "ieee-p1363" });
  return `${head}.${claims}.${b64url(sig)}`;
}

export const APNS_HOST = { production: "api.push.apple.com", sandbox: "api.sandbox.push.apple.com" } as const;

/** One HTTP/2 connection to an Apple push server. */
export type ApnsSession = { post: (path: string, headers: Record<string, string>, body: string) => Promise<{ status: number; reason?: string }>; close: () => void };
export type ApnsConnect = (host: string) => ApnsSession;

export const connectApns: ApnsConnect = (host) => {
  const client = http2.connect(`https://${host}`);
  client.on("error", (e) => console.error("apns connection failed:", e.message));
  return {
    post: (path, headers, body) => new Promise((resolve) => {
      let status = 0, data = "";
      const req = client.request({ ":method": "POST", ":path": path, ...headers });
      req.setEncoding("utf8");
      req.setTimeout(8000, () => req.close(http2.constants.NGHTTP2_CANCEL));
      req.on("response", (h) => { status = Number(h[":status"]) || 0; });
      req.on("data", (c: string) => { data += c; });
      req.on("end", () => {
        let reason: string | undefined;
        try { reason = data ? (JSON.parse(data) as { reason?: string }).reason : undefined; } catch { reason = undefined; }
        resolve({ status, reason });
      });
      req.on("error", (e) => resolve({ status: 0, reason: e.message }));
      req.end(body);
    }),
    close: () => client.close(),
  };
};

/** What the phone receives: the alert in its language, the link the app opens when it's tapped. */
export function apnsPayload(r: Pick<PushRequest, "title" | "body" | "link" | "tag">, d: Pick<Device, "lang">) {
  const m = pushMessage(r, d.lang);
  return { aps: { alert: { title: m.title, body: m.body }, sound: "default", ...(m.tag ? { "thread-id": m.tag } : {}) }, link: m.link };
}

/** Sends to every iPhone; returns the tokens Apple says no longer exist. */
export async function deliverIos(r: PushRequest, c: ApnsConfig, connect: ApnsConnect = connectApns, now = Date.now()) {
  const gone: string[] = [];
  let sent = 0;
  if (!r.ios.length) return { sent, gone };
  const jwt = apnsJwt(c, now);
  const sessions = new Map<string, ApnsSession>();
  const session = (env: Device["env"]) => {
    const host = APNS_HOST[env];
    let s = sessions.get(host);
    if (!s) { s = connect(host); sessions.set(host, s); }
    return s;
  };
  const collapse = r.tag ? r.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) : "";
  try {
    await Promise.all(r.ios.map(async (d) => {
      const res = await session(d.env).post(`/3/device/${d.token}`, {
        authorization: `bearer ${jwt}`, "apns-topic": c.topic, "apns-push-type": "alert", "apns-priority": "10",
        "apns-expiration": String(Math.floor(now / 1000) + 60 * 60 * 6), ...(collapse ? { "apns-collapse-id": collapse } : {}),
        "content-type": "application/json",
      }, JSON.stringify(apnsPayload(r, d)));
      if (res.status === 200) sent++;
      else if (res.status === 410 || (res.status === 400 && (res.reason === "BadDeviceToken" || res.reason === "DeviceTokenNotForTopic"))) gone.push(d.token);
      else console.error("apns failed:", res.status, res.reason ?? "");
    }));
  } finally {
    for (const s of sessions.values()) s.close();
  }
  return { sent, gone };
}
