"use client";
import { useRouter } from "next/navigation";
import { AreaPicker, type PickedPlace } from "./AreaPicker";

/** The place filter on Partidos: country → state → city. Each change reloads the page with ?c=&s=&d= (empty = all). */
export function DistrictPicker({ value, base }: { value: Partial<PickedPlace>; base: string }) {
  const router = useRouter();
  const go = (p: Partial<PickedPlace>) => {
    const u = new URL(base, "http://x");
    for (const [k, v] of [["c", p.country], ["s", p.state], ["d", p.area]] as const) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); }
    if (!p.country) u.searchParams.set("c", "all");
    router.push(u.pathname + u.search);
  };
  return <AreaPicker value={value} onChange={go} names={null} allowAll compact />;
}
