import Link from "@/components/motion/Go";
import { Top } from "@/components/ui";
import { NearbyMap } from "@/components/Map";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/motion/Screen";
export default function Nearby() {
  return (
    <Screen>
      <Top title="NEARBY" right={<Link href="/courts/new" className="iconbtn glass dark" aria-label="Add a court"><Icon name="plus" /></Link>} />
      <NearbyMap />
      <Link href="/zones" className="btn sec mt16">Zone control</Link>
    </Screen>
  );
}
