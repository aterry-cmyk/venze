import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { NewPost } from "@/components/NewPost";
import { Screen } from "@/components/motion/Screen";
export default async function NewPostPage() {
  const me = await requireMe();
  const supabase = await db();
  const { data } = await supabase.from("courts").select("id,name").order("name").limit(200);
  return (
    <Screen>
      <Top title="NEW CLIP" back="/feed" />
      <NewPost userId={me.id} minor={me.profile.is_minor} courts={data ?? []} />
    </Screen>
  );
}
