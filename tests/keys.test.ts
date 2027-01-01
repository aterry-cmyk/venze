import { describe, expect, it, vi } from "vitest";
import { BOX_KEYS, checkKey, isBoxKey } from "@/lib/keys";

const reply = (status: number) => vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}", { status }));

describe("API keys pasted in the console", () => {
  it("only the four API keys and the Instagram connection can be saved (the same list as the database)", () => {
    expect(BOX_KEYS).toEqual(["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "YOUTUBE_API_KEY", "GOOGLE_MAPS_API_KEY", "META_ACCESS_TOKEN", "META_IG_USER_ID", "META_IG_USERNAME", "APNS_KEY_ID", "APNS_KEY_P8"]);
    expect(isBoxKey("OPENAI_API_KEY")).toBe(true);
    expect(isBoxKey("INGEST_KEY")).toBe(false);
    expect(isBoxKey("PUSH_KEY")).toBe(false);
  });
  it("asks each provider with a free call, sending the key where that provider wants it", async () => {
    const a = reply(200); expect(await checkKey("ANTHROPIC_API_KEY", "sk-ant-x", a as never)).toBe("ok");
    expect(a.mock.calls[0][0]).toContain("api.anthropic.com/v1/models");
    expect(a.mock.calls[0][1]?.headers).toMatchObject({ "x-api-key": "sk-ant-x" });
    const o = reply(200); expect(await checkKey("OPENAI_API_KEY", "sk-x", o as never)).toBe("ok");
    expect(o.mock.calls[0][1]?.headers).toMatchObject({ authorization: "Bearer sk-x" });
    const y = reply(200); expect(await checkKey("YOUTUBE_API_KEY", "AIza x", y as never)).toBe("ok");
    expect(y.mock.calls[0][0]).toContain("key=AIza%20x");
  });
  it("a refused key is bad; anything else is unknown and the key is kept", async () => {
    expect(await checkKey("OPENAI_API_KEY", "sk-x", reply(401) as never)).toBe("bad");
    expect(await checkKey("YOUTUBE_API_KEY", "AIza", reply(400) as never)).toBe("bad");
    expect(await checkKey("ANTHROPIC_API_KEY", "sk", reply(529) as never)).toBe("unknown");
    expect(await checkKey("OPENAI_API_KEY", "sk", vi.fn(async () => { throw new Error("offline"); }) as never)).toBe("unknown");
    const maps = reply(200);
    expect(await checkKey("GOOGLE_MAPS_API_KEY", "AIza", maps as never)).toBe("unknown");
    expect(maps).not.toHaveBeenCalled();   // every Places call is billed
  });
});
