// How much light and motion the app shows, chosen in Ajustes and kept on the phone.
export type Fx = "off" | "soft" | "full";
export const FX_KEY = "venze_fx";
export const FX_DEFAULT: Fx = "soft";
/** Runs before the first paint, so the page never flashes the wrong level. */
export const FX_SCRIPT = `try{var f=localStorage.getItem("${FX_KEY}");document.documentElement.setAttribute("data-fx",f==="off"||f==="full"?f:"${FX_DEFAULT}")}catch(e){document.documentElement.setAttribute("data-fx","${FX_DEFAULT}")}`;
