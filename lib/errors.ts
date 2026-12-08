/** A message that is safe to show: our own rule messages, otherwise a plain fallback. */
export function friendly(error: { code?: string; message?: string } | null | undefined, fallback = "That didn't work. Try again."): string {
  if (!error) return fallback;
  if (error.code === "P0001" && error.message) return error.message;
  if (error.code === "23505") return "That already exists.";
  if (error.code === "42501") return "You can't do that.";
  return fallback;
}
