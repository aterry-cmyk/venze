import Link from "@/components/motion/Go";
import { db } from "@/lib/supabase/server";
import { Crest, Empty, Prog, Top } from "@/components/ui";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function Zones() {
  const supabase = await db();
  const t = await getT();
  const { data: control } = must(await supabase.from("zone_control").select("*").order("share", { ascending: false }).limit(200), "zone_control");
  const zoneIds = [...new Set((control ?? []).map((z) => z.zone_id).filter((x): x is string => !!x))];
  const crewIds = [...new Set((control ?? []).map((z) => z.crew_id).filter((x): x is string => !!x))];
  const [zones, crews] = await Promise.all([
    zoneIds.length ? supabase.from("zones").select("id,name").in("id", zoneIds) : Promise.resolve({ data: [] }),
    crewIds.length ? supabase.from("crews").select("id,name,tag").in("id", crewIds) : Promise.resolve({ data: [] }),
  ]);
  return (
    <Screen>
      <Top title={t("ZONAS")} back="/crew" />
      <p className="t14 mut">{t("Un equipo domina una zona ganando partidos de equipo en sus canchas. Cuentan los últimos 30 días, así que se pueden recuperar.")}</p>
      {zoneIds.length === 0 ? <Empty>{t("Nadie domina una zona todavía. Gana un partido de equipo en una cancha para conquistarla.")}</Empty> : (
        <div className="stack mt16">
          {zoneIds.map((zid) => {
            const rows = (control ?? []).filter((z) => z.zone_id === zid);
            return (
              <div key={zid} className="card pad">
                <div className="h fs24">{zones.data?.find((z) => z.id === zid)?.name ?? t("Zona")}</div>
                <div className="stack mt12" style={{ gap: 10 }}>
                  {rows.slice(0, 3).map((r) => { const c = crews.data?.find((x) => x.id === r.crew_id); return c && (
                    <Link key={c.id} href={`/crews/${c.id}`} className="row g10">
                      <Crest tag={c.tag} size={30} /><div className="grow"><div className="row t14 b"><span>{c.name}</span><span className="sp" /><span className="acc">{r.share}%</span></div><Prog pct={r.share ?? 0} /></div>
                    </Link>
                  ); })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
