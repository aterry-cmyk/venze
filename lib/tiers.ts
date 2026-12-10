// Venze levels, tiers and modes. The database is the authority; this mirrors it for display.

export type TierId = "graphite" | "neon" | "electric" | "fire" | "platinum";

export const TIERS: Record<TierId, { name: string; range: string; file: string; from: number; perLevel: number }> = {
  graphite: { name: "Graphite", range: "Nivel 0–24", file: "graphite", from: 0, perLevel: 200 },
  neon: { name: "Neon", range: "Nivel 25–49", file: "neon", from: 25, perLevel: 300 },
  electric: { name: "Electric", range: "Nivel 50–74", file: "blue", from: 50, perLevel: 400 },
  fire: { name: "Fire", range: "Nivel 75–100", file: "fire", from: 75, perLevel: 500 },
  platinum: { name: "Platinum", range: "La Liga", file: "chrome", from: 100, perLevel: 0 },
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
  { id: "1v1", name: "1 vs 1", sub: "Duelo", min: 0, pickup: true },
  { id: "3v3", name: "3 vs 3", sub: "Fútbol 3", min: 0, pickup: true },
  { id: "5v5", name: "5 vs 5", sub: "Fútbol 5", min: 0, pickup: true },
  { id: "7v7", name: "7 vs 7", sub: "Fútbol 7", min: 0, pickup: true },
  { id: "11v11", name: "11 vs 11", sub: "Cancha grande", min: 0, pickup: true },
  { id: "training", name: "Entrenamiento", sub: "+25 por hora", min: 0, pickup: true },
  { id: "penalties", name: "Penales", sub: "Tanda", min: 25, pickup: true },
  { id: "freestyle", name: "Freestyle", sub: "Duelo 1v1", min: 25, pickup: true },
  { id: "championship", name: "Torneo", sub: "Llaves de equipos", min: 0, pickup: false },
  { id: "championship_pro", name: "Torneo Pro", sub: "Llaves pro", min: 50, pickup: false },
  { id: "state", name: "Regional", sub: "Organiza Venze", min: 50, pickup: false },
  { id: "national", name: "Nacional", sub: "Organiza Venze", min: 50, pickup: false },
  { id: "league", name: "La Liga", sub: "Solo Platinum", min: 1000, pickup: false },
];
export const modeName = (m: string) => MODES.find((x) => x.id === m)?.name ?? m;
export const sideSize = (m: string) =>
  ({ "1v1": 1, freestyle: 1, "3v3": 3, "5v5": 5, penalties: 5, "7v7": 7, "11v11": 11, training: 30 } as Record<string, number>)[m] ?? 7;
export const effectiveLevel = (level: number, platinum: boolean) => (platinum ? 1000 : level);
export const unlockLabel = (min: number) => (min >= 1000 ? "Platinum" : `Nivel ${min}`);
