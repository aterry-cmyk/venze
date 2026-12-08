import { requireMe } from "@/lib/me";
import { TabBar } from "@/components/TabBar";
import { Bg } from "@/components/ui";

/** Every signed-in screen: the player's tier colours the whole app. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  return (
    <div className={`app t-${me.tier}`}>
      <Bg />
      {children}
      <TabBar />
    </div>
  );
}
