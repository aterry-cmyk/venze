import NextLink from "next/link";
import type { ComponentProps } from "react";
import { FORWARD } from "./links";

/** Link that animates as "going deeper" unless told otherwise (back buttons pass BACK, the tab bar passes TAB). */
export default function Go({ transitionTypes = FORWARD, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink transitionTypes={transitionTypes} {...props} />;
}
