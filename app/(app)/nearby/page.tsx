import Link from "next/link";
import { Top } from "@/components/ui";
import { NearbyMap } from "@/components/Map";
import { Icon } from "@/components/Icon";
export default function Nearby() {
  return (
    <main className="page">
      <Top title="NEARBY" right={<Link href="/courts/new" className="iconbtn glass dark" aria-label="Add a court"><Icon name="plus" /></Link>} />
      <NearbyMap />
      <Link href="/zones" className="btn sec mt16">Zone control</Link>
    </main>
  );
}
