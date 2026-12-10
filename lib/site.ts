/** The public address links are built on: SITE_URL if set, else the production domain on Vercel, else this request's. */
export function siteUrl(h: Headers) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}
