import { cache } from "react";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, isLang, langFromHeader, translator, type Lang } from "./index";

/** The visitor's language: their choice (cookie), else their browser's, else Spanish. */
export const getLang = cache(async (): Promise<Lang> => {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  return langFromHeader((await headers()).get("accept-language"));
});

export async function getT() {
  return translator(await getLang());
}
