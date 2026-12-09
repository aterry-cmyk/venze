"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { friendly } from "@/lib/errors";
import { result, str } from "./run";

const refresh = (t: string) => revalidatePath(`/championships/${t}`);

export async function enterDraft(_: FormState, f: FormData): Promise<FormState> {
  if (f.get("agree") !== "on") return { error: "Marca la casilla para aceptar el deslinde." };
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("enter_draft", { p_t: t, p_position: str(f, "position"), p_pitch: str(f, "pitch"), p_waiver: true });
  refresh(t);
  return result(error, "Estás en el draft. Los capitanes verán tu tarjeta.");
}

export async function leaveDraft(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("leave_draft", { p_t: t });
  refresh(t);
  return result(error, "Saliste del draft.");
}

export async function addDraftTeam(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const handle = str(f, "captain").replace(/^@/, "").toLowerCase();
  const supabase = await db();
  const { data: p } = await supabase.from("profiles").select("id").eq("handle", handle).maybeSingle();
  if (!p) return { error: `No existe @${handle}.` };
  const { error } = await supabase.rpc("staff_add_draft_team", { p_t: t, p_captain: p.id, p_name: str(f, "name"), p_tag: str(f, "tag") });
  refresh(t);
  return result(error, "Capitán nombrado.");
}

export async function removeDraftTeam(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("staff_remove_draft_team", { p_t: t, p_crew: str(f, "crew") });
  refresh(t);
  return result(error, "Equipo quitado. El capitán vuelve al draft.");
}

export async function startDraft(_: FormState, f: FormData): Promise<FormState> {
  const t = str(f, "t");
  const supabase = await db();
  const { error } = await supabase.rpc("start_draft", { p_t: t });
  refresh(t);
  return result(error, "¡El draft está en vivo!");
}

/** Called from the draft room by the captain on the clock. */
export async function draftPick(t: string, user: string): Promise<{ error?: string }> {
  const supabase = await db();
  const { error } = await supabase.rpc("draft_pick", { p_t: t, p_user: user });
  return error ? { error: friendly(error) } : {};
}
