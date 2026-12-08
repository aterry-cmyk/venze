/** Official Venze events: the public shape returned by `public_event`, labels and the waiver players accept. */
export type EventCrew = { name: string; tag: string; group: "A" | "B" | null; players: number };
export type EventSide = { name: string; tag: string } | null;
export type EventGame = {
  id: string; stage: "group" | "round" | "semi" | "final" | null; group: "A" | "B" | null; round: number; slot: number;
  starts_at: string; status: string; home_score: number | null; away_score: number | null; tiebreak: string | null; home: EventSide; away: EventSide;
};
export type Standing = { group_name: "A" | "B"; crew_id: string; name: string; tag: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; gd: number; pts: number };
export type PublicEvent = {
  id: string; name: string; slug: string; prize: string | null; description: string | null; format: string; structure: "groups" | "knockout";
  size: number; status: "registration" | "bracket" | "finished"; kickoff_at: string; closes_at: string; min_age: number;
  venue: { name: string | null; note: string | null; lat: number | null; lng: number | null };
  winner: { name: string; tag: string } | null; crews: EventCrew[]; games: EventGame[]; standings: Standing[];
  entry: "crews" | "draft"; draft_at: string | null; draft_state: "pool" | "live" | "done"; pool: number;
};

export const STAGE_NAME: Record<string, string> = { group: "Group stage", round: "Knockouts", semi: "Semi-finals", final: "Final" };
export const STATUS_NAME: Record<PublicEvent["status"], string> = { registration: "Registration open", bracket: "Live", finished: "Finished" };

export function registrationOpen(e: Pick<PublicEvent, "status" | "closes_at">, now = Date.now()) {
  return e.status === "registration" && now < new Date(e.closes_at).getTime();
}

export function mapsLink(v: PublicEvent["venue"]) {
  return v.lat != null && v.lng != null ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}` : null;
}

/** Version is stored with every acceptance; change it whenever the text changes. Must match tournaments.waiver_version's default. */
export const WAIVER_VERSION = "2026-12-v1";
// Draft wording. Have a lawyer in the event's state/country review it before the first event.
export const WAIVER: string[] = [
  "Street football is a contact sport. I understand I can be injured, including seriously, and I take part voluntarily and at my own risk.",
  "I confirm I am the minimum age for this event and fit to play. I will tell the organisers about any condition that puts me or others at risk.",
  "I release Venze and the event organisers from claims for injury, loss or damage arising from taking part, except where caused by their gross negligence or wilful misconduct, to the extent the law allows.",
  "I agree to follow the rules, the referees and the venue's instructions. Organisers can remove a player or crew for violent, abusive or unsafe behaviour, and the crew may lose its place and any prize.",
  "I agree that photos and video of the event may be taken and used by Venze to show the event.",
  "Prizes go to the winning crew's captain on behalf of the crew, only after the final result is confirmed. Prizes may be reportable income where you live.",
];

/** Events still worth showing: upcoming, or kicked off in the last 12 hours. */
export function liveCutoff() {
  return new Date(Date.now() - 12 * 3600e3).toISOString();
}
