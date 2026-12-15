import { redirect } from "next/navigation";
import { requireMe } from "@/lib/me";
import { ConsoleNav } from "@/components/console/Nav";

/** The backend console: a desktop workspace for the Venze team, outside the phone app's layout. */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (!me.staff) redirect("/me");
  return (
    <div className="console">
      <ConsoleNav name={me.profile.display_name} handle={me.profile.handle} />
      <main className="cmain" id="console-main">{children}</main>
    </div>
  );
}
