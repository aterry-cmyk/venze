import type { PostgrestError } from "@supabase/supabase-js";
import { friendly } from "@/lib/errors";
import type { FormState } from "@/components/Form";

/** Turn a database call into a form result with a message players can read. */
export function result(error: PostgrestError | null, ok?: string): FormState {
  return error ? { error: friendly(error) } : ok ? { ok } : undefined;
}
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => Number(f.get(k));
/** A day + time typed in the player's time zone (with the hidden `tz` offset) as a UTC ISO string. */
export function localToIso(f: FormData, dateKey = "date", timeKey = "time") {
  const date = str(f, dateKey), time = str(f, timeKey), tz = num(f, "tz");
  const d = new Date(`${date}T${time}:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setMinutes(d.getMinutes() + (Number.isFinite(tz) ? tz : 0));
  return d.toISOString();
}
