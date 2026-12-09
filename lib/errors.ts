import { toSpanish } from "./db-messages";

/** A message that is safe to show: our own rule messages (in Spanish), otherwise a plain fallback. */
export function friendly(error: { code?: string; message?: string } | null | undefined, fallback = "No se pudo. Inténtalo de nuevo."): string {
  if (!error) return fallback;
  if (error.code === "P0001" && error.message) return toSpanish(error.message);
  if (error.code === "23505") return "Eso ya existe.";
  if (error.code === "42501") return "No puedes hacer eso.";
  return fallback;
}
