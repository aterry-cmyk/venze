"use client";
import { useSyncExternalStore } from "react";
import { when } from "@/lib/format";
const noop = () => () => {};
/** Times are stored in UTC and shown in the player's own time zone. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(noop, () => when(iso), () => "");
  return <span suppressHydrationWarning>{text}</span>;
}
export function TzField() {
  const tz = useSyncExternalStore(noop, () => String(new Date().getTimezoneOffset()), () => "0");
  return <input type="hidden" name="tz" value={tz} />;
}
