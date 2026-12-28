import { redirect } from "next/navigation";
import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty } from "@/components/ui";
import { CHead } from "@/components/console/ui";
import { Form, Submit } from "@/components/Form";
import { saveCourt } from "@/app/actions/staff";
import { findPlace } from "@/lib/areas";
import { COUNTRIES, isCountry } from "@/lib/areas/countries";
import { AreaPicker } from "@/components/AreaPicker";
import { findCourts, type Lead } from "@/lib/places";
import type { Row } from "@/lib/database.types";
import { currencySign, regionOf } from "@/lib/region";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n";
import { appKey } from "@/lib/keys";

const SIZES: [string, string][] = [["5v5", "5 vs 5"], ["7v7", "7 vs 7"], ["11v11", "11 vs 11"]];

/** Staff: confirm courts players added, correct them, and find new ones by city or district. */
export default async function StaffCourts({ searchParams }: { searchParams: Promise<{ edit?: string; find?: string; fc?: string; fs?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const q = await searchParams;
  const t = await getT();
  const supabase = await db();
  const [pending, one] = await Promise.all([
    supabase.from("courts").select("*").eq("verified", false).order("created_at", { ascending: false }).limit(40),
    q.edit ? supabase.from("courts").select("*").eq("id", q.edit).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const key = await appKey("GOOGLE_MAPS_API_KEY");
  let leads: Lead[] = [], findError = "";
  const at = findPlace(q.fc, q.fs, q.find);
  if (at && key) {
    try {
      const found = await findCourts(at, COUNTRIES[at.country].name, key);
      const known = new Set(((await supabase.from("courts").select("place_id").in("place_id", found.map((l) => l.placeId))).data ?? []).map((c) => c.place_id));
      leads = found.filter((l) => !known.has(l.placeId));
    } catch (e) { console.error("court finder failed:", e); findError = t("La búsqueda de Google falló. Revisa la clave y la facturación de Google Maps."); }
  }
  return (
    <div className="cnarrow">
      <CHead title={t("Canchas")} sub={t("Confirma las canchas que agregan los jugadores, corrígelas y busca nuevas por ciudad o distrito.")} />
      {one.data && <><div className="sec">{t("Editar")}</div><CourtForm c={one.data} t={t} /></>}

      <div className="sec">{t("Buscar canchas por zona")}</div>
      {!key ? (
        <p className="t13 mut">{t("Para buscar en Google Maps falta la clave")} <code>GOOGLE_MAPS_API_KEY</code> {t("en Vercel (Places API activada). Mientras tanto, agrega canchas a mano o confirma las que suben los jugadores.")}</p>
      ) : (
        <form className="stack">
          <AreaPicker value={at ? { country: at.country, state: at.state, area: at.area } : { country: isCountry(me.profile.country) ? me.profile.country : "PE", state: me.profile.state ?? "", area: me.profile.area ?? "" }}
            names={{ country: "fc", state: "fs", area: "find" }} required />
          <button className="btn sec">{t("Buscar")}</button>
        </form>
      )}
      {findError && <p className="err mt8">{findError}</p>}
      {at && key && !findError && (
        <>
          <p className="t12 mut mt8">{t("{n} resultados nuevos en {d}. El tipo (pagada/gratis) es una sugerencia: revísalo. Se publican «por confirmar» hasta que verifiques precio y contacto.", { n: leads.length, d: at.area })}</p>
          <div className="stack mt8">
            {leads.map((l) => (
              <Form key={l.placeId} action={saveCourt} className="card pad stack">
                <input type="hidden" name="place_id" value={l.placeId} /><input type="hidden" name="lat" value={l.lat} /><input type="hidden" name="lng" value={l.lng} />
                <input type="hidden" name="district" value={at.area} /><input type="hidden" name="country" value={at.country} /><input type="hidden" name="state" value={at.state} /><input type="hidden" name="address" value={l.address} /><input type="hidden" name="contact" value={l.phone ?? ""} />
                <div className="b t15">{l.name}</div>
                <div className="t12 mut">{l.address}{l.phone ? ` · ${l.phone}` : ""} · {t("sugerencia: {x}", { x: t(l.kind === "paid" ? "pagada" : "gratis") })} ({t(l.why)})</div>
                <input type="hidden" name="name" value={l.name} />
                <div className="seg"><label><input type="radio" name="kind" value="paid" defaultChecked={l.kind === "paid"} /><span>{t("Pagada")}</span></label><label><input type="radio" name="kind" value="free" defaultChecked={l.kind === "free"} /><span>{t("Gratis")}</span></label></div>
                <Submit small kind="sec">{t("Publicar")}</Submit>
              </Form>
            ))}
          </div>
        </>
      )}

      <div className="sec">{t("Por confirmar")} · {pending.data?.length ?? 0}</div>
      {(pending.data ?? []).length === 0 ? <Empty prop={false}>{t("Todo confirmado.")}</Empty> : (
        <div className="card list">
          {pending.data!.map((c) => (
            <Link key={c.id} href={`/admin/courts?edit=${c.id}`} className="li">
              <div className="grow" style={{ minWidth: 0 }}><div className="b t14 ell">{c.name}</div><div className="t12 mut ell">{c.district ? `${c.district}${c.country !== "PE" && c.state ? `, ${c.state}` : ""}` : t("Sin zona")} · {t(c.kind === "paid" ? "pagada" : "gratis")} · {c.source === "player" ? t("subida por un jugador") : c.source}</div></div>
              <span className="t13 acc b">{t("Revisar")}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="sec">{t("Agregar a mano")}</div>
      <Link href="/courts/new" className="btn sec">{t("Agregar cancha con el mapa")}</Link>
    </div>
  );
}

function CourtForm({ c, t }: { c: Row<"courts">; t: T }) {
  return (
    <Form action={saveCourt} className="card pad stack">
      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="lat" value={c.lat} /><input type="hidden" name="lng" value={c.lng} />
      <div className="field"><label htmlFor="c-name">{t("Nombre")}</label><input className="input" id="c-name" name="name" defaultValue={c.name} minLength={3} maxLength={50} required /></div>
      <div className="seg"><label><input type="radio" name="kind" value="paid" defaultChecked={c.kind === "paid"} /><span>{t("Pagada")}</span></label><label><input type="radio" name="kind" value="free" defaultChecked={c.kind === "free"} /><span>{t("Gratis")}</span></label></div>
      <div className="field"><label>{t("Dónde está")}</label>
        <AreaPicker value={{ country: isCountry(c.country) ? c.country : "PE", state: c.state ?? "", area: c.district ?? "" }} names={{ country: "country", state: "state", area: "district" }} required /></div>
      <div className="field"><label htmlFor="c-p">{t("{c} por hora", { c: currencySign(regionOf(c.country)) })}</label><input className="input" id="c-p" name="price" inputMode="decimal" defaultValue={c.price_hour ?? ""} /></div>
      <div className="field"><label htmlFor="c-c">{t("WhatsApp / teléfono")}</label><input className="input" id="c-c" name="contact" defaultValue={c.contact ?? ""} maxLength={40} /></div>
      <div className="field"><label htmlFor="c-a">{t("Dirección")}</label><input className="input" id="c-a" name="address" defaultValue={c.address ?? ""} maxLength={120} /></div>
      <div className="chips">{SIZES.map(([v, l]) => <label key={v} className="chip"><input type="checkbox" name="sizes" value={v} defaultChecked={c.sizes?.includes(v)} className="check" /> {l}</label>)}</div>
      <input type="hidden" name="surface" value={c.surface} /><input type="hidden" name="lit" value={c.lit ? "1" : "0"} />
      <label className="row g8 t14 b"><input type="checkbox" name="verified" value="1" defaultChecked={c.verified} className="check" /> {t("Confirmé precio y contacto (llamé o escribí)")}</label>
      <Submit pending={t("Guardando…")}>{t("Guardar")}</Submit>
    </Form>
  );
}
