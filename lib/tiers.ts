// Venze levels, tiers and modes. The database is the authority; this mirrors it for display.

export type TierId = "rookie" | "street" | "pro" | "elite" | "legend" | "major";

export const TIERS: Record<TierId, { name: string; range: string; file: string; from: number; perLevel: number }> = {
  rookie: { name: "Rookie", range: "Nivel 1–10", file: "graphite", from: 0, perLevel: 150 },
  street: { name: "Street", range: "Nivel 11–20", file: "neon", from: 11, perLevel: 250 },
  pro: { name: "Pro", range: "Nivel 21–30", file: "blue", from: 21, perLevel: 350 },
  elite: { name: "Elite", range: "Nivel 31–40", file: "fire", from: 31, perLevel: 350 },
  legend: { name: "Legend", range: "Nivel 41–50", file: "gold", from: 41, perLevel: 500 },
  major: { name: "Major", range: "Major League Venze", file: "chrome", from: 50, perLevel: 0 },
};
export const TIER_ORDER: TierId[] = ["rookie", "street", "pro", "elite", "legend", "major"];
export const MAX_LEVEL = 50;

export function pointsForLevel(l: number): number {
  if (l <= 0) return 0;
  if (l <= 10) return 150 * l;
  if (l <= 20) return 1500 + 250 * (l - 10);
  if (l <= 30) return 4000 + 350 * (l - 20);
  if (l <= 40) return 7500 + 350 * (l - 30);
  return 11000 + 500 * (Math.min(l, MAX_LEVEL) - 40);
}
export function levelForPoints(p: number): number {
  let l = 0;
  while (l < MAX_LEVEL && pointsForLevel(l + 1) <= p) l++;
  return l;
}
/** Legend 50 (16,000) and 2,000 XP more opens the Major invitation. */
export const PLATINUM_POINTS = 18000;

export function tierFor(level: number, platinum: boolean): TierId {
  if (platinum) return "major";
  if (level <= 10) return "rookie";
  if (level <= 20) return "street";
  if (level <= 30) return "pro";
  if (level <= 40) return "elite";
  return "legend";
}

/** Points into the current level and the points that level needs. */
export function progress(points: number, platinum: boolean) {
  const level = levelForPoints(points);
  if (platinum) return { level, into: 0, need: 0, pct: 100 };
  if (level >= MAX_LEVEL) {
    const top = pointsForLevel(MAX_LEVEL), need = PLATINUM_POINTS - top;
    const into = Math.min(points - top, need);
    return { level, into, need, pct: Math.round((into / need) * 100) };
  }
  const into = points - pointsForLevel(level);
  const need = pointsForLevel(level + 1) - pointsForLevel(level);
  return { level, into, need, pct: Math.round((into / need) * 100) };
}

export type ModeId =
  | "1v1" | "3v3" | "5v5" | "7v7" | "11v11" | "training" | "penalties" | "freestyle"
  | "championship" | "championship_pro" | "state" | "national" | "league";

export const MODES: { id: ModeId; name: string; sub: string; min: number; pickup: boolean }[] = [
  { id: "1v1", name: "1 vs 1", sub: "Duelo", min: 0, pickup: true },
  { id: "3v3", name: "3 vs 3", sub: "Fútbol 3", min: 0, pickup: true },
  { id: "5v5", name: "5 vs 5", sub: "Fútbol 5", min: 0, pickup: true },
  { id: "7v7", name: "7 vs 7", sub: "Fútbol 7", min: 0, pickup: true },
  { id: "11v11", name: "11 vs 11", sub: "Cancha grande", min: 0, pickup: true },
  { id: "training", name: "Entrenamiento", sub: "+25 por hora", min: 0, pickup: true },
  { id: "penalties", name: "Penales", sub: "Tanda", min: 11, pickup: true },
  { id: "freestyle", name: "Freestyle", sub: "Duelo 1v1", min: 11, pickup: true },
  { id: "championship", name: "Torneo", sub: "Llaves de equipos", min: 0, pickup: false },
  { id: "championship_pro", name: "Torneo Pro", sub: "Llaves pro", min: 21, pickup: false },
  { id: "state", name: "Regional", sub: "Organiza Venze", min: 21, pickup: false },
  { id: "national", name: "Nacional", sub: "Organiza Venze", min: 31, pickup: false },
  { id: "league", name: "Major League Venze", sub: "Solo Major · 2028", min: 1000, pickup: false },
];
export const modeName = (m: string) => MODES.find((x) => x.id === m)?.name ?? m;
export const sideSize = (m: string) =>
  ({ "1v1": 1, freestyle: 1, "3v3": 3, "5v5": 5, penalties: 5, "7v7": 7, "11v11": 11, training: 30 } as Record<string, number>)[m] ?? 7;
export const effectiveLevel = (level: number, platinum: boolean) => (platinum ? 1000 : level);
export const unlockLabel = (min: number) => (min >= 1000 ? "Major" : `Nivel ${min}`);
