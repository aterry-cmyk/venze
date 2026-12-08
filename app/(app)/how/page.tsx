import { Tour } from "@/components/Tour";
import { tourSeen } from "@/app/actions/tour";

export default async function How({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const { first } = await searchParams;
  return <Tour first={first === "1"} onDone={tourSeen} />;
}
