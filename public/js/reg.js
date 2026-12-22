/* Popis korisnika i anonimna statistika korištenja (oboje samo uz pristanak; pita se pri ulasku u aplikaciju).
   - Popis korisnika (regConsent): ime iz aplikacije, imena i pasmine pasa, jezik, instalirana aplikacija; e-adresa i ime s
     Google računa dodaju se tek pri prijavi Googleom (poslužitelj ih uzima iz Googleove prijave). Zapis je vezan uz nasumični
     ID ove instalacije. Povlačenje pristanka briše zapis na poslužitelju.
   - Anonimna statistika (statsConsent, isti pristanak kao anonimni podaci o treningu): jednom dnevno „uređaj aktivan”, jezik,
     platforma i instalacija te koji su dijelovi aplikacije otvoreni. Bez ID-a, imena i lokacije; poslužitelj samo zbraja. */
import { local, person, dogs } from "./core.js";
import { lang } from "./i18n.js";

export const regConsent = () => local.get("regConsent", null);
export const statsConsent = () => local.get("statsConsent", null);
const UIDRE = /^[A-Za-z0-9_-]{16,64}$/;
export function uid() {
  let u = local.get("uid", "");
  if (!UIDRE.test(u)) { u = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, "-").replace(/\//g, "_"); local.set("uid", u); }
  return u;
}
export const pwa = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
function plat() {
  const ua = navigator.userAgent || "";
  return /Android/.test(ua) ? "android" : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /CrOS/.test(ua) ? "chromeos"
    : /Windows/.test(ua) ? "windows" : /Macintosh/.test(ua) ? "macos" : /Linux/.test(ua) ? "linux" : "other";
}
async function post(path, body) {
  const r = await fetch("/api/users/" + path, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body), keepalive: true});
  if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), {status: r.status}); return r.json().catch(() => ({}));
}

/* odluke s ekrana dobrodošlice, kartice na Danas ili iz Postavki */
export function setChoices({reg, stats}) {
  if (reg != null) {
    const was = regConsent(); local.set("regConsent", !!reg); local.set("regH", "");
    if (reg) regSync(true); else if (was === true) post("forget", {uid: uid()}).catch(() => {});
  }
  if (stats != null) {
    local.set("statsConsent", !!stats);
    if (stats) { import("./hub.js").then(h => h.flush()); useRoute((location.hash || "#danas").slice(1)); }
    else { local.set("evq", []); local.set("usg", null); }
  }
}

/* upis i osvježavanje zapisa: kad se promijeni ime, psi ili jezik, i najviše jednom dnevno */
let busy = false, tReg = 0;
export function regSoon() { clearTimeout(tReg); tReg = setTimeout(() => regSync(), 2500); }
export async function regSync(force) {
  if (busy || regConsent() !== true || !navigator.onLine) return;
  const me = person(); if (!me) return;
  const body = {uid: uid(), name: me.name || "", dogs: dogs().map(d => ({name: d.name || "", breed: typeof d.breed === "string" ? d.breed : ""})), lang, pwa: pwa()};
  const h = JSON.stringify(body), day = new Date().toISOString().slice(0, 10);
  if (!force && local.get("regH", "") === h && local.get("regDay", "") === day) return;
  busy = true;
  try { await post("register", body); local.set("regH", h); local.set("regDay", day); } catch (e) {} finally { busy = false; }
}

/* anonimno korištenje: novi dio aplikacije u danu → jedan zbroj više na poslužitelju */
let tUse = 0, uBusy = false;
export const useRoute = r => /^[a-z]{2,20}$/.test(r || "") && note("r:" + r);
export const useFeat = f => /^[a-z][a-z0-9_]{1,30}$/.test(f || "") && note("f:" + f);
function note(k) {
  if (statsConsent() !== true) return;
  const day = new Date().toISOString().slice(0, 10);
  let u = local.get("usg", null); if (!u || u.day !== day) u = {day, first: true, seen: [], pend: []};
  if (u.seen.includes(k) || u.seen.length >= 80) return;
  u.seen.push(k); u.pend.push(k); local.set("usg", u);
  clearTimeout(tUse); tUse = setTimeout(usageFlush, 3000);
}
export async function usageFlush() {
  const u = local.get("usg", null);
  if (uBusy || !u || statsConsent() !== true || !navigator.onLine || (!u.first && !u.pend.length)) return;
  uBusy = true; const pend = u.pend.slice();
  try {
    await post("usage", {day: u.day, first: u.first, lang, plat: plat(), pwa: pwa(), routes: pend.filter(k => k[0] === "r").map(k => k.slice(2)), feat: pend.filter(k => k[0] === "f").map(k => k.slice(2))}).catch(e => { if (e.status !== 400) throw e; });
    const n = local.get("usg", null); if (n && n.day === u.day) { n.first = false; n.pend = n.pend.filter(k => !pend.includes(k)); local.set("usg", n); }
  } catch (e) {} finally { uBusy = false; }
}
if (typeof addEventListener === "function") {
  addEventListener("online", () => { usageFlush(); regSync(); });
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") usageFlush(); });
}

/* odluka u dva retka: za ekran dobrodošlice, karticu na Danas i Postavke */
export function choicesHtml(L, {reg = regConsent() === true, stats = statsConsent() === true, idp = "c"} = {}) {
  return `<div class="consent2">
   <label class="chk"><input type="checkbox" id="${idp}Reg" ${reg ? "checked" : ""}><span>${L("<b>Upiši me u popis korisnika.</b> Autor aplikacije dobiva tvoje ime, imena tvojih pasa i, uz prijavu Googleom, e-adresu, da zna tko koristi aplikaciju i može ti se javiti. Ne dijeli se ni s kim.",
     "<b>Add me to the user list.</b> The app’s author gets your name, your dogs’ names and, with Google sign-in, your email address, so he knows who uses the app and can get in touch. Never shared with anyone.")}</span></label>
   <label class="chk"><input type="checkbox" id="${idp}Stats" ${stats ? "checked" : ""}><span>${L("<b>Pomaži anonimnim podacima</b> o korištenju aplikacije i treningu, bez imena, e-adrese, lokacije i oznake uređaja.",
     "<b>Help with anonymous data</b> about app usage and training, with no name, email, location or device ID.")}</span></label></div>`;
}
