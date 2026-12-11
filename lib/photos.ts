/** Stock court photos made for Venze (players far away or from behind, no recognisable faces).
 *  Until courts have their own photos, each court gets one of these, always the same one. */
export const COURT_PHOTOS = ["/photos/palms.jpg", "/photos/urban.jpg", "/photos/night.jpg", "/photos/live.jpg"] as const;
/** The action shot behind the featured game on Home. */
export const LIVE_PHOTO = "/photos/live.jpg";
export function courtPhoto(key: string | null | undefined): string {
  let h = 0;
  for (const ch of key ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COURT_PHOTOS[h % COURT_PHOTOS.length];
}
