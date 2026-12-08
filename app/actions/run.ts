import type { PostgrestError } from "@supabase/supabase-js";
import { friendly } from "@/lib/errors";
import type { FormState } from "@/components/Form";

/** Turn a database call into a form result with a message players can read. */
export function result(error: PostgrestError | null, ok?: string): FormState {
  return error ? { error: friendly(error) } : ok ? { ok } : undefined;
}
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => Number(f.get(k));
