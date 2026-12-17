import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { PushRequest, deliver, vapid } from "@/lib/push";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import type { Database } from "@/lib/database.types";

/** Called by the database (pg_net) for each notification or chat message: sends it to the player's devices. */
export async function POST(req: Request) {
  const key = process.env.PUSH_KEY, given = req.headers.get("x-push-key") ?? "";
  if (!key || given.length !== key.length || !timingSafeEqual(Buffer.from(given), Buffer.from(key))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const keys = vapid();
  if (!keys) return Response.json({ error: "push is not set up" }, { status: 503 });
  const parsed = PushRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { sent, gone } = await deliver(parsed.data, keys);
  if (gone.length) {
    const db = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    const { error } = await db.rpc("push_gone", { p_key: key, p_endpoints: gone });
    if (error) console.error("push_gone failed:", error.code);
  }
  return Response.json({ sent, gone: gone.length });
}
