import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Tile, Top } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { modeName } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { getT } from "@/lib/i18n/server";

export default async function Championships() {
  const me = await requireMe();
  const supabase = await db();
  const tr = await getT();
  const { data } = must(await supabase.from("tournaments").select("id,name,mode,format,size,status,starts_on,official,prize,kickoff_at,tournament_entries(count),courts(name)").neq("mode", "league").order("official", { ascending: false }).order("starts_on", { ascending: false }).limit(40), "tournaments");
  const official = (data ?? []).filter((t) => t.official);
  const rest = (data ?? []).filter((t) => !t.official);
  const statusName = (s: string) => s === "registration" ? tr("Abierto") : s === "bracket" ? tr("En vivo") : tr("Terminado");
  return (
    <Screen>
      <Top title={tr("TORNEOS")} back="/play" right={me.crew?.role === "captain" ? <Link href="/championships/new" className="iconbtn glass dark" aria-label={tr("Nuevo")}><Icon name="plus" /></Link> : undefined} />
      <p className="t14 mut mb16">{tr("Torneos por llaves. El capitán inscribe al equipo; el que gana avanza hasta que uno levanta la copa.")}</p>
      {official.length > 0 && <div className="sec">{tr("Eventos oficiales de Venze")}</div>}
      <div className="stack">
        {official.map((t) => (
          <Tile key={t.id} href={`/championships/${t.id}`} title={t.name} prop="trophy" ghost="VENZE" h={150}
            sub={`${t.prize ?? tr("Oficial")} · ${tr("{n}/{size} equipos", { n: t.tournament_entries?.[0]?.count ?? 0, size: t.size })} · ${statusName(t.status)}`} />
        ))}
      </div>
      {rest.length === 0 ? official.length > 0 ? null : <Empty prop="trophy">{tr("Aún no hay torneos.")}{me.crew?.role === "captain" ? ` ${tr("Crea uno para tu zona.")}` : ` ${tr("Los capitanes pueden crear uno.")}`}</Empty> : (
        <>{official.length > 0 && <div className="sec">{tr("Torneos de equipos")}</div>}<div className="card list mt16">
          {rest.map((t) => (
            <Link key={t.id} href={`/championships/${t.id}`} className="li">
              <Icon name="trophy" />
              <div className="grow"><div className="b t15 ell">{t.name}</div><div className="t12 mut">{tr(modeName(t.mode))} · {t.format} · {tr("{n}/{size} equipos", { n: t.tournament_entries?.[0]?.count ?? 0, size: t.size })} · {t.courts?.name ?? ""}</div></div>
              <span className={`pill ${t.status === "registration" ? "acc" : ""}`}>{statusName(t.status)}</span>
            </Link>
          ))}
        </div></>
      )}
    </Screen>
  );
}
