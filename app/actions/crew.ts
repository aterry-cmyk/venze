"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { result, str } from "./run";

export async function createCrew(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("create_crew", { p_name: str(f, "name"), p_tag: str(f, "tag"), p_area: str(f, "area"), p_open: str(f, "open") !== "0" });
  if (error) return result(error);
  redirect("/crew");
}
export async function requestCrew(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("request_crew", { p_crew: str(f, "crew") });
  revalidatePath(`/crews/${str(f, "crew")}`);
  return result(error, "Request sent. The captain decides.");
}
export async function answerRequest(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("answer_crew_request", { p_crew: str(f, "crew"), p_user: str(f, "user"), p_accept: str(f, "accept") === "1" });
  revalidatePath("/crew");
  return result(error);
}
export async function leaveCrew(): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("leave_crew");
  if (error) return result(error);
  redirect("/crew");
}
export async function setRole(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("set_crew_role", { p_user: str(f, "user"), p_role: str(f, "role") });
  revalidatePath("/crew");
  return result(error);
}
export async function addCourt(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const lat = Number(f.get("lat")), lng = Number(f.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return { error: "Put the pin on the court first." };
  const { data, error } = await supabase.rpc("add_court", { p_name: str(f, "name"), p_lat: lat, p_lng: lng, p_surface: str(f, "surface") || "turf", p_lit: str(f, "lit") === "1" });
  if (error) return result(error);
  redirect(`/courts/${data}`);
}
