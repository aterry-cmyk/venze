import { describe, expect, it } from "vitest";
import { levelForPoints, pointsForLevel, progress, tierFor, MODES, effectiveLevel, unlockLabel, sideSize } from "@/lib/tiers";

// These mirror the database's rules (supabase/migrations/0001_core.sql). If one changes, both must.
describe("levels", () => {
  it("costs 200/300/400/500 points per level by band", () => {
    expect(pointsForLevel(1)).toBe(200);
    expect(pointsForLevel(25)).toBe(5000);
    expect(pointsForLevel(26) - pointsForLevel(25)).toBe(300);
    expect(pointsForLevel(51) - pointsForLevel(50)).toBe(400);
    expect(pointsForLevel(76) - pointsForLevel(75)).toBe(500);
    expect(pointsForLevel(100)).toBe(35000);
  });
  it("finds the level for any points total and caps at 100", () => {
    expect(levelForPoints(0)).toBe(0);
    expect(levelForPoints(199)).toBe(0);
    expect(levelForPoints(200)).toBe(1);
    expect(levelForPoints(12499)).toBe(49);
    expect(levelForPoints(999999)).toBe(100);
  });
  it("is the inverse of pointsForLevel at every boundary", () => {
    for (let l = 0; l <= 100; l++) expect(levelForPoints(pointsForLevel(l))).toBe(l);
  });
});

describe("progress", () => {
  it("shows points into the current level", () => {
    expect(progress(300, false)).toEqual({ level: 1, into: 100, need: 200, pct: 50 });
  });
  it("counts the 750 points to Platinum after LVL 100", () => {
    expect(progress(35375, false)).toMatchObject({ level: 100, into: 375, need: 750, pct: 50 });
  });
  it("is full for Platinum players", () => {
    expect(progress(50000, true).pct).toBe(100);
  });
});

describe("tiers and modes", () => {
  it("maps levels to tiers", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map((l) => tierFor(l, false)))
      .toEqual(["graphite", "graphite", "neon", "neon", "electric", "electric", "fire", "fire"]);
    expect(tierFor(3, true)).toBe("platinum");
  });
  it("unlocks penalties and freestyle at 25, pro events at 50, the League at Platinum", () => {
    const min = Object.fromEntries(MODES.map((m) => [m.id, m.min]));
    expect(min.penalties).toBe(25);
    expect(min.freestyle).toBe(25);
    expect(min.championship_pro).toBe(50);
    expect(min.league).toBe(1000);
    expect(effectiveLevel(10, true)).toBeGreaterThanOrEqual(min.league);
    expect(unlockLabel(1000)).toBe("Platinum");
  });
  it("knows team sizes", () => {
    expect(sideSize("5v5")).toBe(5);
    expect(sideSize("11v11")).toBe(11);
    expect(sideSize("1v1")).toBe(1);
  });
});
