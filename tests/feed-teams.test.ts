import { describe, expect, it } from "vitest";
import { feedTeams } from "@/lib/teams";

describe("club videos in the feed", () => {
  it("uses the teams the player follows", () => {
    expect(feedTeams({ fav_club: "alianza-lima", fav_national: "sel-peru", country: "PE" })).toEqual(["alianza-lima", "sel-peru"]);
    expect(feedTeams({ fav_club: null, fav_national: "sel-brasil", country: "PE" })).toEqual(["sel-brasil"]);
  });
  it("a player with no teams gets their country's main clubs, never an empty feed", () => {
    expect(feedTeams({ fav_club: null, fav_national: null, country: "PE" })).toContain("alianza-lima");
    expect(feedTeams({ fav_club: null, fav_national: null, country: "SV" })).toEqual(["fas", "real-madrid", "barcelona"]);
    expect(feedTeams({ fav_club: null, fav_national: null, country: "XX" })).toEqual(["real-madrid", "barcelona"]);
  });
});
