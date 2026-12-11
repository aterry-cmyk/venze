/** The opening sequence plays once per browser session. This runs before the first paint
 *  (inline in the root layout), so a returning visitor never sees the black cover.
 *  If the intro never mounts (script error, slow network), the cover lifts after 6 s anyway. */
export const INTRO_KEY = "venze_intro";
export const INTRO_SCRIPT = `try{var d=document.documentElement;if(!sessionStorage.getItem("${INTRO_KEY}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.setAttribute("data-intro","1");sessionStorage.setItem("${INTRO_KEY}","1");setTimeout(function(){d.removeAttribute("data-intro")},6000)}}catch(e){}`;
