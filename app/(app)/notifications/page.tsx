import Link from "@/components/motion/Go";
import { Icon } from "@/components/Icon";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { ago } from "@/lib/format";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { noteToSpanish } from "@/lib/db-messages";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";

/** One icon per kind of notice, so the list scans at a glance. */
const NOTE_ICON: Record<string, string> = { like: "heart", comment: "comment", follow: "users", game: "ball", level_up: "star", crew: "crew", promo: "trophy", staff: "shield", goal: "flag", event: "trophy", reminder: "clock", vote: "whistle", mvp: "star" };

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
            <Link key={n.id} href={n.link ?? "#"} className={`li top-align note${n.read_at ? "" : " unread"}`}>
              <span className="note-ic"><Icon name={NOTE_ICON[n.kind] ?? "bell"} size={18} /></span>
              <div className="grow"><div className="b t15">{t(noteToSpanish(n.title) ?? "")}</div>{n.body && <div className="t13 mut">{t(noteToSpanish(n.body) ?? "")}</div>}</div>
              <span className="t12 mut2">{ago(n.created_at, lang)}</span>
            </Link>
          ))}
        </div>
      )}
    </Screen>
  );
}
