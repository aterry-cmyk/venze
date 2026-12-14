"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { result, str } from "./run";
import { moderateText } from "@/lib/moderation";
import { placeFrom } from "@/lib/areas/check";
import { findPlace, distanceKm } from "@/lib/areas";

export async function createCrew(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { data: u } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("profiles").select("is_minor").eq("id", u.user!.id).maybeSingle();
  const m = await moderateText(supabase, u.user!.id, `${str(f, "name")} (${str(f, "tag")})`, { kind: "team", minors: !!me?.is_minor });
  if (!m.ok) return { error: m.error };
  const place = placeFrom(f);
  if (!place.ok) return { error: place.error };
  const { error } = await supabase.rpc("create_crew", { p_name: str(f, "name"), p_tag: str(f, "tag"), p_area: place.area, p_open: str(f, "open") !== "0", p_country: place.country, p_state: place.state });
  if (error) return result(error);
  redirect("/crew");
}
export async function requestCrew(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("request_crew", { p_crew: str(f, "crew") });
  revalidatePath(`/crews/${str(f, "crew")}`);
  return result(error, "Solicitud enviada. El capitán decide.");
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
export async function joinByCode(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("join_crew_by_code", { p_code: str(f, "code") });
  if (error) return result(error);
  revalidatePath("/crew");
  redirect("/crew?joined=1");
}
export async function addCourt(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const lat = Number(f.get("lat")), lng = Number(f.get("lng"));
  if (!f.get("lat") || !Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "Primero pon el pin sobre la cancha." };
  // the court's place has to match where its pin is
  const place = placeFrom(f, { country: "country", state: "state", area: "district" });
  if (!place.ok) return { error: place.error };
  const at = findPlace(place.country, place.state, place.area)!;
  if (distanceKm(at, { lat, lng }) > 50) return { error: "El pin está lejos de ese lugar. Revisa dónde pusiste el pin o el distrito/ciudad." };
  const price = Number(str(f, "price").replace(",", "."));
  const { data, error } = await supabase.rpc("add_court", {
    p_name: str(f, "name"), p_lat: lat, p_lng: lng, p_surface: str(f, "surface") || "turf", p_lit: str(f, "lit") === "1",
    p_district: place.area, p_country: place.country, p_state: place.state, p_kind: str(f, "kind") === "paid" ? "paid" : "free",
    p_price: Number.isFinite(price) && price > 0 ? price : undefined, p_contact: str(f, "contact") || undefined,
    p_address: str(f, "address") || undefined, p_sizes: f.getAll("sizes").map(String),
  });
  if (error) return result(error);
  redirect(`/courts/${data}`);
}
