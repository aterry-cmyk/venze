/** A phone number typed any way ("+1 (305) 555-0123", "0044 7700 900123") as E.164, or null if it can't be one. */
export function normalizePhone(raw: string): string | null {
  let s = raw.trim().replace(/[\s().\-]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
