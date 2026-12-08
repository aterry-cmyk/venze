import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { updateProfile } from "@/app/actions/social";
import { AvatarUpload } from "@/components/AvatarUpload";
import { Screen } from "@/components/motion/Screen";

export default async function EditMe() {
  const me = await requireMe();
  const p = me.profile;
  return (
    <Screen>
      <Top title="SETTINGS" back="/me" />
      <AvatarUpload userId={me.id} has={!!p.avatar_path} />
      <div className="mt16" />
      <Form action={updateProfile}>
        <div className="field"><label htmlFor="name">Name</label><input className="input" id="name" name="name" defaultValue={p.display_name} maxLength={40} required /></div>
        <div className="field"><label htmlFor="position">Position</label><select className="input" id="position" name="position" defaultValue={p.position ?? ""}><option value="GK">Goalkeeper</option><option value="DF">Defender</option><option value="MF">Midfielder</option><option value="FW">Forward</option></select></div>
        <div className="field"><label htmlFor="foot">Strong foot</label><select className="input" id="foot" name="foot" defaultValue={p.foot ?? ""}><option value="left">Left</option><option value="right">Right</option><option value="both">Both</option></select></div>
        <div className="field"><label htmlFor="area">Where you play</label><input className="input" id="area" name="area" defaultValue={p.area ?? ""} maxLength={60} /></div>
        <div className="field"><label htmlFor="bio">Bio</label><textarea className="input" id="bio" name="bio" defaultValue={p.bio ?? ""} maxLength={160} /></div>
        <Submit pending="Saving…">Save</Submit>
      </Form>
      <p className="t12 mut mt16">Username @{p.handle} · {me.email}</p>
      <form action="/auth/signout" method="post" className="mt16"><button className="btn sec">Sign out</button></form>
    </Screen>
  );
}
