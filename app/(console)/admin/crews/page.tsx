import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { COUNTRIES, COUNTRY_ORDER, isCountry } from "@/lib/areas/countries";
import { CBox, CHead, ago } from "@/components/console/ui";

/** Console: the teams players made, by country, with their size and who started them. */
export default async function Crews({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const sp = await searchParams;
  const t = await getT();
  const supabase = await db();
  const q = (sp.q ?? "").trim().replace(/[%,()*]/g, "").slice(0, 40);
  const c = isCountry(sp.c) ? sp.c : "";
  let query = supabase.from("crews")
    .select("id,name,tag,area,state,country,open,youth,created_at,created_by,event_id,creator:profiles!crews_created_by_fkey(handle),crew_members(count)", { count: "exact" })
    .order("created_at", { ascending: false });
  if (q) query = query.or(`name.ilike.%${q}%,tag.ilike.%${q.toUpperCase()}%`);
  if (c) query = query.eq("country", c);
  const { data, count, error } = await query.limit(100);
  if (error) console.error("crews list failed:", error.code, error.message);
  return (
    <>
      <CHead title={t("Equipos de jugadores")} sub={t("{n} equipos con estos filtros.", { n: count ?? 0 })} />
      <CBox>
        <form className="cfilters" action="/admin/crews">
          <div className="field"><label htmlFor="cq" className="t12 mut">{t("Buscar")}</label><input id="cq" className="input" name="q" defaultValue={q} placeholder={t("Nombre o sigla")} /></div>
          <div className="field"><label htmlFor="cc" className="t12 mut">{t("País")}</label>
            <select id="cc" className="input" name="c" defaultValue={c}><option value="">{t("Todos los países")}</option>{COUNTRY_ORDER.map((k) => <option key={k} value={k}>{t(COUNTRIES[k].name)}</option>)}</select></div>
          <button className="btn sec sm inline">{t("Buscar")}</button>
        </form>
        {(data ?? []).length === 0 ? <p className="t14 mut">{t("No hay equipos con estos filtros.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Equipo")}</th><th>{t("Lugar")}</th><th className="num">{t("Jugadores")}</th><th>{t("Tipo")}</th><th>{t("Creado por")}</th><th className="num">{t("Creado")}</th></tr></thead>
            <tbody>{data!.map((w) => (
              <tr key={w.id}>
                <td><Link href={`/crews/${w.id}`}><span className="b">{w.name}</span> <span className="mut">{w.tag}</span></Link></td>
                <td className="mut">{[w.area, w.state, w.country].filter(Boolean).join(", ")}</td>
                <td className="num">{w.crew_members?.[0]?.count ?? 0}</td>
                <td><div className="chips">
                  <span className="tag">{t(w.open ? "Abierto" : "Por invitación")}</span>
                  {w.youth && <span className="tag">{t("Menores")}</span>}
                  {w.event_id && <span className="tag ok">{t("Evento")}</span>}
                </div></td>
                <td>{w.creator ? <Link href={`/admin/players/${w.created_by}`}>@{w.creator.handle}</Link> : "—"}</td>
                <td className="num mut">{ago(w.created_at, t)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </CBox>
    </>
  );
}
