// Block avatars: what a player can choose, and the safe defaults. Shared by the 3D builder and the drawn bust.
import { z } from "zod";

export const SKINS = ["#F6D7C3", "#EAC0A0", "#D49A6A", "#B07A4F", "#8A5634", "#5C3A22"] as const;
export const HAIRS = ["none", "buzz", "short", "curly", "long", "mohawk", "afro"] as const;
export const HAIR_COLORS = ["#121212", "#3B2416", "#6B4226", "#B98B52", "#E3C27A", "#C0392B", "#9E9E9E", "#F2F2F2"] as const;
export const PATTERNS = ["plain", "stripes", "hoops", "half", "sash", "sleeves"] as const;
export const KIT_COLORS = ["#FFFFFF", "#111111", "#C8102E", "#0B1F4B", "#1E5BC6", "#5BC2E7", "#0E8A3A", "#F2C200", "#F47A00", "#6A1B9A", "#8B1E2D", "#B6FF3B"] as const;
export const BOOT_COLORS = ["#111111", "#FFFFFF", "#B6FF3B", "#FF3B6B", "#1E90FF", "#F2C200", "#FF7A00"] as const;
export const EYE_COLORS = ["#2B1B12", "#5A3A22", "#3E6B3A", "#3B6EA8", "#6B6B6B"] as const;
export const FACES = ["smile", "grin", "serious", "focused"] as const;
export const BEARDS = ["none", "stubble", "moustache", "goatee", "full"] as const;
export const COLLARS = ["crew", "v", "polo"] as const;
export const EXTRA_COLORS = ["#FFFFFF", "#111111", "#B6FF3B", "#FF3B6B", "#1E90FF", "#F2C200"] as const;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
export const AvatarCfg = z.object({
  skin: hex, hair: z.enum(HAIRS), hairColor: hex,
  shirt: hex, shirt2: hex, pattern: z.enum(PATTERNS),
  shorts: hex, socks: hex, boots: hex,
  number: z.number().int().min(0).max(99),
  // added later: optional, so avatars saved before keep working
  face: z.enum(FACES).default("smile"), beard: z.enum(BEARDS).default("none"), eyes: hex.default("#2B1B12"),
  collar: z.enum(COLLARS).default("crew"), longSleeves: z.boolean().default(false),
  headband: hex.nullable().default(null), wrist: hex.nullable().default(null), armband: z.boolean().default(false), gloves: z.boolean().default(false),
});
export type AvatarCfg = z.output<typeof AvatarCfg>;

/** A starting avatar: the player's club colours when they follow one, else Venze's lime and black. */
export function defaultAvatar(club?: { color1: string | null; color2: string | null } | null, seed = ""): AvatarCfg {
  let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ok = (c: string | null | undefined) => (c && /^#[0-9A-Fa-f]{6}$/.test(c) ? c : null);
  const c1 = ok(club?.color1) ?? "#111111", c2 = ok(club?.color2) ?? "#B6FF3B";
  return {
    skin: SKINS[h % SKINS.length], hair: HAIRS[1 + (h % (HAIRS.length - 1))], hairColor: HAIR_COLORS[h % 3],
    shirt: c1, shirt2: c2, pattern: "plain", shorts: c2 === "#FFFFFF" ? "#111111" : c1, socks: c1, boots: "#111111", number: 10,
    face: "smile", beard: "none", eyes: EYE_COLORS[h % 2], collar: "crew", longSleeves: false, headband: null, wrist: null, armband: false, gloves: false,
  };
}

/** A saved avatar if it's valid, else null (the app falls back to initials). */
export function readAvatar(raw: unknown): AvatarCfg | null {
  const r = AvatarCfg.safeParse(raw);
  return r.success ? r.data : null;
}

/** Black or white for text on a colour. */
export function inkOn(hexColor: string) {
  const n = parseInt(hexColor.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111111" : "#FFFFFF";
}
