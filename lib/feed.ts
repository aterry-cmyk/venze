import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { signed } from "./media";
import { tierFor } from "./tiers";

export type FeedPost = {
  id: string; url: string; kind: "video" | "image" | "tiktok" | "youtube" | "instagram" | "facebook"; short?: boolean; embedId: string | null; author: string | null;
  goal: boolean; caption: string | null; created_at: string; team?: boolean;
  user: { id: string; name: string; handle: string; tier: ReturnType<typeof tierFor>; level: number; area: string | null; avatar: unknown };
  court: string | null; likes: number; liked: boolean; comments: number; mine: boolean;
  views: number; following: boolean;
};

const SELECT = "id,user_id,views,media_path,media_kind,embed_kind,embed_id,embed_author,is_goal,caption,created_at,courts(name),profiles!posts_user_id_fkey!inner(display_name,handle,area,avatar_cfg,player_stats(level,platinum)),likes(count),comments(count)";

/**
 * The feed. With `place`, players from that place (a city, a Lima district) come first (newest first), then everyone else;
 * staff TikTok/YouTube videos are mixed in by date.
 */
export async function loadFeed(supabase: SupabaseClient<Database>, me: string, filter: { userIds?: string[]; postId?: string; limit?: number; place?: { state: string; area: string } } = {}) {
  const limit = filter.limit ?? 25;
  let q = supabase.from("posts").select(SELECT).order("created_at", { ascending: false }).limit(limit);
  if (filter.userIds) q = q.in("user_id", filter.userIds.length ? filter.userIds : ["00000000-0000-0000-0000-000000000000"]);
  if (filter.postId) q = q.eq("id", filter.postId);
  const local = filter.place && !filter.userIds && !filter.postId
    ? supabase.from("posts").select(SELECT).eq("profiles.state", filter.place.state).eq("profiles.area", filter.place.area).is("embed_kind", null).order("created_at", { ascending: false }).limit(12)
    : null;
  const [all, near] = await Promise.all([q, local ?? Promise.resolve({ data: [], error: null })]);
  if (all.error) console.error("feed query failed:", all.error.code, all.error.message);
  if (near.error) console.error("local feed query failed:", near.error.code, near.error.message);
  const seen = new Set<string>();
  const rows = [...(near.data ?? []), ...(all.data ?? [])].filter((r) => !seen.has(r.id) && seen.add(r.id));
  const paths = rows.map((r) => r.media_path).filter((p): p is string => !!p);
  const authors = [...new Set(rows.map((r) => r.user_id))].filter((u) => u !== me);
  const [urls, mine, follows] = await Promise.all([
    signed(supabase, paths),
    rows.length ? supabase.from("likes").select("post_id").eq("user_id", me).in("post_id", rows.map((r) => r.id)) : Promise.resolve({ data: [] }),
    authors.length ? supabase.from("follows").select("followee").eq("follower", me).in("followee", authors) : Promise.resolve({ data: [] }),
  ]);
  const liked = new Set((mine.data ?? []).map((l) => l.post_id));
  const followed = new Set((follows.data ?? []).map((f) => f.followee));
  return rows.map((r): FeedPost => {
    const st = r.profiles?.player_stats;
    const kind = (r.embed_kind ?? r.media_kind ?? "image") as FeedPost["kind"];
    return {
      id: r.id, url: r.media_path ? urls.get(r.media_path) ?? "" : "", kind, embedId: r.embed_id, author: r.embed_author,
      goal: r.is_goal, caption: r.caption, created_at: r.created_at,
      user: { id: r.user_id, name: r.profiles?.display_name ?? "Jugador", handle: r.profiles?.handle ?? "", tier: tierFor(st?.level ?? 0, st?.platinum ?? false), level: st?.level ?? 0, area: r.profiles?.area ?? null, avatar: r.profiles?.avatar_cfg ?? null },
      court: r.courts?.name ?? null, likes: r.likes?.[0]?.count ?? 0, liked: liked.has(r.id), comments: r.comments?.[0]?.count ?? 0, mine: r.user_id === me,
      views: r.views ?? 0, following: followed.has(r.user_id),
    };
  });
}
