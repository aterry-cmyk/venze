import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { Screen } from "@/components/motion/Screen";
import { saveTeam } from "@/app/actions/staff";
import { must } from "@/lib/must";
import type { Row } from "@/lib/database.types";

/** Staff: the team list players pick from, and each team's official YouTube channels. */
export default async function StaffTeams() {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const [teams, counts] = await Promise.all([
    supabase.from("teams").select("*").order("kind").order("sort").order("name"),
    supabase.from("team_videos").select("team_id"),
  ]);
  must(teams, "teams");
  const n = (id: string) => (counts.data ?? []).filter((v) => v.team_id === id).length;
  const ready = !!process.env.YOUTUBE_API_KEY && !!process.env.INGEST_KEY;
  return (
    <Screen>
      <Top title="EQUIPOS" back="/admin" />
      <p className="t14 mut">Vincula cada equipo con su canal oficial de YouTube. Los hinchas ven sus videos en el feed con el reproductor de YouTube; no se descarga nada. Usa solo canales oficiales del club, la liga o la federación.</p>
      {!ready && <p className="err mt12">Falta {!process.env.YOUTUBE_API_KEY ? "YOUTUBE_API_KEY" : "INGEST_KEY"} en Vercel: los videos no se actualizan hasta agregarla.</p>}
      <details className="card pad mt16"><summary className="b t15">Agregar un equipo</summary><div className="mt12"><TeamForm /></div></details>
      <div className="sec">{teams.data?.length ?? 0} equipos</div>
      <div className="stack">
        {teams.data!.map((t) => (
          <details key={t.id} className="card pad">
            <summary className="row g8"><span className="b t15 grow">{t.name}</span>
              <span className="t12 mut">{t.kind === "national" ? "Selección" : t.league ?? ""} · {t.youtube_channels.length ? `${n(t.id)} videos` : "sin canal"}{t.active ? "" : " · oculto"}</span></summary>
            <div className="mt12"><TeamForm t={t} /></div>
          </details>
        ))}
      </div>
    </Screen>
  );
}

function TeamForm({ t }: { t?: Row<"teams"> }) {
  return (
    <Form action={saveTeam} className="stack">
      <div className="grid2">
        <div className="field"><label>ID</label><input className="input" name="id" defaultValue={t?.id} readOnly={!!t} pattern="[a-z0-9-]{2,40}" placeholder="alianza-lima" required /></div>
        <div className="field"><label>Nombre</label><input className="input" name="name" defaultValue={t?.name} maxLength={40} required /></div>
      </div>
      <div className="grid2">
        <div className="field"><label>Tipo</label><select className="input" name="kind" defaultValue={t?.kind ?? "club"}><option value="club">Club</option><option value="national">Selección</option></select></div>
        <div className="field"><label>País (código)</label><input className="input" name="country" defaultValue={t?.country ?? "PE"} pattern="[A-Za-z]{2}" maxLength={2} required /></div>
      </div>
      <div className="grid2">
        <div className="field"><label>Liga / grupo</label><input className="input" name="league" defaultValue={t?.league ?? ""} maxLength={40} placeholder="Perú" /></div>
        <div className="row g8"><div className="field grow"><label>Color 1</label><input className="input" name="color1" type="color" defaultValue={t?.color1 ?? "#B3171C"} /></div>
          <div className="field grow"><label>Color 2</label><input className="input" name="color2" type="color" defaultValue={t?.color2 ?? "#FFFFFF"} /></div></div>
      </div>
      <div className="field"><label>Canales oficiales de YouTube</label>
        <input className="input" name="channels" defaultValue={t?.youtube_channels.join(" ")} placeholder="@canaloficial o https://www.youtube.com/channel/UC…" />
        <small className="t12 mut">Separa varios con espacio. Se guardan como IDs de canal.</small></div>
      <label className="row g8 t14"><input type="checkbox" name="active" value="0" className="check" defaultChecked={t ? !t.active : false} /> Ocultar de la lista</label>
      <Submit small pending="Guardando…">Guardar</Submit>
    </Form>
  );
}
