import { describe, expect, it, vi } from "vitest";
import { PushRequest, deliver, pushMessage } from "@/lib/push";

const keys = { publicKey: "pub", privateKey: "priv", subject: "https://venze.test" };
const sub = (n: number, lang = "es") => ({ endpoint: `https://push.example/${n}`, p256dh: "p".repeat(40), auth: "a".repeat(16), lang });

describe("push", () => {
  it("shows each device its own language, including older English notes from the database", () => {
    const r = { title: "Ana follows you", body: "", link: "/u/ana", tag: "follow" };
    expect(pushMessage(r, "es").title).toBe("Ana empezó a seguirte");
    expect(pushMessage(r, "en").title).toBe("Ana started following you");
    const reminder = pushMessage({ title: "Tu partido empieza en menos de una hora", body: "Arena Pardo · llega 10 minutos antes para el check-in.", link: "/games/1" }, "en");
    expect(reminder).toMatchObject({ title: "Your game starts in less than an hour", body: "Arena Pardo · arrive 10 minutes early to check in." });
  });
  it("only accepts links inside the app and https push services", () => {
    const bad = PushRequest.parse({ subs: [sub(1)], title: "x", link: "https://evil.example" });
    expect(bad.link).toBe("/notifications");
    expect(PushRequest.safeParse({ subs: [{ ...sub(1), endpoint: "http://push.example/1" }], title: "x", link: "/" }).success).toBe(false);
    expect(PushRequest.safeParse({ subs: [], title: "x", link: "/" }).success).toBe(false);
  });
  it("sends to every device and reports the ones that are gone", async () => {
    const send = vi.fn(async (s: { endpoint: string }) => {
      if (s.endpoint.endsWith("/2")) throw Object.assign(new Error("gone"), { statusCode: 410 });
      if (s.endpoint.endsWith("/3")) throw Object.assign(new Error("busy"), { statusCode: 500 });
      return {} as never;
    });
    const r = PushRequest.parse({ subs: [sub(1, "en"), sub(2), sub(3)], title: "Chat del partido", body: "Ana: Llego en 10", link: "/games/1", tag: "game-1" });
    const out = await deliver(r, keys, send as never);
    expect(out).toEqual({ sent: 1, gone: ["https://push.example/2"] });
    const [, payload, opts] = send.mock.calls[0] as unknown as [unknown, string, { vapidDetails: unknown; topic: string }];
    expect(JSON.parse(payload)).toMatchObject({ title: "Game chat", body: "Ana: Llego en 10", link: "/games/1", tag: "game-1" });
    expect(opts.vapidDetails).toBe(keys);
    expect(opts.topic).toBe("game-1");
  });
});
