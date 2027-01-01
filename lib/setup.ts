import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { moderateText } from "./moderation";
import { friendly } from "./errors";
import { findPlace } from "./areas";
import { isCountry } from "./areas/countries";

type DB = SupabaseClient<Database>;

/** Everything a new player answers in first setup (the website's steps and the iPhone app's). */
export type SetupAnswers = {
  name: string; birth: string; country: string; state: string; area: string;
  position: string; foot: string; category?: string | null; schoolTeam?: string | null;
  favClub?: string | null; favNational?: string | null; favPlayers?: string[]; playAreas?: string[];
  avatarPath?: string | null; invitedBy?: string | null;
};

/** A username from the name: "Diego Ramos" → "diegoramos", with numbers when it's taken. */
export function handleFrom(name: string) {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14);
  return base.length >= 3 ? base : `jugador${base}`;
}

const ageOf = (birth: string) => (Date.now() - new Date(birth).getTime()) / (365.25 * 864e5);

/** Saves first setup: the name goes past the moderator, the place is checked against the area lists, then the same
 *  database functions the website has always used. Returns a message a player can act on when something's wrong. */
export async function finishSetup(supabase: DB, userId: string, a: SetupAnswers): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = String(a.name ?? "").trim();
  if (name.length < 2) return { ok: false, error: "Escribe tu nombre o apodo." };
  const age = ageOf(a.birth);
  if (!Number.isFinite(age)) return { ok: false, error: "Elige tu fecha de nacimiento." };
  if (age < 13) return { ok: false, error: "Necesitas tener 13 años o más para usar Venze." };
  const m = await moderateText(supabase, userId, name, { kind: "profile", minors: age < 16 });
  if (!m.ok) return { ok: false, error: m.error };
  if (!isCountry(a.country)) return { ok: false, error: "Elige tu país." };
  if (!a.state) return { ok: false, error: "Elige tu región o estado." };
  const place = findPlace(a.country, a.state, String(a.area ?? "").trim());
  if (!place) return { ok: false, error: "Elige tu ciudad o distrito de la lista." };

  const base = handleFrom(name);
  let saved = false;
  for (let i = 0; i < 6 && !saved; i++) {
    const handle = i === 0 ? base : `${base}${Math.floor(10 + Math.random() * (i < 3 ? 90 : 9990))}`;
    const { error } = await supabase.rpc("complete_onboarding", {
      p_handle: handle, p_display_name: name, p_position: a.position, p_foot: a.foot,
      p_area: place.area, p_birth_date: a.birth, p_country: place.country, p_state: place.state,
    });
    if (!error) saved = true;
    else if (!/taken/i.test(error.message)) return { ok: false, error: friendly(error, "No se guardó. Inténtalo de nuevo.") };
  }
  if (!saved) return { ok: false, error: "No se guardó. Inténtalo de nuevo." };
  if (a.avatarPath && a.avatarPath.startsWith(`${userId}/avatar/`)) {
    const { error } = await supabase.from("profiles").update({ avatar_path: a.avatarPath }).eq("id", userId);
    if (error) console.error("avatar not saved:", error.code, error.message);
  }
  if (a.favClub || a.favNational) {
    const { error } = await supabase.rpc("set_fav_teams", { p_club: a.favClub || null, p_national: a.favNational || null });
    if (error) console.error("favourite teams not saved:", error.code, error.message);
  }
  const list = (x?: string[]) => (x ?? []).map((v) => String(v).trim()).filter(Boolean);
  const { error: e3 } = await supabase.rpc("set_player_details", {
    p_category: a.category || null, p_school_team: a.schoolTeam || null,
    p_fav_players: list(a.favPlayers), p_play_areas: list(a.playAreas), p_invited_by: a.invitedBy ?? null,
  });
  if (e3) return { ok: false, error: friendly(e3, "No se guardó. Inténtalo de nuevo.") };
  return { ok: true };
}
