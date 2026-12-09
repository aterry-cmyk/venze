import { REGION } from "@/lib/region";
/** The region's areas as <option>s, grouped (Lima / Callao for Peru). */
export function AreaOptions() {
  return <>{REGION.groups.map((g) => <optgroup key={g.label} label={g.label}>{g.areas.map((d) => <option key={d.name}>{d.name}</option>)}</optgroup>)}</>;
}
