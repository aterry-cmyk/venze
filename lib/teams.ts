import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Row } from "./database.types";
import { channelIdFor, latestUploads } from "./youtube";
import { latestReels } from "./instagram";
import type { FeedPost } from "./feed";
import { tierFor } from "./tiers";
import { appKey } from "./keys";

type DB = SupabaseClient<Database>;
export type Team = Pick<Row<"teams">, "id" | "name" | "kind" | "country" | "league" | "color1" | "color2">;

/** The team list for pickers, grouped by league: the player's country first, then the other leagues; then national teams
 *  (the player's own national team first). */
export async function teamGroups(supabase: DB, country = "PE") {
  const { data, error } = await supabase.from("teams").select("id,name,kind,country,league,color1,color2,sort").eq("active", true).order("sort").order("name");
  if (error) console.error("teams lookup failed:", error.code, error.message);
  const clubs = new Map<string, Team[]>();
  const national: Team[] = [];
  for (const t of data ?? []) {
    if (t.kind === "national") { national.push(t); continue; }
    const k = t.league ?? "Otros";
    clubs.set(k, [...(clubs.get(k) ?? []), t]);
  }
  const homeFirst = <T extends { country: string }>(xs: T[]) => [...xs.filter((x) => x.country === country), ...xs.filter((x) => x.country !== country)];
  const leagues = [...clubs.entries()].map(([league, teams]) => ({ league, teams }));
  const home = (l: { teams: Team[] }) => l.teams.some((x) => x.country === country);
  return { clubs: [...leagues.filter(home), ...leagues.filter((l) => !home(l))], national: homeFirst(national) };
}

/** The newest official videos of the player's teams, as feed items (no likes or comments: they're not posts). */
export async function teamFeed(supabase: DB, teamIds: string[], limit = 12): Promise<FeedPost[]> {
  if (!teamIds.length) return [];
  const cols = "video_id,title,channel_title,published_at,short,source,teams(id,name)";
  const [shorts, videos] = await Promise.all([
    supabase.from("team_videos").select(cols).in("team_id", teamIds).eq("short", true).order("published_at", { ascending: false }).limit(limit),
    supabase.from("team_videos").select(cols).in("team_id", teamIds).eq("short", false).order("published_at", { ascending: false }).limit(limit),
  ]);
  if (shorts.error || videos.error) console.error("team videos lookup failed:", (shorts.error ?? videos.error)?.message);
  // Shorts are vertical and fill the screen, so they lead: two Shorts, then one regular video
  const s = shorts.data ?? [], v2 = videos.data ?? [], mixed: typeof s = [];
  for (let i = 0, j = 0; mixed.length < limit && (i < s.length || j < v2.length);) {
    if (i < s.length) mixed.push(s[i++]);
    if (i < s.length && mixed.length < limit) mixed.push(s[i++]);
    if (j < v2.length && mixed.length < limit) mixed.push(v2[j++]);
  }
  return mixed.map((v): FeedPost => ({
    id: `team:${v.video_id}`, url: v.source === "instagram" ? `https://www.instagram.com/reel/${v.video_id}/` : "",
    kind: v.source === "instagram" ? "instagram" : "youtube", short: v.short, embedId: v.video_id,
    author: v.teams?.name ?? v.channel_title ?? (v.source === "instagram" ? "Instagram" : "YouTube"), goal: false,
    caption: v.title, created_at: v.published_at, team: true,
    user: { id: "", name: v.teams?.name ?? "", handle: "", tier: tierFor(0, false), level: 0, area: null, avatar: null },
    court: null, likes: 0, liked: false, comments: 0, mine: false, views: 0, following: false,
  }));
}

/**
 * Fetch new videos for teams that are due (every 3 hours). Runs after the page is sent, so the feed never waits.
 * YouTube needs its key, Instagram needs the Meta connection (both in the console), and both need INGEST_KEY;
 * whatever is missing is skipped.
 */
export async function refreshTeams(supabase: DB, teamIds: string[]) {
  const ingest = process.env.INGEST_KEY;
  if (!ingest) return;
  const [key, igToken, igUser] = await Promise.all([appKey("YOUTUBE_API_KEY"), appKey("META_ACCESS_TOKEN"), appKey("META_IG_USER_ID")]);
  for (const team of teamIds) {
    if (key) try {
      const { data: chans } = await supabase.rpc("claim_team_refresh", { p_key: ingest, p_team: team });
      if (chans?.length) {
        const videos = await latestUploads(chans, key);
        await supabase.rpc("ingest_team_videos", { p_key: ingest, p_team: team, p_videos: videos });
      }
    } catch (e) {
      console.error("team refresh failed:", team, e);
    }
    if (igToken && igUser) try {
      const { data: username } = await supabase.rpc("claim_team_reels", { p_key: ingest, p_team: team });
      if (username) {
        const reels = await latestReels(igUser, igToken, username);
        await supabase.rpc("ingest_team_reels", { p_key: ingest, p_team: team, p_reels: reels });
      }
    } catch (e) {
      console.error("team reels failed:", team, e instanceof Error ? e.message : e);
    }
  }
}

/** Staff typed "@handle", a link or an id: turn each into a channel id (needs YOUTUBE_API_KEY for handles). */
export async function resolveChannels(inputs: { id: string } | { handle: string } | null, key: string | undefined) {
  if (!inputs) return null;
  if ("id" in inputs) return inputs.id;
  return key ? channelIdFor(inputs.handle, key) : null;
}

/** Clubs whose official videos fill the feed of a player who hasn't picked teams yet: their country's main clubs
 *  (only teams with a connected channel), plus two big international ones. */
const COUNTRY_TEAMS: Record<string, string[]> = {
  PE: ["alianza-lima", "universitario", "melgar", "cienciano", "sport-boys"],
  CO: ["atletico-nacional", "millonarios", "america-de-cali", "deportivo-cali", "sel-colombia"],
  BR: ["flamengo", "corinthians", "palmeiras", "sao-paulo", "sel-brasil"],
  US: ["inter-miami", "la-galaxy", "lafc", "sel-eeuu"],
  SV: ["fas"],
};
export function feedTeams(p: { fav_club: string | null; fav_national: string | null; country: string }): string[] {
  const mine = [p.fav_club, p.fav_national].filter((x): x is string => !!x);
  return mine.length ? mine : [...(COUNTRY_TEAMS[p.country] ?? []), "real-madrid", "barcelona"];
}
