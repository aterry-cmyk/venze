import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { CourtPicker } from "@/components/CourtPicker";
import { TzField } from "@/components/LocalTime";
import { MODES, effectiveLevel, unlockLabel } from "@/lib/tiers";
import { createGame } from "@/app/actions/game";

export default async function NewGame({ searchParams }: { searchParams: Promise<{ mode?: string; court?: string; away?: string }> }) {
  const q = await searchParams;
  const me = await requireMe();
  const supabase = await db();
  const [courts, crews] = await Promise.all([
    supabase.from("courts").select("id,name").order("created_at", { ascending: false }).limit(60),
    me.crew?.role === "captain" ? supabase.from("crews").select("id,name").neq("id", me.crew.id).eq("youth", me.crew.youth).order("name").limit(200) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const lvl = effectiveLevel(me.stats.level, me.stats.platinum);
  const modes = MODES.filter((m) => m.pickup);
  const def = modes.find((m) => m.id === q.mode && lvl >= m.min)?.id ?? "5v5";
  const today = new Date().toISOString().slice(0, 10);
  return (
    <main className="page">
      <Top title="NEW GAME" back="/play" />
      <Form action={createGame}>
        <div className="field">
          <label>Mode</label>
          <div className="grid3">
            {modes.map((m) => {
              const locked = lvl < m.min;
              return (
                <label key={m.id} className="chip" style={{ justifyContent: "center", height: 44, opacity: locked ? 0.45 : 1, cursor: locked ? "not-allowed" : "pointer" }}>
                  <input type="radio" name="mode" value={m.id} defaultChecked={m.id === def} disabled={locked} style={{ accentColor: "var(--a)" }} />
                  {m.name}{locked && <span className="t12 mut2">· {unlockLabel(m.min)}</span>}
                </label>
              );
            })}
          </div>
        </div>
        <div className="field"><label>Type</label>
          <div className="seg">
            <label><input type="radio" name="ranked" value="1" defaultChecked /><span>Ranked · points</span></label>
            <label><input type="radio" name="ranked" value="0" /><span>Friendly</span></label>
          </div>
        </div>
        <CourtPicker fallback={courts.data ?? []} selected={q.court} />
        <div className="grid2">
          <div className="field"><label htmlFor="date">Day</label><input className="input" id="date" name="date" type="date" min={today} defaultValue={today} required /></div>
          <div className="field"><label htmlFor="time">Kick-off</label><input className="input" id="time" name="time" type="time" defaultValue="20:00" required /></div>
        </div>
        <TzField />
        <div className="grid3">
          <div className="field"><label htmlFor="duration">Minutes</label><input className="input" id="duration" name="duration" type="number" min={15} max={240} defaultValue={60} /></div>
          <div className="field"><label htmlFor="lmin">Min LVL</label><input className="input" id="lmin" name="lmin" type="number" min={0} max={100} defaultValue={Math.max(0, me.stats.level - 15)} /></div>
          <div className="field"><label htmlFor="lmax">Max LVL</label><input className="input" id="lmax" name="lmax" type="number" min={0} max={100} defaultValue={Math.min(100, me.stats.level + 15)} /></div>
        </div>
        {me.crew?.role === "captain" && (
          <div className="card pad stack">
            <label className="row g8 b t15"><input type="checkbox" name="crew" value="1" defaultChecked={!!q.away} style={{ accentColor: "var(--a)", width: 18, height: 18 }} /> Play as {me.crew.name}</label>
            <div className="field"><label htmlFor="away">Challenge a crew (optional)</label>
              <select className="input" id="away" name="away" defaultValue={q.away ?? ""}>
                <option value="">Open to any crew</option>
                {(crews.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        )}
        <div className="field"><label htmlFor="notes">Notes</label><input className="input" id="notes" name="notes" maxLength={200} placeholder="Bring bibs · turf shoes" /></div>
        <p className="t12 mut">Ranked games count once both captains confirm the score (or a neutral scorekeeper agrees with one). Everyone checks in at the court.</p>
        <Submit pending="Creating…">Create game</Submit>
      </Form>
    </main>
  );
}
