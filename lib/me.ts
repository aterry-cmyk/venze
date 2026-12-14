import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import { tierFor, type TierId } from "./tiers";
import type { Row } from "./database.types";
import { authProviders } from "./auth-providers";
import { regionOf, type Region } from "./region";
import { timeZoneOf } from "./areas";

export type Me = {
  id: string;
  email: string | undefined;
  profile: Row<"profiles">;
  stats: Row<"player_stats">;
  crew: (Row<"crews"> & { role: string }) | null;
  tier: TierId;
  staff: boolean;
  /** The player's country: currency, time zone, phone prefix, area names. */
  region: Region;
};

/** The signed-in player, loaded once per request. Null when signed out; profile null before onboarding. */
export const getSession = cache(async () => {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export const getMe = cache(async (): Promise<Me | null> => {
  const user = await getSession();
  if (!user) return null;
  const supabase = await db();
  const [profile, stats, member, staff] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("player_stats").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("crew_members").select("role, crews(*)").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("is_staff"),
  ]);
  // a failed lookup is an error, not "no profile yet": never send an existing player back to onboarding
  for (const r of [profile, stats, member, staff]) if (r.error) throw new Error(`Couldn't load your account (${r.error.code}).`);
  if (!profile.data || !stats.data) return null;
  const c = member.data?.crews;
  return {
    id: user.id,
    email: user.email,
    profile: profile.data,
    stats: stats.data,
    crew: c ? { ...c, role: member.data!.role } : null,
    tier: tierFor(stats.data.level, stats.data.platinum),
    staff: staff.data === true,
    region: regionOf(profile.data.country, timeZoneOf(profile.data.country, profile.data.state)),
  };
});

/** For pages inside the app: signed in and onboarded, or sent where they need to go. */
export async function requireMe(): Promise<Me> {
  const user = await getSession();
  if (!user) redirect("/welcome");
  if (!user.phone_confirmed_at && (await authProviders()).phone) redirect("/verify-phone");
  const me = await getMe();
  if (!me) redirect("/onboarding");
  return me;
}
