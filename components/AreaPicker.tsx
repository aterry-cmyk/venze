"use client";
import { useEffect, useId, useState } from "react";
import { COUNTRIES, COUNTRY_ORDER, isCountry, type CountryCode } from "@/lib/areas/countries";
import { BusyLabel } from "./Form";
import { Icon } from "./Icon";
import { useT } from "./I18n";

export type PickedPlace = { country: CountryCode; state: string; area: string };
type St = { code: string; name: string };

const cache = new Map<string, unknown>();
async function get<T>(url: string): Promise<T> {
  if (cache.has(url)) return cache.get(url) as T;
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const j = (await r.json()) as T;
  cache.set(url, j);
  return j;
}

/**
 * Country → state → city (a district in Lima). Posts `country`, `state` and `area` (or the names given).
 * Long city lists become a search box. "Use my location" asks the phone once; the position is never stored.
 * With `allowAll`, each level can stay empty ("all") — for filters.
 */
export function AreaPicker({ value, onChange, names = { country: "country", state: "state", area: "area" }, required, allowAll, compact }: {
  value: Partial<PickedPlace>; onChange?: (p: Partial<PickedPlace>) => void; names?: { country: string; state: string; area: string } | null;
  required?: boolean; allowAll?: boolean; compact?: boolean;
}) {
  const t = useT();
  const [country, setCountry] = useState<CountryCode | "">(isCountry(value.country) ? value.country : allowAll ? "" : "PE");
  const [state, setState] = useState(value.state ?? "");
  const [area, setArea] = useState(value.area ?? "");
  // lists already fetched, by address: states and cities are read from here, so nothing is reset inside an effect
  const [lists, setLists] = useState<Record<string, St[] | string[]>>({});
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const c = country ? COUNTRIES[country] : null;
  const statesUrl = country ? `/api/areas?c=${country}` : "";
  const citiesUrl = country && state ? `/api/areas?c=${country}&s=${state}` : "";
  const states = (statesUrl && (lists[statesUrl] as St[] | undefined)) || [];
  const cities = (citiesUrl && (lists[citiesUrl] as string[] | undefined)) || [];

  useEffect(() => {
    let live = true;
    if (!statesUrl) return;
    get<{ states: St[] }>(statesUrl).then((j) => live && setLists((l) => ({ ...l, [statesUrl]: j.states }))).catch(() => live && setNote(t("No se pudo cargar la lista. Revisa tu conexión.")));
    return () => { live = false; };
  }, [statesUrl, t]);
  useEffect(() => {
    let live = true;
    if (!citiesUrl) return;
    get<{ cities: string[] }>(citiesUrl).then((j) => live && setLists((l) => ({ ...l, [citiesUrl]: j.cities }))).catch(() => live && setNote(t("No se pudo cargar la lista. Revisa tu conexión.")));
    return () => { live = false; };
  }, [citiesUrl, t]);

  const set = (p: Partial<PickedPlace>) => {
    const next = { country: country || undefined, state, area, ...p } as Partial<PickedPlace>;
    if (p.country !== undefined) { next.state = p.state ?? ""; next.area = p.area ?? ""; }
    else if (p.state !== undefined) next.area = p.area ?? "";
    setCountry((next.country ?? "") as CountryCode | ""); setState(next.state ?? ""); setArea(next.area ?? "");
    onChange?.(next);
  };
  const long = cities.length > 60;
  const listId = `cities-${useId().replace(/:/g, "")}`;
  const validArea = !area || cities.length === 0 || cities.includes(area);

  return (
    <div className={`area-picker stack${compact ? " compact" : ""}`}>
      {names && <><input type="hidden" name={names.country} value={country} /><input type="hidden" name={names.state} value={state} /><input type="hidden" name={names.area} value={validArea ? area : ""} /></>}
      <div className="area-row">
        <select className="input" aria-label={t("País")} value={country} required={required} onChange={(e) => set({ country: e.target.value as CountryCode })}>
          {allowAll && <option value="">{t("Todos los países")}</option>}
          {COUNTRY_ORDER.map((k) => <option key={k} value={k}>{t(COUNTRIES[k].name)}</option>)}
        </select>
        <select className="input" aria-label={c ? t(c.stateLabel) : t("Región")} value={state} required={required} disabled={!country}
          onChange={(e) => set({ state: e.target.value })}>
          <option value="" disabled={!allowAll}>{allowAll ? t("Todas") : c ? t("Elige tu {x}", { x: t(c.stateLabel).toLowerCase() }) : ""}</option>
          {states.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
      </div>
      {long ? (
        <>
          <input className="input" list={listId} aria-label={c ? t(c.areaLabel) : ""} value={area} required={required} disabled={!state}
            placeholder={c ? t("Escribe tu {x}", { x: t(c.areaLabel).toLowerCase() }) : ""}
            onChange={(e) => { setArea(e.target.value); if (cities.includes(e.target.value)) onChange?.({ country: country || undefined, state, area: e.target.value }); }}
            onInput={(e) => (e.target as HTMLInputElement).setCustomValidity("")}
            onBlur={(e) => e.target.setCustomValidity(validArea ? "" : t("Elige un lugar de la lista."))} />
          <datalist id={listId}>{cities.map((x) => <option key={x} value={x} />)}</datalist>
        </>
      ) : (
        <select className="input" aria-label={c ? t(c.areaLabel) : ""} value={area} required={required} disabled={!state} onChange={(e) => set({ area: e.target.value })}>
          <option value="" disabled={!allowAll}>{allowAll ? t("Todas las zonas") : c ? t("Elige tu {x}", { x: t(c.areaLabel).toLowerCase() }) : ""}</option>
          {cities.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      )}
      <button type="button" className="btn sec sm" disabled={locating} aria-busy={locating || undefined} onClick={() => {
        if (!navigator.geolocation) return setNote(t("Este celular no comparte ubicación."));
        setLocating(true); setNote("");
        navigator.geolocation.getCurrentPosition(async (p) => {
          try {
            const j = await get<{ place: PickedPlace | null }>(`/api/areas?lat=${p.coords.latitude.toFixed(4)}&lng=${p.coords.longitude.toFixed(4)}`);
            if (j.place) set({ country: j.place.country, state: j.place.state, area: j.place.area });
            else setNote(t("Venze todavía no está en tu zona. Elige el lugar más cercano."));
          } catch { setNote(t("No se pudo cargar la lista. Revisa tu conexión.")); }
          setLocating(false);
        }, () => { setLocating(false); setNote(t("Permite la ubicación o elige tu zona.")); }, { timeout: 10000, maximumAge: 300000 });
      }}><BusyLabel busy={locating} text={t("Buscando…")}><Icon name="locate" size={18} /> {t("Usar mi ubicación")}</BusyLabel></button>
      {note && <p className="t12 mut">{note}</p>}
    </div>
  );
}
