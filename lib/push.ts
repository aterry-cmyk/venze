// Web push: what a device is sent, in its own language. Server only.
import webpush from "web-push";
import { z } from "zod";
import { translator, type Lang } from "./i18n";
import { noteToSpanish } from "./db-messages";

export const PushRequest = z.object({
  subs: z.array(z.object({
    endpoint: z.string().url().startsWith("https://").max(1000),
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(8).max(100),
    lang: z.enum(["es", "en", "pt"]).catch("es"),
  })).max(500).default([]),
  /** iPhones with the app (0033): Apple device tokens, delivered through APNs by lib/apns.ts */
  ios: z.array(z.object({
    token: z.string().regex(/^[0-9a-f]{64,200}$/),
    env: z.enum(["sandbox", "production"]).catch("production"),
    lang: z.enum(["es", "en", "pt"]).catch("es"),
  })).max(500).default([]),
  title: z.string().max(120),
  body: z.string().max(200).optional().default(""),
  link: z.string().regex(/^\/[A-Za-z0-9/_?=&.-]*$/).catch("/notifications"),
  tag: z.string().max(80).nullable().optional(),
}).refine((r) => r.subs.length + r.ios.length > 0, "no devices");
export type PushRequest = z.infer<typeof PushRequest>;

/** The notification a device shows: the database writes Spanish (and a few older English notes); each device gets its language. */
export function pushMessage(r: Pick<PushRequest, "title" | "body" | "link" | "tag">, lang: Lang) {
  const t = translator(lang);
  const text = (s: string) => (s ? t(noteToSpanish(s) ?? s) : "");
  return { title: text(r.title) || "Venze", body: text(r.body ?? ""), link: r.link, tag: r.tag ?? undefined };
}

export function vapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT || "https://venze-app.vercel.app" };
}

type Send = typeof webpush.sendNotification;

/** Sends to every device; returns the ones the push service says no longer exist. */
export async function deliver(r: PushRequest, keys: NonNullable<ReturnType<typeof vapid>>, send: Send = webpush.sendNotification) {
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(r.subs.map(async (s) => {
    try {
      await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(pushMessage(r, s.lang)), {
        vapidDetails: keys, TTL: 60 * 60 * 6, urgency: "high", topic: r.tag ? r.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) : undefined,
      });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint);
      else console.error("push failed:", code ?? (e as Error).message);
    }
  }));
  return { sent, gone };
}
