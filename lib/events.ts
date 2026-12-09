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

export const STAGE_NAME: Record<string, string> = { group: "Fase de grupos", round: "Eliminación", semi: "Semifinales", final: "Final" };
export const STATUS_NAME: Record<PublicEvent["status"], string> = { registration: "Inscripciones abiertas", bracket: "En vivo", finished: "Terminado" };

export function registrationOpen(e: Pick<PublicEvent, "status" | "closes_at">, now = Date.now()) {
  return e.status === "registration" && now < new Date(e.closes_at).getTime();
}

export function mapsLink(v: PublicEvent["venue"]) {
  return v.lat != null && v.lng != null ? `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}` : null;
}

/** Version is stored with every acceptance; change it whenever the text changes. Must match tournaments.waiver_version's default. */
export const WAIVER_VERSION = "2026-12-v1";
// Borrador. Que un abogado en Perú lo revise antes del primer evento.
export const WAIVER: string[] = [
  "El fútbol es un deporte de contacto. Entiendo que puedo lesionarme, incluso de gravedad, y participo de forma voluntaria y bajo mi propio riesgo.",
  "Confirmo que tengo la edad mínima del evento y que estoy en condiciones de jugar. Avisaré a la organización de cualquier condición que me ponga en riesgo a mí o a otros.",
  "Libero a Venze y a la organización del evento de reclamos por lesiones, pérdidas o daños derivados de mi participación, salvo los causados por su culpa grave o dolo, en la medida que la ley lo permita.",
  "Acepto seguir las reglas, al árbitro y las indicaciones del lugar. La organización puede retirar a un jugador o equipo por conducta violenta, abusiva o peligrosa, y el equipo puede perder su cupo y cualquier premio.",
  "Acepto que se tomen fotos y videos del evento y que Venze los use para mostrar el evento.",
  "El premio se entrega al capitán del equipo ganador en nombre del equipo, solo cuando el resultado final esté confirmado. Los premios pueden estar sujetos a impuestos.",
];

/** Events still worth showing: upcoming, or kicked off in the last 12 hours. */
export function liveCutoff() {
  return new Date(Date.now() - 12 * 3600e3).toISOString();
}
