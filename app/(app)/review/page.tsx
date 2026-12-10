import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { signed } from "@/lib/media";
import { reviewGoal } from "@/app/actions/compete";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function Review() {
  await requireMe();
  const supabase = await db();
  const t = await getT();
  // the database only returns submissions this player is allowed to review
  const { data: subs } = must(await supabase.from("goal_submissions").select("id,video_path,created_at,goals(title,details)").eq("status", "pending").order("created_at").limit(10), "goal_submissions");
  const { data: done } = must(await supabase.from("goal_reviews").select("submission_id"), "goal_reviews");
  const mine = new Set((done ?? []).map((d) => d.submission_id));
  const todo = (subs ?? []).filter((s) => !mine.has(s.id));
  const urls = await signed(supabase, todo.map((s) => s.video_path));
  return (
    <Screen>
      <Top title={t("REVISAR")} back="/me" />
      <p className="t14 mut">{t("Aprueba solo si es una sola toma, con el cuerpo entero en cuadro, y el reto está bien hecho. Con tres aprobaciones se otorga.")}</p>
      {todo.length === 0 ? <Empty>{t("Nada que revisar por ahora.")}</Empty> : (
        <div className="stack mt16">
          {todo.map((s) => (
            <div key={s.id} className="card clip">
              <video src={`${urls.get(s.video_path)}#t=0.5`} preload="metadata" controls playsInline style={{ width: "100%", maxHeight: "60dvh", background: "#000" }} />
              <div className="pad">
                <div className="b t16">{s.goals ? t(s.goals.title) : ""}</div><div className="t13 mut">{s.goals?.details ? t(s.goals.details) : null}</div>
                <div className="grid2 mt12">
                  <Form action={reviewGoal}><input type="hidden" name="sub" value={s.id} /><input type="hidden" name="approve" value="1" /><Submit>{t("Aprobar")}</Submit></Form>
                  <Form action={reviewGoal}><input type="hidden" name="sub" value={s.id} /><input type="hidden" name="approve" value="0" /><Submit kind="sec">{t("Rechazar")}</Submit></Form>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Screen>
  );
}
