import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Screen } from "@/components/motion/Screen";
import { getT } from "@/lib/i18n/server";
import { merchUrl } from "@/lib/merch";

/** The Venze store, opened inside the app. Set MERCH_URL to the store's address; without it there is no store. */
export default async function Merch() {
  await requireMe();
  const url = merchUrl();
  if (!url) notFound();
  const t = await getT();
  return (
    <Screen>
      <Top title={t("Merch")} back="/me" plain right={<a href={url} target="_blank" rel="noopener noreferrer" className="seeall">{t("Abrir")}</a>} />
      <iframe src={url} title={t("Tienda Venze")} className="merch-frame" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" />
      <p className="t12 mut2 center mt8">{t("¿No carga? Toca «Abrir».")}</p>
    </Screen>
  );
}
