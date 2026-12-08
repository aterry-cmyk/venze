"use server";
import { db } from "@/lib/supabase/server";

/** Marks one notification read (used after a celebration has played). */
export async function markSeen(id: number) {
  const supabase = await db();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) console.error("markSeen failed:", error.code, error.message);
}
