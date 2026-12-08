import { NextResponse } from "next/server";
import { db } from "@/lib/supabase/server";

/** The live draft board, polled by the draft room. Also runs the clock: an expired pick is made here. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await db();
  const { data, error } = await supabase.rpc("draft_board", { p_slug: slug.slice(0, 40) });
  if (error) {
    console.error("draft_board failed:", error.code, error.message);
    return NextResponse.json({ error: "Couldn't load the draft." }, { status: 500, headers: { "cache-control": "no-store" } });
  }
  if (!data) return NextResponse.json({ error: "No draft here." }, { status: 404 });
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}
