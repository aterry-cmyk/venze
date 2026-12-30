"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase/server";
import type { FormState } from "@/components/Form";
import { needsRedirect, parseEmbed } from "@/lib/embeds";
import { result, str } from "./run";
import { placeFrom } from "@/lib/areas/check";
import { findPlace, distanceKm } from "@/lib/areas";

/** Staff: post a TikTok, YouTube, Instagram or Facebook video to the feed (played with the official embed player). */
export async function postEmbed(_: FormState, f: FormData): Promise<FormState> {
  let url = str(f, "url");
  if (needsRedirect(url)) {
    // follow Facebook's short link once to find the video it points to
    try { url = (await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(6000) })).headers.get("location") ?? url; } catch { /* keep the link */ }
  }
  const e = parseEmbed(url);
  if (!e) return { error: "Pega un enlace de un video de TikTok, YouTube, Instagram o Facebook." };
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
  const place = placeFrom(f, { country: "country", state: "state", area: "district" });
  if (!place.ok) return { error: place.error };
  if (distanceKm(findPlace(place.country, place.state, place.area)!, { lat: Number(f.get("lat")), lng: Number(f.get("lng")) }) > 50)
    return { error: "La cancha está lejos de ese lugar. Revisa el distrito o la ciudad." };
  const price = Number(str(f, "price").replace(",", "."));
  const { error } = await supabase.rpc("staff_save_court", {
    p_id: str(f, "id") || null, p_name: str(f, "name"), p_lat: Number(f.get("lat")), p_lng: Number(f.get("lng")),
    p_district: place.area, p_country: place.country, p_state: place.state, p_kind: str(f, "kind") === "paid" ? "paid" : "free",
    p_price: Number.isFinite(price) && price > 0 ? price : null, p_contact: str(f, "contact"), p_address: str(f, "address"),
    p_sizes: f.getAll("sizes").map(String), p_surface: str(f, "surface") || "turf", p_lit: f.get("lit") === "1",
    p_place_id: str(f, "place_id") || null, p_verified: f.get("verified") === "1",
  });
  revalidatePath("/admin/courts");
  return result(error, f.get("verified") === "1" ? "Cancha confirmada." : "Guardado.");
}

/** Staff: set a team's official YouTube channels (ids, @handles or links) and fetch its videos right away. */
export async function saveTeam(_: FormState, f: FormData): Promise<FormState> {
  const { parseChannel } = await import("@/lib/youtube");
  const { refreshTeams, resolveChannels } = await import("@/lib/teams");
  const key = await (await import("@/lib/keys")).appKey("YOUTUBE_API_KEY");
  const inputs = str(f, "channels").split(/[\s,]+/).filter(Boolean);
  const ids: string[] = [];
  for (const raw of inputs) {
    const parsed = parseChannel(raw);
    if (!parsed) return { error: `No reconozco «${raw}». Usa @usuario, el enlace del canal o su ID (UC…).` };
    if ("handle" in parsed && !key) return { error: "Para usar @usuario falta la clave de YouTube. Pega el enlace /channel/UC… o el ID." };
    const id = await resolveChannels(parsed, key);
    if (!id) return { error: `No encontré el canal ${raw} en YouTube.` };
    ids.push(id);
  }
  // the club's Instagram: checked with Meta first (when Instagram is connected), so a typo never saves
  const { parseHandle, checkClub } = await import("@/lib/instagram");
  const igRaw = str(f, "instagram"), ig = igRaw ? parseHandle(igRaw) : null;
  if (igRaw && !ig) return { error: `No reconozco «${igRaw}». Usa @usuario o el enlace del perfil de Instagram.` };
  const { appKey } = await import("@/lib/keys");
  const [igToken, igUser] = await Promise.all([appKey("META_ACCESS_TOKEN"), appKey("META_IG_USER_ID")]);
  const supabase = await db();
  const id = str(f, "id").toLowerCase();
  const before = (await supabase.from("teams").select("instagram").eq("id", id).maybeSingle()).data?.instagram ?? null;
  if (ig && ig !== before && igToken && igUser) {
    const problem = await checkClub(igUser, igToken, ig);
    if (problem) return { error: `@${ig}: ${problem}` };
  }
  const { error } = await supabase.rpc("staff_save_team", {
    p_id: id, p_name: str(f, "name"), p_kind: str(f, "kind") === "national" ? "national" : "club", p_country: str(f, "country").toUpperCase(),
    p_league: str(f, "league"), p_color1: str(f, "color1"), p_color2: str(f, "color2"), p_channels: [...new Set(ids)], p_active: f.get("active") !== "0",
  });
  if (error) return result(error);
  if (ig !== before) {
    const r = await supabase.rpc("staff_set_team_instagram", { p_id: id, p_username: ig ?? "" });
    if (r.error) return result(r.error);
  }
  if (ids.length || ig) await refreshTeams(supabase, [id]);
  revalidatePath("/admin/teams");
  const notes = [ids.length && !key ? "Los videos de YouTube llegan cuando agregues su clave." : "", ig && !(igToken && igUser) ? "Los Reels llegan cuando conectes Instagram en Ajustes." : ""].filter(Boolean);
  return { ok: notes.length ? `Guardado. ${notes.join(" ")}` : ids.length || ig ? "Guardado. Videos actualizados." : "Guardado." };
}

/** Staff: the first-game prize was sent (note says how, e.g. "Yape 10 dic"). */
export async function markRewardPaid(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_mark_reward_paid", { p_user: str(f, "user"), p_note: str(f, "note") });
  revalidatePath("/admin", "layout");
  return result(error, "Marcado como pagado.");
}

/** Staff: a scouting request was handled. */
export async function handleScouting(_: FormState, f: FormData): Promise<FormState> {
  const supabase = await db();
  const { error } = await supabase.rpc("staff_handle_scouting", { p_user: str(f, "user") });
  revalidatePath("/admin", "layout");
  return result(error, "Listo.");
}
