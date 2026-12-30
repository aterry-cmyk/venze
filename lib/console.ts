import type { db } from "./supabase/server";

type DB = Awaited<ReturnType<typeof db>>;

/** What each staff action reads like in the log ("@ana suspendió a @luis"). */
export const AUDIT_VERBS: Record<string, string> = {
  suspend: "suspendió a", unsuspend: "levantó la suspensión de", verify: "verificó a", unverify: "quitó el verificado de",
  invite_major: "invitó a Major a", staff_add: "agregó al equipo a", staff_remove: "sacó del equipo a",
  broadcast: "envió un aviso", hide_post: "ocultó un video de", show_post: "volvió a mostrar un video de", export_players: "exportó la lista de jugadores",
  set_key: "cambió una clave de API", team_instagram: "cambió el Instagram de un club",
};

/** The latest staff actions, with the usernames of who did it and to whom. */
export async function auditRows(supabase: DB, limit: number) {
  const { data, error } = await supabase.from("staff_audit").select("id,actor,action,target,detail,created_at").order("created_at", { ascending: false }).limit(limit);
  if (error) console.error("staff_audit failed:", error.code, error.message);
  const rows = data ?? [];
  const ids = [...new Set(rows.flatMap((r) => [r.actor, r.target]).filter((x): x is string => !!x))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id,handle").in("id", ids) : { data: [] };
  const handle = new Map((people ?? []).map((p) => [p.id, p.handle]));
  return rows.map((r) => ({ ...r, actorHandle: r.actor ? handle.get(r.actor) ?? null : null, targetHandle: r.target ? handle.get(r.target) ?? null : null }));
}
