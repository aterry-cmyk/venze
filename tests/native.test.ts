import { describe, expect, it } from "vitest";
import { isApp } from "@/lib/native";

describe("the iPhone app's web view", () => {
  it("is recognised by its user agent, and only by it", () => {
    expect(isApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 VenzeApp/1")).toBe(true);
    expect(isApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Version/18.2 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isApp(null)).toBe(false);
  });
});

import { merchUrl } from "@/lib/merch";

describe("the store address the app is given", () => {
  it("is only an https address", () => {
    expect(merchUrl("https://tienda.venze.app")).toBe("https://tienda.venze.app");
    expect(merchUrl("http://tienda.venze.app")).toBeNull();
    expect(merchUrl("javascript:alert(1)")).toBeNull();
    expect(merchUrl("")).toBeNull();
    expect(merchUrl(undefined)).toBeNull();
  });
});
