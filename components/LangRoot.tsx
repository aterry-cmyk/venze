import { getLang } from "@/lib/i18n/server";
import { LangProvider } from "./I18n";

/** Reads the language once per request and hands it to every client component below. */
export async function LangRoot({ children }: { children: React.ReactNode }) {
  return <LangProvider lang={await getLang()}>{children}</LangProvider>;
}
