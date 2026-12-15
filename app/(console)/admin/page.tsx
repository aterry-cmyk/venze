import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { COUNTRIES, COUNTRY_ORDER } from "@/lib/areas/countries";
import { AUDIT_VERBS, auditRows } from "@/lib/console";
import { CBox, CHead, Kpi, ago } from "@/components/console/ui";

type Overview = {
  players: number; players_7d: number; players_30d: number; minors: number; verified: number; suspended: number;
  games_upcoming: number; games_7d: number; games_paid_30d: number; games_free_30d: number;
  courts: number; crews: number; posts_7d: number; reports_open: number; held_open: number; disputes_open: number;
  by_country: { country: string; players: number; games_30d: number; courts: number; crews: number }[];
  signups: { day: string; n: number }[];
};

/** Console home: how Venze is doing, and what needs someone today. */
export default async function ConsoleHome() {
  const supabase = await db();
  const t = await getT();
  const [{ data, error }, audit] = await Promise.all([supabase.rpc("staff_overview"), auditRows(supabase, 8)]);
  if (error || !data) {
    console.error("staff_overview failed:", error?.code, error?.message);
    return <><CHead title={t("Resumen")} /><p className="err">{t("No se pudo cargar el resumen. Intenta de nuevo.")}</p></>;
  }
  const o = data as unknown as Overview;
  const max = Math.max(1, ...o.signups.map((s) => s.n));
  const todo = o.reports_open + o.held_open + o.disputes_open;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <CHead title={t("Resumen")} sub={t("Cómo va Venze en los cinco países, y lo que necesita a alguien hoy.")} />

      <div className="kpis">
        <Kpi label={t("Jugadores")} value={o.players} note={t("+{n} esta semana", { n: o.players_7d })} href="/admin/players" />
        <Kpi label={t("Partidos próximos")} value={o.games_upcoming} note={t("{n} jugados en 7 días", { n: o.games_7d })} href="/admin/games" />
        <Kpi label={t("Por revisar")} value={todo} note={t("{r} reportes · {h} de la IA · {d} reclamos", { r: o.reports_open, h: o.held_open, d: o.disputes_open })}
          href={o.disputes_open && !o.reports_open && !o.held_open ? "/admin/games?f=disputed" : "/admin/moderation"} tone={todo ? "warn" : undefined} />
        <Kpi label={t("Equipos")} value={o.crews} note={t("{n} canchas", { n: o.courts })} href="/admin/courts" />
        <Kpi label={t("Videos")} value={o.posts_7d} note={t("subidos en 7 días")} href="/admin/feed" />
        <Kpi label={t("Suspendidos")} value={o.suspended} note={t("{v} verificados · {m} menores", { v: o.verified, m: o.minors })} href="/admin/players?f=suspended" />
      </div>

      <div className="cgrid">
        <CBox title={t("Registros, últimos 30 días")} right={<span className="t13 mut">{t("{n} nuevos", { n: o.players_30d })}</span>}>
          <div className="bars" role="img" aria-label={t("Registros por día, últimos 30 días: {n} en total", { n: o.players_30d })}>
            {o.signups.map((s) => (
              <span key={s.day} className={`bar${s.n ? "" : " zero"}`} style={{ height: `${Math.round((s.n / max) * 100)}%` }} title={`${day(s.day)}: ${s.n}`} />
            ))}
          </div>
          <div className="bars-axis"><span>{day(o.signups[0].day)}</span><span>{t("máx. {n} en un día", { n: max })}</span><span>{day(o.signups[o.signups.length - 1].day)}</span></div>
        </CBox>

        <CBox title={t("Partidos, últimos 30 días")}>
          <div className="kpis" style={{ marginBottom: 0 }}>
            <Kpi label={t("Con pago")} value={o.games_paid_30d} href="/admin/games?pay=paid&f=all" />
            <Kpi label={t("Sin pago")} value={o.games_free_30d} href="/admin/games?pay=free&f=all" />
          </div>
        </CBox>
      </div>

      <CBox title={t("Por país")}>
        <div className="ctable-wrap"><table className="ctable">
          <thead><tr><th>{t("País")}</th><th className="num">{t("Jugadores")}</th><th className="num">{t("Partidos (30 días)")}</th><th className="num">{t("Canchas")}</th><th className="num">{t("Equipos")}</th></tr></thead>
          <tbody>
            {COUNTRY_ORDER.map((c) => {
              const r = o.by_country.find((x) => x.country === c);
              return (
                <tr key={c}>
                  <td><Link href={`/admin/players?c=${c}`}>{t(COUNTRIES[c].name)}</Link></td>
                  <td className="num">{r?.players ?? 0}</td><td className="num">{r?.games_30d ?? 0}</td><td className="num">{r?.courts ?? 0}</td><td className="num">{r?.crews ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </CBox>

      <CBox title={t("Últimas acciones del equipo")} right={<Link href="/admin/settings#audit" className="t13 cback">{t("Ver todo")}</Link>}>
        {audit.length === 0 ? <p className="t14 mut">{t("Todavía no hay acciones registradas.")}</p> : (
          <div className="ctable-wrap"><table className="ctable"><tbody>
            {audit.map((a) => (
              <tr key={a.id}>
                <td>@{a.actorHandle ?? "?"} {t(AUDIT_VERBS[a.action] ?? a.action)} {a.targetHandle ? `@${a.targetHandle}` : ""}{a.detail ? <span className="mut"> · {a.detail}</span> : null}</td>
                <td className="num mut">{ago(a.created_at, t)}</td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </CBox>
    </>
  );
}
