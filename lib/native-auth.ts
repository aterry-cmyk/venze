import { createClient, type User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase/env";

/** The iPhone app calls /api/native/* with the player's own session ("Authorization: Bearer <access token>"). This
 *  gives a database client that acts as that player (the same row rules apply), or null when the token isn't valid. */
export async function nativePlayer(req: Request): Promise<{ supabase: SupabaseClient<Database>; user: User } | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!token || !SUPABASE_URL) return null;
  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}

export const signedOut = () => Response.json({ ok: false, error: "Tu sesión venció. Vuelve a entrar." }, { status: 401 });
export const badRequest = (error = "No se pudo. Inténtalo de nuevo.") => Response.json({ ok: false, error }, { status: 400 });

/** The request's JSON body as an object, or null. */
export async function body(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b: unknown = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch { return null; }
}
export const text = (b: Record<string, unknown>, k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
export const texts = (b: Record<string, unknown>, k: string) => (Array.isArray(b[k]) ? (b[k] as unknown[]).filter((x): x is string => typeof x === "string") : []);
