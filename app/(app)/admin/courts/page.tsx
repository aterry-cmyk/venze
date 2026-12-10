import { redirect } from "next/navigation";
import Link from "@/components/motion/Go";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Empty, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { Screen } from "@/components/motion/Screen";
import { saveCourt } from "@/app/actions/staff";
import { DISTRICTS, isDistrict } from "@/lib/districts";
import { findCourts, type Lead } from "@/lib/places";
import type { Row } from "@/lib/database.types";
import { REGION, currencySign } from "@/lib/region";

const SIZES: [string, string][] = [["5v5", "5 vs 5"], ["7v7", "7 vs 7"], ["11v11", "11 vs 11"]];

/** Staff: confirm courts players added, correct them, and find new ones by district. */
export default async function StaffCourts({ searchParams }: { searchParams: Promise<{ edit?: string; find?: string }> }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  const q = await searchParams;
  const supabase = await db();
  const [pending, one] = await Promise.all([
    supabase.from("courts").select("*").eq("verified", false).order("created_at", { ascending: false }).limit(40),
    q.edit ? supabase.from("courts").select("*").eq("id", q.edit).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const key = process.env.GOOGLE_MAPS_API_KEY;
  let leads: Lead[] = [], findError = "";
  if (q.find && isDistrict(q.find) && key) {
    try {
      const found = await findCourts(q.find, key);
      const known = new Set(((await supabase.from("courts").select("place_id").in("place_id", found.map((l) => l.placeId))).data ?? []).map((c) => c.place_id));
      leads = found.filter((l) => !known.has(l.placeId));
    } catch (e) { console.error("court finder failed:", e); findError = "La búsqueda de Google falló. Revisa la clave y la facturación de Google Maps."; }
  }
  return (
    <Screen>
      <Top title="CANCHAS" back="/admin" />
      {one.data && <><div className="sec">Editar</div><CourtForm c={one.data} /></>}

      <div className="sec">Buscar canchas por zona</div>
      {!key ? (
        <p className="t13 mut">Para buscar en Google Maps falta la clave <code>GOOGLE_MAPS_API_KEY</code> en Vercel (Places API activada). Mientras tanto, agrega canchas a mano o confirma las que suben los jugadores.</p>
      ) : (
        <form className="row g8">
          <select className="input grow" name="find" defaultValue={q.find ?? ""}>{DISTRICTS.map((d) => <option key={d.name}>{d.name}</option>)}</select>
          <button className="btn sec inline">Buscar</button>
        </form>
      )}
      {findError && <p className="err mt8">{findError}</p>}
      {q.find && key && !findError && (
        <>
          <p className="t12 mut mt8">{leads.length} resultados nuevos en {q.find}. El tipo (pagada/gratis) es una sugerencia: revísalo. Se publican «por confirmar» hasta que verifiques precio y contacto.</p>
          <div className="stack mt8">
            {leads.map((l) => (
              <Form key={l.placeId} action={saveCourt} className="card pad stack">
                <input type="hidden" name="place_id" value={l.placeId} /><input type="hidden" name="lat" value={l.lat} /><input type="hidden" name="lng" value={l.lng} />
                <input type="hidden" name="district" value={q.find} /><input type="hidden" name="address" value={l.address} /><input type="hidden" name="contact" value={l.phone ?? ""} />
                <div className="b t15">{l.name}</div>
                <div className="t12 mut">{l.address}{l.phone ? ` · ${l.phone}` : ""} · sugerencia: {l.kind === "paid" ? "pagada" : "gratis"} ({l.why})</div>
                <input type="hidden" name="name" value={l.name} />
                <div className="seg"><label><input type="radio" name="kind" value="paid" defaultChecked={l.kind === "paid"} /><span>Pagada</span></label><label><input type="radio" name="kind" value="free" defaultChecked={l.kind === "free"} /><span>Gratis</span></label></div>
                <Submit small kind="sec">Publicar</Submit>
              </Form>
            ))}
          </div>
        </>
      )}

      <div className="sec">Por confirmar · {pending.data?.length ?? 0}</div>
      {(pending.data ?? []).length === 0 ? <Empty>Todo confirmado.</Empty> : (
        <div className="card list">
          {pending.data!.map((c) => (
            <Link key={c.id} href={`/admin/courts?edit=${c.id}`} className="li">
              <div className="grow" style={{ minWidth: 0 }}><div className="b t14 ell">{c.name}</div><div className="t12 mut ell">{c.district ?? "Sin zona"} · {c.kind === "paid" ? "pagada" : "gratis"} · {c.source === "player" ? "subida por un jugador" : c.source}</div></div>
              <span className="t13 acc b">Revisar</span>
            </Link>
          ))}
        </div>
      )}
      <div className="sec">Agregar a mano</div>
      <Link href="/courts/new" className="btn sec">Agregar cancha con el mapa</Link>
    </Screen>
  );
}

function CourtForm({ c }: { c: Row<"courts"> }) {
  return (
    <Form action={saveCourt} className="card pad stack">
      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="lat" value={c.lat} /><input type="hidden" name="lng" value={c.lng} />
      <div className="field"><label htmlFor="c-name">Nombre</label><input className="input" id="c-name" name="name" defaultValue={c.name} minLength={3} maxLength={50} required /></div>
      <div className="seg"><label><input type="radio" name="kind" value="paid" defaultChecked={c.kind === "paid"} /><span>Pagada</span></label><label><input type="radio" name="kind" value="free" defaultChecked={c.kind === "free"} /><span>Gratis</span></label></div>
      <div className="grid2">
        <div className="field"><label htmlFor="c-d">{REGION.areaLabel}</label><select className="input" id="c-d" name="district" defaultValue={c.district ?? ""}><option value="">—</option>{DISTRICTS.map((d) => <option key={d.name}>{d.name}</option>)}</select></div>
        <div className="field"><label htmlFor="c-p">{currencySign()} por hora</label><input className="input" id="c-p" name="price" inputMode="decimal" defaultValue={c.price_hour ?? ""} /></div>
      </div>
      <div className="field"><label htmlFor="c-c">WhatsApp / teléfono</label><input className="input" id="c-c" name="contact" defaultValue={c.contact ?? ""} maxLength={40} /></div>
      <div className="field"><label htmlFor="c-a">Dirección</label><input className="input" id="c-a" name="address" defaultValue={c.address ?? ""} maxLength={120} /></div>
      <div className="chips">{SIZES.map(([v, l]) => <label key={v} className="chip"><input type="checkbox" name="sizes" value={v} defaultChecked={c.sizes?.includes(v)} className="check" /> {l}</label>)}</div>
      <input type="hidden" name="surface" value={c.surface} /><input type="hidden" name="lit" value={c.lit ? "1" : "0"} />
      <label className="row g8 t14 b"><input type="checkbox" name="verified" value="1" defaultChecked={c.verified} className="check" /> Confirmé precio y contacto (llamé o escribí)</label>
      <Submit pending="Guardando…">Guardar</Submit>
    </Form>
  );
}
