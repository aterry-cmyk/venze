import { describe, expect, it } from "vitest";
import { embedSrc, needsRedirect, parseEmbed } from "@/lib/embeds";

describe("feed links", () => {
  it("reads TikTok, YouTube and Shorts links", () => {
    expect(parseEmbed("https://www.tiktok.com/@club/video/7234567890123456789")).toMatchObject({ kind: "tiktok", id: "7234567890123456789" });
    expect(parseEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")).toMatchObject({ kind: "youtube", id: "dQw4w9WgXcQ" });
  });
  it("reads Instagram posts and reels", () => {
    expect(parseEmbed("https://www.instagram.com/reel/C8abcdEFgh/?igsh=xyz")).toMatchObject({ kind: "instagram", id: "C8abcdEFgh" });
    expect(parseEmbed("https://instagram.com/p/C8abcdEFgh/")).toMatchObject({ kind: "instagram", id: "C8abcdEFgh" });
    expect(parseEmbed("https://www.instagram.com/alianzalima/reel/C8abcdEFgh/")).toMatchObject({ kind: "instagram", id: "C8abcdEFgh" });
    expect(parseEmbed("https://www.instagram.com/alianzalima/")).toBeNull();
  });
  it("reads Facebook videos and reels", () => {
    expect(parseEmbed("https://www.facebook.com/watch/?v=1234567890123")).toMatchObject({ kind: "facebook", id: "1234567890123" });
    expect(parseEmbed("https://www.facebook.com/ClubAlianzaLima/videos/1234567890123/")).toMatchObject({ kind: "facebook", id: "1234567890123" });
    expect(parseEmbed("https://m.facebook.com/reel/1234567890123")).toMatchObject({ kind: "facebook", id: "1234567890123" });
    expect(parseEmbed("https://www.facebook.com/ClubAlianzaLima")).toBeNull();
  });
  it("knows which Facebook links must be opened first", () => {
    expect(needsRedirect("https://fb.watch/abc123/")).toBe(true);
    expect(needsRedirect("https://www.facebook.com/share/v/abc/")).toBe(true);
    expect(needsRedirect("https://www.facebook.com/watch/?v=1")).toBe(false);
  });
  it("uses each site's own player, and only TikTok/YouTube autoplay", () => {
    expect(embedSrc({ kind: "instagram", id: "C8abcdEFgh" })).toBe("https://www.instagram.com/p/C8abcdEFgh/embed/");
    expect(embedSrc({ kind: "facebook", id: "123456" })).toContain("facebook.com/plugins/video.php");
    expect(embedSrc({ kind: "youtube", id: "dQw4w9WgXcQ" }, { play: true })).toContain("autoplay=1&mute=1");
    expect(embedSrc({ kind: "youtube", id: "dQw4w9WgXcQ" })).not.toContain("autoplay");
  });
});
