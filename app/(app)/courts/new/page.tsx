import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { PinMap } from "@/components/Map";
import { addCourt } from "@/app/actions/crew";
import { Screen } from "@/components/motion/Screen";
export default function NewCourt() {
  return (
    <Screen>
      <Top title="ADD COURT" back="/nearby" />
      <Form action={addCourt}>
        <PinMap />
        <div className="field"><label htmlFor="name">Court name</label><input className="input" id="name" name="name" minLength={3} maxLength={50} placeholder="Riverside Cage" required /></div>
        <div className="field"><label htmlFor="surface">Surface</label>
          <select className="input" id="surface" name="surface" defaultValue="turf">
            {["turf", "grass", "concrete", "futsal", "sand", "indoor"].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select></div>
        <label className="row g8 t15 b"><input type="checkbox" name="lit" value="1" style={{ accentColor: "var(--a)", width: 18, height: 18 }} /> Has lights for night games</label>
        <Submit pending="Adding…">Add court</Submit>
      </Form>
    </Screen>
  );
}
