import { describe, expect, it } from "vitest";
import { appLinkTarget, appReturnUrl, isApp } from "@/lib/native";

describe("the iPhone app", () => {
  it("is recognised by its user agent, and only by it", () => {
    expect(isApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 VenzeApp/1")).toBe(true);
    expect(isApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Version/18.2 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isApp(null)).toBe(false);
  });
  it("gets a finished sign-in back from the phone's browser, with only what it needs", () => {
    const back = appReturnUrl(new URLSearchParams("code=abc-123&next=%2Fgames%2Fnew&app=1&state=x"));
    expect(back).toBe("venze://auth/callback?code=abc-123&next=%2Fgames%2Fnew");
    expect(appLinkTarget(back)).toBe("/auth/callback?code=abc-123&next=%2Fgames%2Fnew");
  });
  it("passes a cancelled sign-in through so the login page can say so", () => {
    expect(appLinkTarget(appReturnUrl(new URLSearchParams("error=access_denied&app=1")))).toBe("/auth/callback?error=access_denied");
  });
  it("opens shared venze:// links inside the app and ignores anything else", () => {
    expect(appLinkTarget("venze://games/123")).toBe("/games/123");
    expect(appLinkTarget("https://evil.example/auth/callback?code=1")).toBeNull();
    expect(appLinkTarget("venze://x/..%2F..")).toBeNull();
    expect(appLinkTarget("not a url")).toBeNull();
  });
});
