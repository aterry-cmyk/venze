import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { COUNTRIES, COUNTRY_ORDER, isCountry } from "@/lib/areas/countries";
import { tierFor, TIERS } from "@/lib/tiers";
import { CBox, CHead, ago, daysAgoIso } from "@/components/console/ui";

const PAGE = 50;
const FILTERS = [["all", "Todos"], ["new", "Nuevos (7 días)"], ["suspended", "Suspendidos"], ["verified", "Verificados"], ["minors", "Menores"]] as const;

/** Console: every player, searchable by name or username, by country and by state of the account. */
export default async function Players({ searchParams }: { searchParams: Promise<{ q?: string; c?: string; f?: string; p?: string; sort?: string }> }) {
  const sp = await searchParams;
  const t = await getT();
  const supabase = await db();
  const q = (sp.q ?? "").trim().replace(/[%,()*]/g, "").slice(0, 40);
  const c = isCountry(sp.c) ? sp.c : "";
  const f = FILTERS.some(([k]) => k === sp.f) ? sp.f! : "all";
  const sort = sp.sort === "old" || sp.sort === "name" ? sp.sort : "new";
  const page = Math.max(0, Number(sp.p) || 0);
  const now = new Date().toISOString();

  let query = supabase.from("profiles")
    .select("id,handle,display_name,country,state,area,is_minor,created_at,player_stats!inner(level,points,games,mvps,fair_play,verified,platinum,suspended_until)", { count: "exact" });
  if (q) query = query.or(`handle.ilike.%${q.toLowerCase().replace(/^@/, "")}%,display_name.ilike.%${q}%`);
  if (c) query = query.eq("country", c);
  if (f === "new") query = query.gt("created_at", daysAgoIso(7));
  if (f === "suspended") query = query.gt("player_stats.suspended_until", now);
  if (f === "verified") query = query.eq("player_stats.verified", true);
  if (f === "minors") query = query.eq("is_minor", true);
  query = sort === "name" ? query.order("handle") : query.order("created_at", { ascending: sort === "old" });
  const { data, count, error } = await query.range(page * PAGE, page * PAGE + PAGE - 1);
  if (error) console.error("players list failed:", error.code, error.message);

  const link = (o: Record<string, string | number>) => {
    const u = new URLSearchParams();
    const all = { q, c, f, sort, p: 0, ...o };
    for (const [k, v] of Object.entries(all)) if (v !== "" && v !== 0 && !(k === "f" && v === "all") && !(k === "sort" && v === "new")) u.set(k, String(v));
    const s = u.toString();
    return `/admin/players${s ? `?${s}` : ""}`;
  };
  const total = count ?? 0;
  return (
    <>
      <CHead title={t("Jugadores")} sub={t("{n} jugadores con estos filtros.", { n: total })}>
        <a href={`/admin/players/export${c ? `?c=${c}` : ""}`} className="btn sec sm inline" download>{t("Exportar CSV")}</a>
      </CHead>
      <CBox>
        <form className="cfilters" action="/admin/players">
          <div className="field"><label htmlFor="pq" className="t12 mut">{t("Buscar")}</label><input id="pq" className="input" name="q" defaultValue={q} placeholder={t("Nombre o @usuario")} /></div>
          <div className="field"><label htmlFor="pc" className="t12 mut">{t("País")}</label>
            <select id="pc" className="input" name="c" defaultValue={c}><option value="">{t("Todos los países")}</option>{COUNTRY_ORDER.map((k) => <option key={k} value={k}>{t(COUNTRIES[k].name)}</option>)}</select></div>
          <div className="field"><label htmlFor="ps" className="t12 mut">{t("Orden")}</label>
            <select id="ps" className="input" name="sort" defaultValue={sort}><option value="new">{t("Más nuevos")}</option><option value="old">{t("Más antiguos")}</option><option value="name">{t("Usuario A–Z")}</option></select></div>
          {f !== "all" && <input type="hidden" name="f" value={f} />}
          <button className="btn sec sm inline">{t("Buscar")}</button>
        </form>
        <div className="chips" style={{ marginBottom: 14 }}>
          {FILTERS.map(([k, label]) => <Link key={k} href={link({ f: k })} className={`chip${f === k ? " on" : ""}`}>{t(label)}</Link>)}
        </div>
        {(data ?? []).length === 0 ? <p className="t14 mut">{t("Nadie coincide con la búsqueda.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Jugador")}</th><th>{t("Lugar")}</th><th>{t("Rango")}</th><th className="num">{t("Partidos")}</th><th className="num">{t("Fair play")}</th><th>{t("Estado")}</th><th className="num">{t("Se unió")}</th></tr></thead>
            <tbody>
              {data!.map((p) => {
                const s = p.player_stats;
                const tier = tierFor(s?.level ?? 1, !!s?.platinum);
                const susp = s?.suspended_until && s.suspended_until > now;
                return (
                  <tr key={p.id}>
                    <td><Link href={`/admin/players/${p.id}`}><span className="b">{p.display_name}</span> <span className="mut">@{p.handle}</span></Link></td>
                    <td className="mut">{[p.area, p.state, p.country].filter(Boolean).join(", ")}</td>
                    <td>{TIERS[tier].name} · {t("Nivel {n}", { n: s?.level ?? 1 })}</td>
                    <td className="num">{s?.games ?? 0}</td>
                    <td className="num">{s?.fair_play ?? 100}%</td>
                    <td><div className="chips">
                      {susp && <span className="tag bad">{t("Suspendido")}</span>}
                      {s?.verified && <span className="tag ok">{t("Verificado")}</span>}
                      {p.is_minor && <span className="tag">{t("Menor")}</span>}
                    </div></td>
                    <td className="num mut">{ago(p.created_at, t)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
        {total > PAGE && (
          <div className="row g8" style={{ marginTop: 14, justifyContent: "space-between" }}>
            {page > 0 ? <Link className="btn sec sm inline" href={link({ p: page - 1 })}>{t("Anteriores")}</Link> : <span />}
            <span className="t13 mut">{t("Página {a} de {b}", { a: page + 1, b: Math.ceil(total / PAGE) })}</span>
            {(page + 1) * PAGE < total ? <Link className="btn sec sm inline" href={link({ p: page + 1 })}>{t("Siguientes")}</Link> : <span />}
          </div>
        )}
      </CBox>
    </>
  );
}
