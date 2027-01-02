/** The Venze store's address when MERCH_URL is set to an https address; otherwise there is no store. */
export function merchUrl(value: string | undefined = process.env.MERCH_URL): string | null {
  return value && /^https:\/\/[^\s]+$/.test(value) ? value : null;
}
