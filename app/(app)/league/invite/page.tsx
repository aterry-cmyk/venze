import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { BT } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { acceptPlatinum } from "@/app/actions/compete";
import { must } from "@/lib/must";

export default async function Invite() {
  const me = await requireMe();
  if (me.stats.platinum) redirect("/league");
  const supabase = await db();
  const { data } = must(await supabase.from("platinum_invites").select("user_id").eq("user_id", me.id).maybeSingle(), "platinum_invites");
  return (
    <main className="page t-platinum center fullcenter">
      <div className="t12 b mut" style={{ letterSpacing: 3 }}>{data ? "YOU'RE INVITED" : "NOT YET"}</div>
      <img src="/brand/shield-chrome.png" alt="" style={{ width: 280, filter: "drop-shadow(0 0 40px rgba(183,107,255,.6))" }} />
      <BT size={48}>THE LEAGUE</BT>
      <p className="t14 mut mt12 mw320">{data ? "You reached the top. Platinum is the final tier: no more levels, only seasons, verified referees and scouts who follow your games." : "Reach LVL 100 and score 750 more points, or get invited by Venze."}</p>
      {data && <Form action={acceptPlatinum} className="stack mt24 w100"><Submit>Accept invitation</Submit></Form>}
    </main>
  );
}
