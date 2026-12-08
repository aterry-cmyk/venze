import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { GoalUpload } from "@/components/GoalUpload";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";

export default async function Goal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const { data: g } = must(await supabase.from("goals").select("*").eq("id", id).maybeSingle(), "goals");
  if (!g) notFound();
  return (
    <Screen>
      <Top title="GOAL" back="/goals" />
      <div className="card tier pad">
        <div className="h fs30">{g.title}</div>
        <div className="h gradtext mt8 fs22">{g.level_up ? "+1 level" : `+${g.points} points`}</div>
        <p className="t14 mut mt8">{g.details}</p>
        <ul className="t13 mt12" style={{ paddingLeft: 18, lineHeight: 1.6 }}>
          <li>One take, no cuts or edits.</li><li>Whole body in frame the whole time.</li><li>Three verified players review it. Two rejections and you can film it again.</li>
        </ul>
      </div>
      <div className="mt16"><GoalUpload userId={me.id} goal={g.id} /></div>
    </Screen>
  );
}
