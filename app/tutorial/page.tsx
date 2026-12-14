import { redirect } from "next/navigation";
import { Bg } from "@/components/ui";
import { Tour } from "@/components/Tour";
import { tourSeen } from "@/app/actions/tour";
import { getSession } from "@/lib/me";
import { safeNext } from "@/lib/safe-next";

/** New players see how Venze works before anything else: right after creating their account,
 *  before the phone check and their profile. Then they carry on to `next`. */
export default async function Tutorial({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!(await getSession())) redirect("/welcome");
  const next = safeNext((await searchParams).next, "/onboarding");
  return (
    <div className="app t-rookie">
      <Bg plate="tunnel" />
      <Tour first onDone={tourSeen} next={next} />
    </div>
  );
}
