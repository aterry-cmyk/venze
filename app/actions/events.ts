"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { localToIso, num, result, str } from "./run";

const ids = (f: FormData, k = "u") => f.getAll(k).map(String).filter(Boolean);
const refresh = (t: string) => revalidatePath(`/championships/${t}`);

export async function createEvent(_: FormState, f: FormData): Promise<FormState> {
  const kickoff = localToIso(f);
  if (!kickoff) return { error: "Pick the kick-off day and time." };
  const closeHours = num(f, "close_hours");
  const closes = new Date(new Date(kickoff).getTime() - (Number.isFinite(closeHours) && closeHours > 0 ? closeHours : 24) * 3600e3).toISOString();
  const supabase = await db();
  if (str(f, "entry") === "draft") {
    const draftHours = num(f, "draft_hours");
    const draftAt = new Date(new Date(kickoff).getTime() - (Number.isFinite(draftHours) && draftHours > 0 ? draftHours : 24) * 3600e3).toISOString();
    const { data, error } = await supabase.rpc("staff_create_draft_event", {
      p_name: str(f, "name"), p_slug: str(f, "slug").toLowerCase(), p_format: str(f, "format") || "5v5", p_court: str(f, "court"),
      p_kickoff: kickoff, p_draft_at: draftAt, p_prize: str(f, "prize"), p_description: str(f, "description"), p_venue_note: str(f, "venue_note"),
      p_min_age: num(f, "min_age") || 18, p_rounds: num(f, "rounds") || undefined, p_pick_seconds: num(f, "pick_seconds") || 90,
    });
    if (error) return result(error);
    redirect(`/championships/${data}`);
  }
  const { data, error } = await supabase.rpc("staff_create_event", {
    p_name: str(f, "name"), p_slug: str(f, "slug").toLowerCase(), p_format: str(f, "format") || "5v5", p_court: str(f, "court"),
    p_kickoff: kickoff, p_closes: closes, p_prize: str(f, "prize"), p_description: str(f, "description"), p_venue_note: str(f, "venue_note"),
    p_min_age: num(f, "min_age") || 18, p_size: 8, p_structure: "groups", p_invite_only: f.get("invite_only") === "on",
  });
  if (error) return result(error);
  redirect(`/championships/${data}`);
}

export async function registerCrew(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("register_crew", { p_t: t, p_users: ids(f) });
  refresh(t);
  return result(error, "Roster saved. Everyone on it gets a notification to accept the waiver.");
}

export async function staffRegisterCrew(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("staff_register_crew", { p_t: t, p_crew: str(f, "crew"), p_users: ids(f) });
  refresh(t);
  return result(error, "Crew registered.");
}

export async function withdrawCrew(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("withdraw_crew", { p_t: t });
  refresh(t);
  return result(error, "Your crew is out of this event.");
}

export async function acceptWaiver(_: FormState, f: FormData): Promise<FormState> {
  if (f.get("agree") !== "on") return { error: "Tick the box to accept the waiver." };
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("accept_waiver", { p_t: t });
  refresh(t);
  return result(error, "Waiver accepted. You're cleared to play.");
}

export async function startEvent(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("start_event", { p_t: t });
  refresh(t);
  return result(error, "Groups drawn. The schedule is set and every player was told.");
}

export async function markPrizePaid(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("staff_mark_prize_paid", { p_t: t });
  refresh(t);
  return result(error, "Marked as paid.");
}

export async function eventCheckIn(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("event_check_in", { p_slug: str(f, "slug"), p_code: str(f, "code") });
  return result(error, `You're checked in with ${data}. Good luck out there.`);
}
