import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { ago } from "@/lib/format";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { noteToSpanish } from "@/lib/db-messages";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";

export default async function Notifications() {
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const { data } = must(await supabase.from("notifications").select("*").eq("user_id", me.id).order("created_at", { ascending: false }).limit(60), "notifications");
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", me.id).is("read_at", null);
  return (
    <Screen>
      <Top title={t("ACTIVIDAD")} back="/play" />
      {(data ?? []).length === 0 ? <Empty>{t("Nada todavía. Aquí verás resultados, invitaciones y subidas de nivel.")}</Empty> : (
        <div className="card list">
          {data!.map((n) => (
            <Link key={n.id} href={n.link ?? "#"} className="li top-align">
              <span style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, flex: "none", background: n.read_at ? "transparent" : "var(--a)" }} />
              <div className="grow"><div className="b t15">{t(noteToSpanish(n.title) ?? "")}</div>{n.body && <div className="t13 mut">{t(noteToSpanish(n.body) ?? "")}</div>}</div>
              <span className="t12 mut2">{ago(n.created_at, lang)}</span>
            </Link>
          ))}
        </div>
      )}
    </Screen>
  );
}
