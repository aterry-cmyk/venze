import { describe, expect, it } from "vitest";
import { levelForPoints, pointsForLevel, progress, tierFor, MODES, effectiveLevel, unlockLabel, sideSize, PLATINUM_POINTS } from "@/lib/tiers";

// These mirror the database's rules (supabase/migrations/0017_rulebook.sql). If one changes, both must.
describe("levels", () => {
  it("costs 150/250/350/350/500 points per level by tier", () => {
    expect(pointsForLevel(1)).toBe(150);
    expect(pointsForLevel(10)).toBe(1500);
    expect(pointsForLevel(11) - pointsForLevel(10)).toBe(250);
    expect(pointsForLevel(21) - pointsForLevel(20)).toBe(350);
    expect(pointsForLevel(31) - pointsForLevel(30)).toBe(350);
    expect(pointsForLevel(41) - pointsForLevel(40)).toBe(500);
    expect(pointsForLevel(50)).toBe(16000);
  });
  it("finds the level for any points total and caps at 50", () => {
    expect(levelForPoints(0)).toBe(0);
    expect(levelForPoints(149)).toBe(0);
    expect(levelForPoints(150)).toBe(1);
    expect(levelForPoints(3999)).toBe(19);
    expect(levelForPoints(999999)).toBe(50);
  });
  it("is the inverse of pointsForLevel at every boundary", () => {
    for (let l = 0; l <= 50; l++) expect(levelForPoints(pointsForLevel(l))).toBe(l);
  });
});

describe("progress", () => {
  it("shows points into the current level", () => {
    expect(progress(225, false)).toEqual({ level: 1, into: 75, need: 150, pct: 50 });
  });
  it("counts the 2,000 points to Major after level 50", () => {
    expect(PLATINUM_POINTS).toBe(18000);
    expect(progress(17000, false)).toMatchObject({ level: 50, into: 1000, need: 2000, pct: 50 });
  });
  it("is full for Major players", () => {
    expect(progress(50000, true).pct).toBe(100);
  });
});

describe("tiers and modes", () => {
  it("maps levels to tiers", () => {
    expect([0, 10, 11, 20, 21, 30, 31, 40, 41, 50].map((l) => tierFor(l, false)))
      .toEqual(["rookie", "rookie", "street", "street", "pro", "pro", "elite", "elite", "legend", "legend"]);
    expect(tierFor(3, true)).toBe("major");
  });
  it("unlocks penalties and freestyle at Street, pro events at Pro, national at Elite, the league at Major", () => {
    const min = Object.fromEntries(MODES.map((m) => [m.id, m.min]));
    expect(min.penalties).toBe(11);
    expect(min.freestyle).toBe(11);
    expect(min.championship_pro).toBe(21);
    expect(min.national).toBe(31);
    expect(min.league).toBe(1000);
    expect(effectiveLevel(10, true)).toBeGreaterThanOrEqual(min.league);
    expect(unlockLabel(1000)).toBe("Major");
  });
  it("knows team sizes", () => {
    expect(sideSize("5v5")).toBe(5);
    expect(sideSize("11v11")).toBe(11);
    expect(sideSize("1v1")).toBe(1);
  });
});
