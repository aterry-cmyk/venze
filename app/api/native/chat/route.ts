import { nativePlayer, signedOut, badRequest, body, text } from "@/lib/native-auth";
import { actorFor, chatAs } from "@/lib/posting";

/** iPhone app: a team or game chat message (read by the moderator first). Returns the saved message. */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b || !(text(b, "crewId") || text(b, "gameId"))) return badRequest();
  const r = await chatAs(await actorFor(me.supabase, me.user.id), { crewId: text(b, "crewId") || null, gameId: text(b, "gameId") || null, body: text(b, "body") });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
