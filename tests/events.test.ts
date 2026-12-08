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
