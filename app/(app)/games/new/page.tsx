import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { OrganizeCourt } from "@/components/OrganizeCourt";
import { TzField } from "@/components/LocalTime";
import { Icon } from "@/components/Icon";
import { createGame } from "@/app/actions/game";
import { Screen } from "@/components/motion/Screen";
import { isDistrict } from "@/lib/districts";
import { must } from "@/lib/must";
import { REGION } from "@/lib/region";
import { getT } from "@/lib/i18n/server";

const PLAYERS: Record<string, number> = { "5v5": 10, "7v7": 14, "3v3": 6, "11v11": 22, "1v1": 2, training: 0 };

/** Organizar: one screen to set up a game and share it. */
export default async function NewGame({ searchParams }: { searchParams: Promise<{ court?: string; away?: string; mode?: string }> }) {
  const q = await searchParams;
  const me = await requireMe();
  const supabase = await db();
  const t = await getT();
  const [courts, crews] = await Promise.all([
    supabase.from("courts").select("id,name,district,kind,price_hour").order("district").order("name").limit(500),
    me.crew?.role === "captain" ? supabase.from("crews").select("id,name").is("event_id", null).neq("id", me.crew.id).eq("youth", me.crew.youth).order("name").limit(200) : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
  ]);
  must(courts, "courts");
  return (
    <Screen>
      <Top title={t("Crear un partido")} back="/nearby?tab=games" plain center />
      <div className="phero">
        <img src="/photos/rooftop.jpg" alt="" />
        <div className="phero-t">{t("Crea tu")}<br />{t("partido")}</div>
        <p>{t("Encuentra jugadores. Arma el partido.")}</p>
      </div>
      <Form action={createGame} className="stack mt12">
        <OrganizeCourt courts={courts.data ?? []} selected={q.court} myDistrict={isDistrict(me.profile.area) ? me.profile.area : ""} players={PLAYERS} startMode={q.mode} />
        <TzField />
        <div className="rows">
          <label className="rowi" htmlFor="pay_to">
            <Icon name="wallet" />
            <span className="rv"><small>{t("Cómo te pagan (opcional)")}</small><input className="rv-in" id="pay_to" name="pay_to" maxLength={60} placeholder={t(REGION.payApps)} /></span>
            <span />
          </label>
          <label className="rowi" htmlFor="notes">
            <Icon name="note" />
            <span className="rv"><small>{t("Notas")}</small><input className="rv-in" id="notes" name="notes" maxLength={200} placeholder={t("Traer chaleco oscuro · llegar 10 min antes")} /></span>
            <span />
          </label>
        </div>
        <p className="t12 mut2">{t("Solo lo ven los jugadores apuntados. Venze no cobra ni toca el dinero.")}</p>
        {me.crew?.role === "captain" && (
          <details className="card pad">
            <summary className="b t14">{t("Jugar como {x} (opcional)", { x: me.crew.name })}</summary>
            <div className="stack mt12">
              <label className="row g8 t14"><input type="checkbox" name="crew" value="1" defaultChecked={!!q.away} className="check" /> {t("Es un partido de mi equipo")}</label>
              <div className="field"><label htmlFor="away">{t("Retar a un equipo")}</label>
                <select className="input" id="away" name="away" defaultValue={q.away ?? ""}>
                  <option value="">{t("Abierto a cualquiera")}</option>
                  {(crews.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></div>
            </div>
          </details>
        )}
        <p className="t12 mut">{t("Al final, los que hicieron check-in votan quién ganó y el MVP. Cuenta lo que decide la mayoría.")}</p>
        <div className="cta-dock"><Submit pending={t("Creando…")}>{t("Crear partido")}</Submit></div>
      </Form>
    </Screen>
  );
}
