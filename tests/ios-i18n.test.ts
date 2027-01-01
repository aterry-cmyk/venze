import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OUT, exported } from "../ios/scripts/i18n-export";

describe("iPhone app translations", () => {
  it("are the website's current dictionaries (run npm run ios:i18n after changing a translation)", () => {
    expect(readFileSync(OUT, "utf8")).toBe(exported());
  });
  it("cover every text the app shows", () => {
    const out = execFileSync("python3", ["ios/scripts/i18n_missing.py"], { encoding: "utf8" });
    expect(JSON.parse(out)).toEqual([]);
  });
});
