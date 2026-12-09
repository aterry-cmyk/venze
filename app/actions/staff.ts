"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { parseEmbed } from "@/lib/embeds";
import { result, str } from "./run";

/** Staff: post a TikTok or YouTube video to the feed (played with the official embed player). */
export async function postEmbed(_: FormState, f: FormData): Promise<FormState> {
  const e = parseEmbed(str(f, "url"));
  if (!e) return { error: "Pega un enlace de un video de TikTok o YouTube." };
  const supabase = await db();
  const { data: u } = await supabase.auth.getUser();
  const { error } = await supabase.from("posts").insert({
    user_id: u.user!.id, embed_kind: e.kind, embed_id: e.id, embed_author: (str(f, "author") || e.author || null)?.slice(0, 60) ?? null,
    caption: str(f, "caption").slice(0, 300) || null,
  });
  revalidatePath("/feed");
  return result(error, "Publicado en el feed.");
}

/** Staff: create, correct or confirm a court. */
export async function saveCourt(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const price = Number(str(f, "price").replace(",", "."));
  const { error } = await supabase.rpc("staff_save_court", {
    p_id: str(f, "id") || null, p_name: str(f, "name"), p_lat: Number(f.get("lat")), p_lng: Number(f.get("lng")),
    p_district: str(f, "district"), p_kind: str(f, "kind") === "paid" ? "paid" : "free",
    p_price: Number.isFinite(price) && price > 0 ? price : null, p_contact: str(f, "contact"), p_address: str(f, "address"),
    p_sizes: f.getAll("sizes").map(String), p_surface: str(f, "surface") || "turf", p_lit: f.get("lit") === "1",
    p_place_id: str(f, "place_id") || null, p_verified: f.get("verified") === "1",
  });
  revalidatePath("/admin/courts");
  return result(error, f.get("verified") === "1" ? "Cancha confirmada." : "Guardado.");
}
