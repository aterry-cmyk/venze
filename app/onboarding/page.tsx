import { redirect } from "next/navigation";
import { BT, Bg } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { onboard } from "@/app/actions/auth";
import { getMe, getSession } from "@/lib/me";

const seg = (name: string, options: [string, string][], def: string) => (
  <div className="seg">
    {options.map(([v, l]) => (
      <label key={v}><input type="radio" name={name} value={v} defaultChecked={v === def} /><span>{l}</span></label>
    ))}
  </div>
);

export default async function Onboarding() {
  const user = await getSession();
  if (!user) redirect("/welcome");
  // Google and Apple share the player's name; prefill it
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const name = (meta?.full_name ?? meta?.name ?? "").slice(0, 40);
  if (await getMe()) redirect("/play");
  return (
    <div className="app t-fire">
      <Bg plate="tunnel" />
      <main className="page bare">
        <BT size={44}>YOUR GAME</BT>
        <p className="mut t14 mt8">This sets up your player card and the games we show you.</p>
        <Form action={onboard} className="stack mt16">
          <div className="field"><label htmlFor="name">Name</label><input className="input" id="name" name="name" maxLength={40} autoComplete="name" defaultValue={name} required /></div>
          <div className="field"><label htmlFor="handle">Username</label><input className="input" id="handle" name="handle" pattern="[a-zA-Z0-9_.]{3,20}" placeholder="e.g. kairo.10" autoCapitalize="none" required /></div>
          <div className="field"><label>Position</label>{seg("position", [["GK", "GK"], ["DF", "DF"], ["MF", "MF"], ["FW", "FW"]], "MF")}</div>
          <div className="field"><label>Strong foot</label>{seg("foot", [["left", "Left"], ["right", "Right"], ["both", "Both"]], "right")}</div>
          <div className="field"><label htmlFor="area">Where you play</label><input className="input" id="area" name="area" maxLength={60} placeholder="City or neighbourhood" />
            <span className="t12 mut2">We never share your exact location. Check-in only checks you&apos;re at the court.</span></div>
          <div className="field"><label htmlFor="birth">Date of birth</label><input className="input" id="birth" name="birth" type="date" required />
            <span className="t12 mut2">Under 16: your profile and clips stay inside your crew. You need to be 13+.</span></div>
          <Submit pending="Saving…">Let&apos;s play</Submit>
        </Form>
      </main>
    </div>
  );
}
