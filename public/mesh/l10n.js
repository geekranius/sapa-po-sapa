/* Jezik Meshtastic konektora (hrvatski ili engleski). Konektor je zaseban program i ne koristi prijevode aplikacije. */
export let lang = "hr";
export const setLang = l => { lang = l === "en" ? "en" : "hr"; if (typeof document !== "undefined") document.documentElement.lang = lang; };
export const L = (hr, en) => lang === "en" ? en : hr;
