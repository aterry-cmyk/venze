import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

const WEEK = 7 * 24 * 3600 * 1000;

/** Points earned per week over the last `weeks` weeks (oldest first), from the player's own ledger,
 *  and how the last half compares with the half before it. */
export async function weeklyPoints(db: SupabaseClient<Database>, userId: string, weeks = 8) {
  // eslint-disable-next-line react-hooks/purity -- a server read: the time is taken once per request
  const now = Date.now();
  const since = new Date(now - weeks * WEEK).toISOString();
  const { data, error } = await db.from("points_ledger").select("amount,created_at").eq("user_id", userId).gte("created_at", since).limit(2000);
  if (error) console.error("points history failed:", error.code, error.message);
  const per = Array.from({ length: weeks }, () => 0);
  for (const r of data ?? []) {
    const ago = Math.floor((now - new Date(r.created_at).getTime()) / WEEK);
    if (ago >= 0 && ago < weeks) per[weeks - 1 - ago] += r.amount;
  }
  const half = Math.floor(weeks / 2);
  const recent = per.slice(half).reduce((a, b) => a + b, 0), before = per.slice(0, half).reduce((a, b) => a + b, 0);
  return { per, recent, before, change: before > 0 ? Math.round(((recent - before) / before) * 100) : null };
}
