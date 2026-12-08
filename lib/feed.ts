import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { signed } from "./media";
import { tierFor } from "./tiers";

export type FeedPost = {
  id: string; url: string; kind: string; caption: string | null; created_at: string;
  user: { id: string; name: string; handle: string; tier: ReturnType<typeof tierFor>; level: number };
  court: string | null; likes: number; liked: boolean; comments: number; mine: boolean;
};

export async function loadFeed(supabase: SupabaseClient<Database>, me: string, filter: { userIds?: string[]; postId?: string; limit?: number } = {}) {
  let q = supabase.from("posts")
    .select("id,user_id,media_path,media_kind,caption,created_at,courts(name),profiles!posts_user_id_fkey(display_name,handle,player_stats(level,platinum)),likes(count),comments(count)")
    .order("created_at", { ascending: false }).limit(filter.limit ?? 25);
  if (filter.userIds) q = q.in("user_id", filter.userIds.length ? filter.userIds : ["00000000-0000-0000-0000-000000000000"]);
  if (filter.postId) q = q.eq("id", filter.postId);
  const { data, error } = await q;
  if (error) console.error("feed query failed:", error.code, error.message);
  const rows = data ?? [];
  const [urls, mine] = await Promise.all([
    signed(supabase, rows.map((r) => r.media_path)),
    rows.length ? supabase.from("likes").select("post_id").eq("user_id", me).in("post_id", rows.map((r) => r.id)) : Promise.resolve({ data: [] }),
  ]);
  const liked = new Set((mine.data ?? []).map((l) => l.post_id));
  return rows.map((r): FeedPost => {
    const st = r.profiles?.player_stats;
    return {
      id: r.id, url: urls.get(r.media_path) ?? "", kind: r.media_kind, caption: r.caption, created_at: r.created_at,
      user: { id: r.user_id, name: r.profiles?.display_name ?? "Player", handle: r.profiles?.handle ?? "", tier: tierFor(st?.level ?? 0, st?.platinum ?? false), level: st?.level ?? 0 },
      court: r.courts?.name ?? null, likes: r.likes?.[0]?.count ?? 0, liked: liked.has(r.id), comments: r.comments?.[0]?.count ?? 0, mine: r.user_id === me,
    };
  });
}
