/** The native iPhone app (ios/) shows some screens of this site inside its own web view. That web view adds
 *  "VenzeApp/1" to the user agent, so the site knows not to offer "add to home screen" there. */
export const APP_UA = /\bVenzeApp\/\d+/;
export const isApp = (ua: string | null | undefined) => !!ua && APP_UA.test(ua);
