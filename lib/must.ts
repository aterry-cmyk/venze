import type { PostgrestError } from "@supabase/supabase-js";

/**
 * A query whose failure must not look like "no data". Logs the database's reason and
 * throws, so the screen shows its error state instead of a silently empty list.
 */
export function must<T extends { error: PostgrestError | null }>(res: T, what: string): T {
  if (res.error) {
    console.error(`query failed (${what}):`, res.error.code, res.error.message);
    throw new Error(`Couldn't load ${what}.`);
  }
  return res;
}
