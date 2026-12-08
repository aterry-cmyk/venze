import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { Top } from "@/components/ui";
import { NewPost } from "@/components/NewPost";
export default async function NewPostPage() {
  const me = await requireMe();
  const supabase = await db();
  const { data } = await supabase.from("courts").select("id,name").order("name").limit(200);
  return (
    <main className="page">
      <Top title="NEW CLIP" back="/feed" />
      <NewPost userId={me.id} minor={me.profile.is_minor} courts={data ?? []} />
    </main>
  );
}
