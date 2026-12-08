"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { friendly } from "@/lib/errors";
import { result, str } from "./run";

const refresh = (t: string) => revalidatePath(`/championships/${t}`);

export async function enterDraft(_: FormState, f: FormData): Promise<FormState> {
  if (f.get("agree") !== "on") return { error: "Tick the box to accept the waiver." };
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("enter_draft", { p_t: t, p_position: str(f, "position"), p_pitch: str(f, "pitch"), p_waiver: true });
  refresh(t);
  return result(error, "You're in the draft. Captains will see your card.");
}

export async function leaveDraft(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("leave_draft", { p_t: t });
  refresh(t);
  return result(error, "You're out of the draft.");
}

export async function addDraftTeam(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const handle = str(f, "captain").replace(/^@/, "").toLowerCase();
  const supabase = await db();
  const { data: p } = await supabase.from("profiles").select("id").eq("handle", handle).maybeSingle();
  if (!p) return { error: `No player @${handle}.` };
  const { error } = await supabase.rpc("staff_add_draft_team", { p_t: t, p_captain: p.id, p_name: str(f, "name"), p_tag: str(f, "tag") });
  refresh(t);
  return result(error, "Captain named.");
}

export async function removeDraftTeam(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("staff_remove_draft_team", { p_t: t, p_crew: str(f, "crew") });
  refresh(t);
  return result(error, "Team removed. The captain is back in the pool.");
}

export async function startDraft(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("start_draft", { p_t: t });
  refresh(t);
  return result(error, "The draft is live.");
}

/** Called from the draft room by the captain on the clock. */
export async function draftPick(t: string, user: string): Promise<{ error?: string }> {
  const supabase = await db();
  const { error } = await supabase.rpc("draft_pick", { p_t: t, p_user: user });
  return error ? { error: friendly(error) } : {};
}
