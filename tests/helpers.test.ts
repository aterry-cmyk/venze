import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { passwordProblem } from "@/lib/password";
import { friendly } from "@/lib/errors";
import { compact, initials, km } from "@/lib/format";
import { scoreReportsOpen } from "@/lib/games";

describe("safeNext (where email links may send you)", () => {
  it("allows paths on this site", () => expect(safeNext("/onboarding")).toBe("/onboarding"));
  it("refuses other sites", () => {
    expect(safeNext("https://evil.example")).toBe("/play");
    expect(safeNext("//evil.example")).toBe("/play");
    expect(safeNext("/\\evil.example")).toBe("/play");
    expect(safeNext(null)).toBe("/play");
  });
});

describe("passwords", () => {
  it("needs 8+ characters with letters and a number", () => {
    expect(passwordProblem("short1")).toMatch(/8/);
    expect(passwordProblem("onlyletters")).toMatch(/number/);
    expect(passwordProblem("12345678")).toMatch(/letters/);
    expect(passwordProblem("goodpass1")).toBeNull();
  });
});

describe("error messages players see", () => {
  it("shows the database's own rule messages", () => {
    expect(friendly({ code: "P0001", message: "That side is full." })).toBe("That side is full.");
  });
  it("never shows raw database errors", () => {
    expect(friendly({ code: "42P01", message: 'relation "x" does not exist' })).not.toContain("relation");
    expect(friendly({ code: "42501", message: "permission denied for table games" })).toBe("You can't do that.");
    expect(friendly(null)).toBeTruthy();
  });
});

describe("formatting", () => {
  it("formats distances, initials and counts", () => {
    expect(km(240)).toBe("240 m");
    expect(km(2400)).toBe("2.4 km");
    expect(initials("Kairo Mendes")).toBe("KM");
    expect(initials("")).toBe("?");
    expect(compact(12400)).toBe("12K");
    expect(compact(950)).toBe("950");
  });
});

describe("score reporting window", () => {
  it("opens 10 minutes after kick-off, like the database", () => {
    const kick = new Date("2026-12-08T20:00:00Z");
    expect(scoreReportsOpen(kick.toISOString(), kick.getTime() + 9 * 60000)).toBe(false);
    expect(scoreReportsOpen(kick.toISOString(), kick.getTime() + 10 * 60000)).toBe(true);
  });
});

import { normalizePhone } from "@/lib/phone";
describe("phone numbers", () => {
  it("accepts international formats", () => {
    expect(normalizePhone("+1 (305) 555-0123")).toBe("+13055550123");
    expect(normalizePhone("0044 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("+52 55 1234 5678")).toBe("+525512345678");
  });
  it("needs a country code and a real length", () => {
    expect(normalizePhone("305 555 0123")).toBeNull();
    expect(normalizePhone("+1 555")).toBeNull();
    expect(normalizePhone("+0 305 555 0123")).toBeNull();
  });
});
