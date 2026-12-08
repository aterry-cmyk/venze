import type { SupabaseClient } from "@supabase/supabase-js";

/** Short-lived links to files in the private media bucket, keyed by path. */
export async function signed(supabase: SupabaseClient, paths: (string | null | undefined)[], seconds = 3600) {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!list.length) return out;
  const { data } = await supabase.storage.from("media").createSignedUrls(list, seconds);
  for (const d of data ?? []) if (d.signedUrl && d.path) out.set(d.path, d.signedUrl);
  return out;
}
