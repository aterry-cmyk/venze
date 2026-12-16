import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { staffAction } from "@/app/actions/compete";
import { COUNTRIES, COUNTRY_ORDER, isCountry } from "@/lib/areas/countries";
import { CBox, CHead, GAME_STATUS, ago, daysAgoIso } from "@/components/console/ui";

const FILTERS = [["upcoming", "Próximos"], ["recent", "Últimos 7 días"], ["disputed", "Con reclamo"], ["all", "Todos"]] as const;

/** Console: the games being played, filtered by when, country and paid or free; disputed results get settled here. */
export default async function Games({ searchParams }: { searchParams: Promise<{ f?: string; c?: string; pay?: string }> }) {
  const sp = await searchParams;
  const t = await getT();
  const supabase = await db();
  const f = FILTERS.some(([k]) => k === sp.f) ? sp.f! : "upcoming";
  const c = isCountry(sp.c) ? sp.c : "";
  const pay = sp.pay === "paid" || sp.pay === "free" ? sp.pay : "";
  const now = new Date().toISOString();

  let q = supabase.from("games").select("id,mode,starts_at,status,home_score,away_score,cost_total,country,private,courts(name,district),game_players(count)");
  if (f === "upcoming") q = q.gt("starts_at", now).eq("status", "scheduled").order("starts_at");
  else if (f === "recent") q = q.gt("starts_at", daysAgoIso(7)).lt("starts_at", now).order("starts_at", { ascending: false });
  else if (f === "disputed") q = q.eq("status", "disputed").order("starts_at", { ascending: false });
  else q = q.order("starts_at", { ascending: false });
  if (c) q = q.eq("country", c);
  if (pay === "paid") q = q.gt("cost_total", 0);
  if (pay === "free") q = q.or("cost_total.is.null,cost_total.eq.0");
  const [games, disputes] = await Promise.all([
    q.limit(100),
    supabase.from("disputes").select("id,reason,game_id,created_at,games(id,mode,score_reports(role,home_score,away_score))").is("resolved_at", null).order("created_at").limit(30),
  ]);
  if (games.error) console.error("games list failed:", games.error.code, games.error.message);

  const link = (o: Record<string, string>) => {
    const u = new URLSearchParams(Object.entries({ f, c, pay, ...o }).filter(([, v]) => v !== ""));
    return `/admin/games?${u}`;
  };
  return (
    <>
      <CHead title={t("Partidos")} sub={t("Los partidos de los cinco países. Los reclamos de resultado se resuelven aquí.")} />

      {(disputes.data ?? []).length > 0 && (
        <CBox title={t("Reclamos abiertos ({n})", { n: disputes.data!.length })}>
          <div className="stack">
            {disputes.data!.map((d) => (
              <div key={d.id} className="card pad">
                <div className="row g8" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                  <Link href={`/games/${d.game_id}`} className="b t15">{t("Partido")} · {d.games?.mode}</Link>
                  <span className="t12 mut">{ago(d.created_at, t)}</span>
                </div>
                <div className="t14 mt8">{d.reason}</div>
                <div className="t13 mut mt8">{d.games?.score_reports?.map((r) => `${t(r.role)}: ${r.home_score}–${r.away_score}`).join(" · ")}</div>
                <Form action={staffAction} className="row g8 mt12"><input type="hidden" name="a" value="resolve" /><input type="hidden" name="game" value={d.game_id} />
                  <input className="input" name="home" type="number" min={0} placeholder={t("Local")} aria-label={t("Goles del local")} required style={{ maxWidth: 110 }} />
                  <input className="input" name="away" type="number" min={0} placeholder={t("Visita")} aria-label={t("Goles de la visita")} required style={{ maxWidth: 110 }} />
                  <Submit small>{t("Confirmar resultado")}</Submit></Form>
              </div>
            ))}
          </div>
        </CBox>
      )}

      <CBox>
        <div className="cfilters">
          <div className="chips">{FILTERS.map(([k, label]) => <Link key={k} href={link({ f: k })} className={`chip${f === k ? " on" : ""}`}>{t(label)}</Link>)}</div>
          <div className="chips">
            <Link href={link({ pay: "" })} className={`chip${pay === "" ? " on" : ""}`}>{t("Con y sin pago")}</Link>
            <Link href={link({ pay: "paid" })} className={`chip${pay === "paid" ? " on" : ""}`}>{t("Con pago")}</Link>
            <Link href={link({ pay: "free" })} className={`chip${pay === "free" ? " on" : ""}`}>{t("Sin pago")}</Link>
          </div>
          <div className="chips">
            <Link href={link({ c: "" })} className={`chip${c === "" ? " on" : ""}`}>{t("Todos los países")}</Link>
            {COUNTRY_ORDER.map((k) => <Link key={k} href={link({ c: k })} className={`chip${c === k ? " on" : ""}`}>{k}</Link>)}
          </div>
        </div>
        {(games.data ?? []).length === 0 ? <p className="t14 mut">{t("No hay partidos con estos filtros.")}</p> : (
          <div className="ctable-wrap"><table className="ctable">
            <thead><tr><th>{t("Cuándo")}</th><th>{t("Partido")}</th><th>{t("Cancha")}</th><th>{t("País")}</th><th className="num">{t("Jugadores")}</th><th>{t("Pago")}</th><th>{t("Estado")}</th><th>{t("Resultado")}</th></tr></thead>
            <tbody>{games.data!.map((g) => (
              <tr key={g.id}>
                <td className="mut">{new Date(g.starts_at).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC</td>
                <td><Link href={`/games/${g.id}`}>{g.mode}{g.private ? ` · ${t("privado")}` : ""}</Link></td>
                <td className="mut">{g.courts ? `${g.courts.name}${g.courts.district ? `, ${g.courts.district}` : ""}` : "—"}</td>
                <td>{isCountry(g.country) ? t(COUNTRIES[g.country].name) : g.country}</td>
                <td className="num">{g.game_players?.[0]?.count ?? 0}</td>
                <td>{Number(g.cost_total) > 0 ? <span className="tag ok">{t("Con pago")}</span> : <span className="tag">{t("Sin pago")}</span>}</td>
                <td>{g.status === "disputed" ? <span className="tag bad">{t("Con reclamo")}</span> : t(GAME_STATUS[g.status] ?? g.status)}</td>
                <td>{g.home_score != null ? `${g.home_score}–${g.away_score}` : "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </CBox>
    </>
  );
}
