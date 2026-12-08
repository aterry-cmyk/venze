import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { createCrew } from "@/app/actions/crew";
import { requireMe } from "@/lib/me";
import { Screen } from "@/components/motion/Screen";
export default async function NewCrew() {
  const me = await requireMe();
  return (
    <Screen>
      <Top title="NEW CREW" back="/crew" />
      <Form action={createCrew}>
        <div className="field"><label htmlFor="name">Crew name</label><input className="input" id="name" name="name" minLength={3} maxLength={30} placeholder="Night Shift" required /></div>
        <div className="field"><label htmlFor="tag">Tag (2–3 letters)</label><input className="input" id="tag" name="tag" pattern="[A-Za-z0-9]{2,3}" maxLength={3} placeholder="NS" style={{ textTransform: "uppercase" }} required /></div>
        <div className="field"><label htmlFor="area">Home area</label><input className="input" id="area" name="area" maxLength={60} placeholder="Riverside" /></div>
        <div className="field"><label>Who can join</label>
          <div className="seg"><label><input type="radio" name="open" value="1" defaultChecked /><span>Anyone can ask</span></label><label><input type="radio" name="open" value="0" /><span>Invite only</span></label></div></div>
        {me.profile.is_minor && <p className="t13 mut">This will be a youth crew: players under 16 only.</p>}
        <Submit pending="Creating…">Create crew</Submit>
      </Form>
    </Screen>
  );
}
