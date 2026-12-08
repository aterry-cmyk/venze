/** The live draft board returned by `draft_board`, and the pure helpers the draft room uses. */
export type DraftPlayer = { name: string; handle: string; position: string | null; level: number };
export type DraftTeam = { id: string; name: string; tag: string; seed: number | null; captain: { name: string; handle: string } | null };
export type DraftPick = { pick: number; round: number; team: string; auto: boolean; at: string; player: DraftPlayer };
export type PoolPlayer = DraftPlayer & { id: string; pitch: string | null; games: number; wins: number };
export type DraftBoard = {
  id: string; name: string; slug: string; prize: string | null; format: string; status: string;
  state: "pool" | "live" | "done"; draft_at: string | null; kickoff_at: string; rounds: number; size: number;
  pick_seconds: number; pick_no: number; deadline: string | null; now: string;
  on_clock: string | null; my_team: string | null; in_pool: boolean;
  teams: DraftTeam[]; picks: DraftPick[]; pool: PoolPlayer[];
};

export const POSITIONS: Record<string, string> = { GK: "Keeper", DF: "Defender", MF: "Midfield", FW: "Forward" };

/** Round and pick within the round, both 1-based, for a 0-based overall pick number. */
export function roundPick(pickNo: number, size: number) {
  return { round: Math.floor(pickNo / size) + 1, inRound: (pickNo % size) + 1 };
}

/** Seed (1..size) of the team picking at a 0-based overall pick number: snake order. */
export function snakeSeed(pickNo: number, size: number) {
  const r = Math.floor(pickNo / size), i = pickNo % size;
  return r % 2 === 0 ? i + 1 : size - i;
}

/** The next picks after the current one, as team seeds (for the "up next" strip). */
export function upNext(pickNo: number, size: number, total: number, n = 4) {
  return Array.from({ length: n }, (_, k) => pickNo + 1 + k).filter((p) => p < total).map((p) => ({ pick: p + 1, seed: snakeSeed(p, size) }));
}

/** Seconds left on the clock, corrected for the gap between the server's clock and this device's. */
export function secondsLeft(deadline: string | null, serverNow: string, fetchedAt: number, now: number) {
  if (!deadline) return 0;
  const offset = new Date(serverNow).getTime() - fetchedAt;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - (now + offset)) / 1000));
}
