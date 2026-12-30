import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { CHead } from "@/components/console/ui";
import { Form, Submit } from "@/components/Form";
import { saveTeam } from "@/app/actions/staff";
import { must } from "@/lib/must";
import type { Row } from "@/lib/database.types";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n";
import { appKey } from "@/lib/keys";

/** Staff: the team list players pick from, and each team's official YouTube channels. */
export default async function StaffTeams() {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const supabase = await db();
  const t = await getT();
  const [teams, counts] = await Promise.all([
    supabase.from("teams").select("*").order("kind").order("sort").order("name"),
    supabase.from("team_videos").select("team_id,source"),
  ]);
  must(teams, "teams");
  const n = (id: string, source: string) => (counts.data ?? []).filter((v) => v.team_id === id && v.source === source).length;
  const [yt, ig] = await Promise.all([appKey("YOUTUBE_API_KEY"), appKey("META_ACCESS_TOKEN")]);
  const ready = !!yt && !!process.env.INGEST_KEY;
  return (
    <div className="cnarrow">
      <CHead title={t("Clubes")} sub={t("Los clubes y selecciones que eligen los jugadores, con sus canales oficiales de YouTube e Instagram.")} />
      <p className="t14 mut">{t("Vincula cada equipo con su canal oficial de YouTube. Los hinchas ven sus videos en el feed con el reproductor de YouTube; no se descarga nada. Usa solo canales oficiales del club, la liga o la federación.")}</p>
      {!ig && <p className="t13 mut mt8">{t("Instagram no está conectado: los Reels llegan cuando lo conectes en Ajustes → Instagram.")} <a href="/admin/settings#instagram">{t("Conectar")}</a></p>}
      {!ready && <p className="err mt12">{!yt ? t("Falta la clave de YouTube: pégala en Ajustes → Integraciones.") : t("Falta {k} en Vercel: los videos no se actualizan hasta agregarla.", { k: "INGEST_KEY" })}</p>}
      <details className="card pad mt16"><summary className="b t15">{t("Agregar un equipo")}</summary><div className="mt12"><TeamForm t={t} /></div></details>
      <div className="sec">{t("{n} equipos", { n: teams.data?.length ?? 0 })}</div>
      <div className="stack">
        {teams.data!.map((tm) => (
          <details key={tm.id} className="card pad">
            <summary className="row g8"><span className="b t15 grow">{tm.name}</span>
              <span className="t12 mut">{tm.kind === "national" ? t("Selección") : tm.league ?? ""} · {tm.youtube_channels.length ? t("{n} videos", { n: n(tm.id, "youtube") }) : t("sin canal")}{tm.instagram ? ` · ${t("{n} Reels", { n: n(tm.id, "instagram") })}` : ""}{tm.active ? "" : ` · ${t("oculto")}`}</span></summary>
            <div className="mt12"><TeamForm tm={tm} t={t} /></div>
          </details>
        ))}
      </div>
    </div>
  );
}

function TeamForm({ tm, t }: { tm?: Row<"teams">; t: T }) {
  return (
    <Form action={saveTeam} className="stack">
      <div className="grid2">
        <div className="field"><label>ID</label><input className="input" name="id" defaultValue={tm?.id} readOnly={!!tm} pattern="[a-z0-9-]{2,40}" placeholder="alianza-lima" required /></div>
        <div className="field"><label>{t("Nombre")}</label><input className="input" name="name" defaultValue={tm?.name} maxLength={40} required /></div>
      </div>
      <div className="grid2">
        <div className="field"><label>{t("Tipo")}</label><select className="input" name="kind" defaultValue={tm?.kind ?? "club"}><option value="club">{t("Club")}</option><option value="national">{t("Selección")}</option></select></div>
        <div className="field"><label>{t("País (código)")}</label><input className="input" name="country" defaultValue={tm?.country ?? "PE"} pattern="[A-Za-z]{2}" maxLength={2} required /></div>
      </div>
      <div className="grid2">
        <div className="field"><label>{t("Liga / grupo")}</label><input className="input" name="league" defaultValue={tm?.league ?? ""} maxLength={40} placeholder={t("Perú")} /></div>
        <div className="row g8"><div className="field grow"><label>{t("Color 1")}</label><input className="input" name="color1" type="color" defaultValue={tm?.color1 ?? "#B3171C"} /></div>
          <div className="field grow"><label>{t("Color 2")}</label><input className="input" name="color2" type="color" defaultValue={tm?.color2 ?? "#FFFFFF"} /></div></div>
      </div>
      <div className="field"><label>{t("Canales oficiales de YouTube")}</label>
        <input className="input" name="channels" defaultValue={tm?.youtube_channels.join(" ")} placeholder={t("@canaloficial o https://www.youtube.com/channel/UC…")} />
        <small className="t12 mut">{t("Separa varios con espacio. Se guardan como IDs de canal.")}</small></div>
      <div className="field"><label>{t("Instagram oficial")}</label>
        <input className="input" name="instagram" defaultValue={tm?.instagram ? `@${tm.instagram}` : ""} placeholder="@cluboficial" maxLength={80} />
        <small className="t12 mut">{t("Su cuenta oficial (profesional). Sus Reels públicos aparecen en el feed de sus hinchas.")}</small></div>
      <label className="row g8 t14"><input type="checkbox" name="active" value="0" className="check" defaultChecked={tm ? !tm.active : false} /> {t("Ocultar de la lista")}</label>
      <Submit small pending={t("Guardando…")}>{t("Guardar")}</Submit>
    </Form>
  );
}
