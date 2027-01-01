import { nativePlayer, signedOut, badRequest, body, text, texts } from "@/lib/native-auth";
import { actorFor, postAs } from "@/lib/posting";

/** iPhone app: publish an uploaded clip or photo (caption and picture checked; flagged posts are held for staff). */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b || !text(b, "mediaPath")) return badRequest();
  const r = await postAs(await actorFor(me.supabase, me.user.id), {
    mediaPath: text(b, "mediaPath"), kind: text(b, "kind") === "video" ? "video" : "image", caption: text(b, "caption"),
    courtId: text(b, "courtId") || null, crewOnly: b.crewOnly === true, gameId: text(b, "gameId") || null, isGoal: b.isGoal === true,
    frames: texts(b, "frames").slice(0, 4),
  });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
