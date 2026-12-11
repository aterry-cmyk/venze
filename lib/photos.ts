/** Stock photos of empty courts (made for Venze; no people). Until courts have their own photos,
 *  each court gets one of these, always the same one for the same court. */
export const COURT_PHOTOS = ["/photos/street.jpg", "/photos/palms.jpg", "/photos/futsal.jpg", "/photos/rooftop.jpg"] as const;
export function courtPhoto(key: string | null | undefined): string {
  let h = 0;
  for (const ch of key ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COURT_PHOTOS[h % COURT_PHOTOS.length];
}
