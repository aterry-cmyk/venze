// Venze levels, tiers and modes. The database is the authority; this mirrors it for display.

export type TierId = "graphite" | "neon" | "electric" | "fire" | "platinum";

export const TIERS: Record<TierId, { name: string; range: string; file: string; from: number; perLevel: number }> = {
  graphite: { name: "Graphite", range: "LVL 0–25", file: "graphite", from: 0, perLevel: 200 },
  neon: { name: "Neon", range: "LVL 25–50", file: "neon", from: 25, perLevel: 300 },
  electric: { name: "Electric", range: "LVL 50–75", file: "blue", from: 50, perLevel: 400 },
  fire: { name: "Fire", range: "LVL 75–100", file: "fire", from: 75, perLevel: 500 },
  platinum: { name: "Platinum", range: "The League", file: "chrome", from: 100, perLevel: 0 },
};
export const TIER_ORDER: TierId[] = ["graphite", "neon", "electric", "fire", "platinum"];

export function pointsForLevel(l: number): number {
  if (l <= 0) return 0;
  if (l <= 25) return 200 * l;
  if (l <= 50) return 5000 + 300 * (l - 25);
  if (l <= 75) return 12500 + 400 * (l - 50);
  return 22500 + 500 * (Math.min(l, 100) - 75);
}
export function levelForPoints(p: number): number {
  let l = 0;
  while (l < 100 && pointsForLevel(l + 1) <= p) l++;
  return l;
}
export const PLATINUM_POINTS = 35750;

export function tierFor(level: number, platinum: boolean): TierId {
  if (platinum) return "platinum";
  if (level < 25) return "graphite";
  if (level < 50) return "neon";
  if (level < 75) return "electric";
  return "fire";
}

/** Points into the current level and the points that level needs. */
export function progress(points: number, platinum: boolean) {
  const level = levelForPoints(points);
  if (platinum) return { level, into: 0, need: 0, pct: 100 };
  if (level >= 100) {
    const into = Math.min(points - 35000, 750);
    return { level, into, need: 750, pct: Math.round((into / 750) * 100) };
  }
  const into = points - pointsForLevel(level);
  const need = pointsForLevel(level + 1) - pointsForLevel(level);
  return { level, into, need, pct: Math.round((into / need) * 100) };
}

export type ModeId =
  | "1v1" | "3v3" | "5v5" | "7v7" | "11v11" | "training" | "penalties" | "freestyle"
  | "championship" | "championship_pro" | "state" | "national" | "league";

export const MODES: { id: ModeId; name: string; sub: string; min: number; pickup: boolean }[] = [
  { id: "1v1", name: "1v1", sub: "Ranked", min: 0, pickup: true },
  { id: "3v3", name: "3v3", sub: "Ranked", min: 0, pickup: true },
  { id: "5v5", name: "5v5", sub: "Ranked", min: 0, pickup: true },
  { id: "7v7", name: "7v7", sub: "Ranked", min: 0, pickup: true },
  { id: "11v11", name: "11v11", sub: "Ranked", min: 0, pickup: true },
  { id: "training", name: "Training", sub: "+25 an hour", min: 0, pickup: true },
  { id: "penalties", name: "Penalties", sub: "Shootout", min: 25, pickup: true },
  { id: "freestyle", name: "Freestyle", sub: "1v1 battle", min: 25, pickup: true },
  { id: "championship", name: "Championship", sub: "Crew bracket", min: 0, pickup: false },
  { id: "championship_pro", name: "Champ Pro", sub: "Pro bracket", min: 50, pickup: false },
  { id: "state", name: "State", sub: "Run by Venze", min: 50, pickup: false },
  { id: "national", name: "National", sub: "Run by Venze", min: 50, pickup: false },
  { id: "league", name: "The League", sub: "Platinum only", min: 1000, pickup: false },
];
export const modeName = (m: string) => MODES.find((x) => x.id === m)?.name ?? m;
export const sideSize = (m: string) =>
  ({ "1v1": 1, freestyle: 1, "3v3": 3, "5v5": 5, penalties: 5, "7v7": 7, "11v11": 11, training: 30 } as Record<string, number>)[m] ?? 7;
export const effectiveLevel = (level: number, platinum: boolean) => (platinum ? 1000 : level);
export const unlockLabel = (min: number) => (min >= 1000 ? "Platinum" : `LVL ${min}`);
