import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WAIVER_VERSION, mapsLink, registrationOpen } from "@/lib/events";

describe("events", () => {
  it("registration is open only before it closes and before the draw", () => {
    const closes = "2026-12-20T18:00:00Z";
    const before = Date.parse("2026-12-20T17:59:00Z"), after = Date.parse("2026-12-20T18:00:01Z");
    expect(registrationOpen({ status: "registration", closes_at: closes }, before)).toBe(true);
    expect(registrationOpen({ status: "registration", closes_at: closes }, after)).toBe(false);
    expect(registrationOpen({ status: "bracket", closes_at: closes }, before)).toBe(false);
  });
  it("links to a map only with coordinates", () => {
    expect(mapsLink({ name: "Court", note: null, lat: 25.76, lng: -80.19 })).toContain("25.76,-80.19");
    expect(mapsLink({ name: "Court", note: null, lat: null, lng: null })).toBeNull();
  });
  it("the waiver version matches the database default", () => {
    const sql = readFileSync("supabase/migrations/0008_events.sql", "utf8");
    expect(sql).toContain(`waiver_version text not null default '${WAIVER_VERSION}'`);
  });
});

import { roundPick, secondsLeft, snakeSeed, upNext } from "@/lib/draft";
describe("draft", () => {
  it("snake order: 1..8 then 8..1", () => {
    expect(Array.from({ length: 16 }, (_, p) => snakeSeed(p, 8))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(snakeSeed(16, 8)).toBe(1);
  });
  it("round and pick", () => {
    expect(roundPick(0, 8)).toEqual({ round: 1, inRound: 1 });
    expect(roundPick(9, 8)).toEqual({ round: 2, inRound: 2 });
  });
  it("up next stops at the last pick", () => {
    expect(upNext(13, 8, 16)).toEqual([{ pick: 15, seed: 2 }, { pick: 16, seed: 1 }]);
  });
  it("the clock uses the server's time, not the phone's", () => {
    const server = "2026-12-20T20:00:00.000Z", deadline = "2026-12-20T20:01:30.000Z";
    const phone = Date.parse(server) - 60_000; // phone runs a minute slow
    expect(secondsLeft(deadline, server, phone, phone)).toBe(90);
    expect(secondsLeft(deadline, server, phone, phone + 30_000)).toBe(60);
    expect(secondsLeft(deadline, server, phone, phone + 200_000)).toBe(0);
  });
});
