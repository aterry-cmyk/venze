"use client";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { useT } from "./I18n";

/** Back to where you came from; to `fallback` when the page was opened directly (installed app, shared link). */
export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <button type="button" className="iconbtn" aria-label={t("Volver")}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}>
      <Icon name="back" />
    </button>
  );
}
