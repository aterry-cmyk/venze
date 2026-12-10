import type { Team } from "@/lib/teams";
import { getT } from "@/lib/i18n/server";

/** "¿De qué equipo eres?": a club (grouped by league) and a national team. Both optional. */
export async function TeamPicker({ groups, club, national }: { groups: { clubs: { league: string; teams: Team[] }[]; national: Team[] }; club?: string | null; national?: string | null }) {
  const tr = await getT();
  return (
    <div className="grid2">
      <div className="field"><label htmlFor="fav_club">{tr("Tu club")}</label>
        <select className="input" id="fav_club" name="fav_club" defaultValue={club ?? ""}>
          <option value="">{tr("Ninguno")}</option>
          {groups.clubs.map((g) => <optgroup key={g.league} label={tr(g.league)}>{g.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}
        </select></div>
      <div className="field"><label htmlFor="fav_national">{tr("Tu selección")}</label>
        <select className="input" id="fav_national" name="fav_national" defaultValue={national ?? ""}>
          <option value="">{tr("Ninguna")}</option>
          {groups.national.map((t) => <option key={t.id} value={t.id}>{tr(t.name)}</option>)}
        </select></div>
    </div>
  );
}
