import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Crest, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { TzField, WhenFields } from "@/components/LocalTime";
import { enterTournament, startTournament } from "@/app/actions/compete";
import { modeName } from "@/lib/tiers";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { EventView } from "./event";
import { getT } from "@/lib/i18n/server";

export default async function Championship({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ crew?: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const tr = await getT();
  const { data: t } = must(await supabase.from("tournaments").select("*, courts(name), winner:crews!tournaments_winner_crew_fkey(name,tag)").eq("id", id).maybeSingle(), "tournaments");
  if (!t) notFound();
  if (t.official && t.slug) {
    const { crew } = await searchParams;
    return <Screen><Top title={tr("EVENTO")} back="/championships" /><EventView t={t} me={me} supabase={supabase} staffCrewTag={crew?.replace(/[^a-z0-9]/gi, "").slice(0, 4)} /></Screen>;
  }
  const [entries, games] = await Promise.all([
    supabase.from("tournament_entries").select("crew_id,crews(name,tag)").eq("tournament_id", id),
    supabase.from("games").select("id,round,slot,status,home_score,away_score,tiebreak,home:crews!games_home_crew_fkey(name,tag),away:crews!games_away_crew_fkey(name,tag)").eq("tournament_id", id).order("round").order("slot"),
  ]);
  const rounds = [...new Set((games.data ?? []).map((g) => g.round ?? 0))];
  const roundName = (r: number) => { const left = (games.data ?? []).filter((g) => g.round === r).length; return left === 1 ? tr("Final") : left === 2 ? tr("Semifinales") : left === 4 ? tr("Cuartos de final") : tr("Ronda {r}", { r }); };
  const entered = (entries.data ?? []).some((e) => e.crew_id === me.crew?.id);
  return (
    <Screen>
      <Top title={tr("TORNEO")} back="/championships" />
      <div className="card tier pad">
        <div className="h fs30">{t.name}</div>
        <div className="t13 mut mt8">{tr(modeName(t.mode))} · {t.format} · {tr("{n} equipos", { n: t.size })} · {t.courts?.name ?? ""} · {tr("desde {d}", { d: t.starts_on })}</div>
        {t.winner && <div className="h gradtext mt12 fs26">🏆 {t.winner.name}</div>}
      </div>
      {t.status === "registration" && (
        <div className="stack mt12">
          {me.crew?.role === "captain" && !entered && <Form action={enterTournament}><input type="hidden" name="t" value={id} /><Submit>{tr("Inscribir a {name}", { name: me.crew.name })}</Submit></Form>}
          {t.created_by === me.id && (
            <Form action={startTournament} className="card pad stack">
              <div className="b t15">{tr("Sortear las llaves")}</div>
              <input type="hidden" name="t" value={id} /><TzField />
              <WhenFields dateLabel={tr("Primer día")} timeLabel={tr("Primer partido")} />
              <p className="t12 mut">{tr("Necesita los {n} equipos. Los partidos van cada hora el primer día.", { n: t.size })}</p>
              <Submit kind="sec">{tr("Empezar torneo")}</Submit>
            </Form>
          )}
        </div>
      )}
      <div className="sec">{tr("Equipos")} · {entries.data?.length ?? 0}/{t.size}</div>
      <div className="grid2">
        {(entries.data ?? []).map((e) => <Link key={e.crew_id} href={`/crews/${e.crew_id}`} className="card pad row g8"><Crest tag={e.crews?.tag ?? "?"} size={32} /><span className="b t14 ell">{e.crews?.name}</span></Link>)}
      </div>
      {rounds.map((r) => (
        <div key={r}>
          <div className="sec">{roundName(r)}</div>
          <div className="card list">
            {(games.data ?? []).filter((g) => g.round === r).map((g) => (
              <Link key={g.id} href={`/games/${g.id}`} className="li">
                <span className="b t14 grow">{g.home?.name ?? tr("Por definir")} <span className="mut2">vs</span> {g.away?.name ?? tr("Por definir")}</span>
                <span className="h fs18">{g.status === "confirmed" ? `${g.home_score}–${g.away_score}${g.tiebreak ? " (p)" : ""}` : "—"}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </Screen>
  );
}
