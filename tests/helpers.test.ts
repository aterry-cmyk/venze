import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { passwordProblem } from "@/lib/password";
import { friendly } from "@/lib/errors";
import { compact, initials, km } from "@/lib/format";
import { scoreReportsOpen } from "@/lib/games";

describe("safeNext (where email links may send you)", () => {
  it("allows paths on this site", () => expect(safeNext("/onboarding")).toBe("/onboarding"));
  it("refuses other sites", () => {
    expect(safeNext("https://evil.example")).toBe("/feed");
    expect(safeNext("//evil.example")).toBe("/feed");
    expect(safeNext("/\\evil.example")).toBe("/feed");
    expect(safeNext(null)).toBe("/feed");
  });
});

describe("passwords", () => {
  it("needs 8+ characters with letters and a number", () => {
    expect(passwordProblem("short1")).toMatch(/8/);
    expect(passwordProblem("onlyletters")).toMatch(/número/);
    expect(passwordProblem("12345678")).toMatch(/letras/);
    expect(passwordProblem("goodpass1")).toBeNull();
  });
});

describe("error messages players see", () => {
  it("shows the database's own rule messages", () => {
    expect(friendly({ code: "P0001", message: "That side is full." })).toBe("Ese lado está lleno.");
    expect(friendly({ code: "P0001", message: "You're 412 m from the court. Check in when you get there." })).toBe("Estás a 412 m de la cancha. Haz check-in cuando llegues.");
    expect(friendly({ code: "P0001", message: "Ya estás dentro." })).toBe("Ya estás dentro.");
  });
  it("never shows raw database errors", () => {
    expect(friendly({ code: "42P01", message: 'relation "x" does not exist' })).not.toContain("relation");
    expect(friendly({ code: "42501", message: "permission denied for table games" })).toBe("No puedes hacer eso.");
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

import {DISTRICTS, nearestDistrict, perPlayer } from "@/lib/districts";
import { money } from "@/lib/region";
describe("Lima districts and money", () => {
  it("has Lima's 43 districts and Callao's 7, no repeats", () => {
    expect(DISTRICTS.filter((d) => !d.callao)).toHaveLength(43);
    expect(DISTRICTS.filter((d) => d.callao)).toHaveLength(7);
    expect(new Set(DISTRICTS.map((d) => d.name)).size).toBe(50);
  });
  it("guesses the district from a point", () => {
    expect(nearestDistrict(-12.1215, -77.0297).name).toBe("Miraflores");
    expect(nearestDistrict(-12.2, -76.94).name).toBe("Villa El Salvador");
  });
  it("splits the court and rounds up to 50 céntimos", () => {
    expect(perPlayer(150, 10)).toBe(15);
    expect(perPlayer(130, 14)).toBe(9.5);
    expect(perPlayer(null, 10)).toBeNull();
    expect(money(120)).toBe("S/ 120");
    expect(money(9.5)).toBe("S/ 9.50");
  });
});

import { reliability, streak } from "@/lib/progress";
describe("progress", () => {
  it("reliability is games kept out of games joined", () => {
    expect(reliability(0, 0)).toBeNull();
    expect(reliability(9, 1)).toBe(90);
  });
  it("streak counts the newest run", () => {
    expect(streak(["W", "W", "L", "W"])).toEqual({ kind: "W", n: 2 });
    expect(streak(["D"])).toEqual({ kind: "D", n: 1 });
    expect(streak([])).toBeNull();
  });
});

import { embedSrc, parseEmbed } from "@/lib/embeds";
describe("TikTok and YouTube links", () => {
  it("reads TikTok video links", () => {
    expect(parseEmbed("https://www.tiktok.com/@futbolperu/video/7234567890123456789?is_from_webapp=1")).toEqual({ kind: "tiktok", id: "7234567890123456789", author: "@futbolperu" });
  });
  it("reads YouTube watch, short and youtu.be links", () => {
    expect(parseEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")?.id).toBe("dQw4w9WgXcQ");
    expect(parseEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")?.id).toBe("dQw4w9WgXcQ");
    expect(parseEmbed("https://youtu.be/dQw4w9WgXcQ")?.kind).toBe("youtube");
  });
  it("refuses anything else", () => {
    expect(parseEmbed("https://evil.example/@x/video/123456789012")).toBeNull();
    expect(parseEmbed("https://www.tiktok.com/@x")).toBeNull();
    expect(parseEmbed("not a link")).toBeNull();
  });
  it("uses the official players", () => {
    expect(embedSrc({ kind: "youtube", id: "dQw4w9WgXcQ" })).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedSrc({ kind: "tiktok", id: "7234567890123456789" })).toContain("tiktok.com/player/v1/7234567890123456789");
  });
});

import { classify } from "@/lib/places";
describe("court finder", () => {
  it("park losas are free", () => {
    expect(classify({ name: "Losa deportiva Parque Kennedy", types: ["park"], phone: null }).kind).toBe("free");
  });
  it("canchas sintéticas and complexes are paid", () => {
    expect(classify({ name: "Cancha Sintética La Bombonera", types: ["establishment"], phone: "999 888 777" }).kind).toBe("paid");
    expect(classify({ name: "Complejo Deportivo Los Pinos", types: [], phone: null }).kind).toBe("paid");
  });
});

import { interleave, parseChannel } from "@/lib/youtube";
describe("team videos", () => {
  it("reads channel ids, handles and links", () => {
    expect(parseChannel("UCabcdefghijklmnopqrstuv")).toEqual({ id: "UCabcdefghijklmnopqrstuv" });
    expect(parseChannel("@AlianzaLima")).toEqual({ handle: "@AlianzaLima" });
    expect(parseChannel("https://www.youtube.com/@AlianzaLima/videos")).toEqual({ handle: "@AlianzaLima" });
    expect(parseChannel("https://youtube.com/channel/UCabcdefghijklmnopqrstuv")).toEqual({ id: "UCabcdefghijklmnopqrstuv" });
    expect(parseChannel("https://evil.example/@x")).toBeNull();
  });
  it("mixes one team video after every three local posts", () => {
    expect(interleave([1, 2, 3, 4, 5, 6, 7], ["a", "b", "c"])).toEqual([1, 2, 3, "a", 4, 5, 6, "b", 7]);
    expect(interleave([1, 2], ["a", "b"])).toEqual([1, 2, "a", "b"]);
    expect(interleave([1, 2, 3], [])).toEqual([1, 2, 3]);
  });
});
