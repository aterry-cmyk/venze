import { nativePlayer, signedOut } from "@/lib/native-auth";
import { merchUrl } from "@/lib/merch";

/** iPhone app: what the website's settings switch on for players (today, the store's address for the Merch row). */
export async function GET(req: Request) {
  const me = await nativePlayer(req);
  if (!me) return signedOut();
  return Response.json({ merchUrl: merchUrl() });
}
