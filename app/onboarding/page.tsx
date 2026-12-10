import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Bg } from "@/components/ui";
import { onboardFlow } from "@/app/actions/auth";
import { getMe, getSession } from "@/lib/me";
import { TeamPicker } from "@/components/TeamPicker";
import { teamGroups } from "@/lib/teams";
import { db } from "@/lib/supabase/server";
import { REGION } from "@/lib/region";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { authProviders } from "@/lib/auth-providers";
import { REF_COOKIE } from "@/lib/invite";

/** New players: phone verified first, then one question per screen, then the tutorial. */
export default async function Onboarding() {
  const user = await getSession();
  if (!user) redirect("/welcome");
  if (!user.phone_confirmed_at && (await authProviders()).phone) redirect("/verify-phone");
  if (await getMe()) redirect("/feed");
  // Apple, Google and Facebook share the player's name; prefill it
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const name = (meta?.full_name ?? meta?.name ?? "").slice(0, 40);
  const groups = await teamGroups(await db());
  const home = groups.national.find((g) => g.country === REGION.code)?.id;
  const ref = (await cookies()).get(REF_COOKIE)?.value;
  return (
    <div className="app t-graphite">
      <Bg plate="tunnel" />
      <main className="page bare">
        <OnboardingFlow userId={user.id} name={name} action={onboardFlow} areaLabel={REGION.areaLabel} invitedBy={ref}
          teams={<TeamPicker groups={groups} national={home} />} />
      </main>
    </div>
  );
}
