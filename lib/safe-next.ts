/** Only follow a redirect to a path on this site. */
export function safeNext(next: string | null | undefined, fallback = "/play") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
