import { nativePlayer, signedOut, badRequest, body, text } from "@/lib/native-auth";
import { actorFor, createCrewAs } from "@/lib/posting";

/** iPhone app: create a team (the name and tag are read by the moderator). */
export async function POST(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  const b = await body(req);
  if (!b) return badRequest();
  const r = await createCrewAs(await actorFor(me.supabase, me.user.id), {
    name: text(b, "name"), tag: text(b, "tag"), country: text(b, "country"), state: text(b, "state"), area: text(b, "area"), open: b.open !== false,
  });
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
