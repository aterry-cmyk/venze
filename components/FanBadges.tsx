import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

/** "Hincha de …": the player's club and national team, in their colours (names only, never crests). */
export async function FanBadges({ ids }: { ids: (string | null)[] }) {
  const list = ids.filter((x): x is string => !!x);
  if (!list.length) return null;
  const { data } = await (await db()).from("teams").select("id,name,kind,color1,color2").in("id", list);
  if (!data?.length) return null;
  const tr = await getT();
  return (
    <div className="row g8 mt12" style={{ flexWrap: "wrap" }}>
      {list.map((id) => data.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t).map((t) => (
        <span key={t.id} className="fan">
          <i style={{ background: `linear-gradient(90deg, ${t.color1 ?? "#B3171C"} 50%, ${t.color2 ?? t.color1 ?? "#B3171C"} 50%)` }} />
          {t.kind === "national" ? tr("Selección") : tr("Hincha de")} {t.kind === "national" ? tr(t.name) : t.name}
        </span>
      ))}
    </div>
  );
}
