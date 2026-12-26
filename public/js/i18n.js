/* Dvojezičnost (hrvatski / engleski).
   - Jezik: postavka korisnika → domena (paw-to-paw.geekranius.stream = en, sapa-po-sapa.* = hr) → jezik preglednika
     (glavna adresa paw-to-paw.com: jezik preglednika, zadano engleski).
   - Aplikacija se zove „Paw to Paw”; „Šapa po šapa” je naziv samo kad je odabran hrvatski.
   - Izvorni tekst u kodu je hrvatski. Engleski prijevodi su u i18n/en-ui.js (sučelje, ključ = hrvatski tekst)
     i i18n/en-data.js (baza znanja, ključ = stabilna putanja, uz sažetak izvornog teksta za provjeru zastarjelosti).
   - Novi kod koristi t("…"). Stariji predlošci prevode se automatski pri prikazu (prevodilac DOM-a).
   - tests/i18n.mjs u CI-ju pada ako ijedan tekst nema prijevod. */
export const LANGS = {hr: "Hrvatski", en: "English"};
const host = (typeof location !== "undefined" && location.hostname) || "";
export const hostLang = /^paw-to-paw\.(?!com$)/i.test(host) ? "en" : /sapa-po-sapa/i.test(host) ? "hr" : null;
const stored = (() => { try { return localStorage.getItem("sapa.lang"); } catch (e) { return null; } })();
const browser = (() => { const l = (typeof navigator !== "undefined" && (navigator.languages || [navigator.language]) || []).join(",").toLowerCase(); return /(^|,)(hr|bs|sr|sh|cnr)\b/.test(l) ? "hr" : "en"; })();
const fromUrl = (() => { try { const v = new URLSearchParams(location.search).get("lang"); return LANGS[v] ? v : null; } catch (e) { return null; } })();
/* javna karta mjesta: jezik je u adresi (/mjesta hrvatski, /places engleski) */
const fromPath = typeof location === "undefined" ? null : /^\/places(\/|$)/.test(location.pathname) ? "en" : /^\/mjesta(\/|$)/.test(location.pathname) ? "hr" : null;
export const lang = fromUrl || fromPath || (LANGS[stored] ? stored : null) || hostLang || browser;
export const isEn = lang === "en";
export const LOCALE = isEn ? "en-GB" : "hr-HR";
export const APP_NAME = isEn ? "Paw to Paw" : "Šapa po šapa";
export const APP_HOST = (typeof location !== "undefined" && /\./.test(location.hostname) && location.host) || "paw-to-paw.com";
/* ista adresa s #… je samo skok unutar stranice (bez ponovnog učitavanja), pa se tada stranica učita izričito */
export function setLang(l) { try { localStorage.setItem("sapa.lang", l); } catch (e) {} const u = new URL(location.href); u.searchParams.delete("lang");
  if (u.toString() === location.href || (u.hash && u.pathname + u.search === location.pathname + location.search)) location.reload(); else location.replace(u.toString()); }

let UI = {}, PAT = [], DATA = {}, BREEDS = {}, BREEDS_REV = {}, PLURALS = {};
export const missing = new Set();
const norm = s => s.replace(/\s+/g, " ").trim();
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m) : s;

/* t("Hrvatski tekst {x}", {x}) → prijevod na trenutni jezik */
export function t(s, v) {
  if (!isEn || s == null) return fill(String(s ?? ""), v);
  const k = norm(String(s)), e = lookup(k);
  if (e != null) return fill(e, v);
  missing.add(k); return fill(String(s), v);
}
/* kratko: L("hr", "en") za tekstove koji se koriste na jednom mjestu */
export const L = (hr, en) => isEn ? en : hr;
/* množina: hrvatski (1 / 2–4 / 5+) i engleski (1 / više) */
export function pl(n, one, few, many, enOne, enMany) {
  if (isEn) return n === 1 ? (enOne ?? t(one)) : (enMany ?? t(many));
  const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) ? few : many;
}
/* množina u engleskom: rječnik trojki hrvatskih oblika → [jednina, množina] */
export function plEn(n, a, b, c) { const e = PLURALS[a + "|" + b + "|" + c]; if (e) return n === 1 ? e[0] : e[1]; return t(n === 1 ? a : c); }
function pattern(k) {
  for (const [re, out] of PAT) { const m = k.match(re); if (m) return typeof out === "function" ? out(m, t) : k.replace(re, out); }
  return null;
}
export const breedName = hr => isEn ? (BREEDS[hr] || hr) : hr;
export const breedFromInput = s => { const n = norm(String(s || "")).toLowerCase(); return BREEDS_REV[n] || s; };

import { walkData, DATA_SKIP, isText, translateData } from "./i18n-core.js";
export { walkData, DATA_SKIP, isText, translateData };

/* prevodilac prikaza: tekstualni čvorovi i atributi (placeholder, title, aria-label, alt) */
const ATTRS = ["placeholder", "title", "aria-label", "alt", "data-tip"];
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT"]);
export const looksHr = k => /[čćžšđČĆŽŠĐ„]/.test(k) || (/\b(je|za|se|ili|od|nije|sa|ti|svoj|psa|pas|kad|što|koji|kako|još|nema|ima|bez|uz|pa|već|danas|dana|na|u|i)\b/.test(k) && !/\b(the|and|you|your|is|are|of|to|with|this|that|it|I|I’ve|I'm|on|in|for|a|an)\b/.test(k));
const SEPS = [" · ", ": ", " — ", " – ", " / ", ", "];
function lookup(k, seps = SEPS) {
  let e = UI[k]; if (e != null) return e;
  e = BREEDS[k]; if (e != null) return e;
  e = pattern(k); if (e != null) return e;
  // složeni tekst: prevedi svaki dio zasebno (npr. „Temelji · razina 1/3”, „Postignuće: First step”)
  for (let i = 0; i < seps.length; i++) {
    const sep = seps[i]; if (!k.includes(sep)) continue;
    const parts = k.split(sep); let changed = false, bad = false;
    const out = parts.map(p => { const q = p.trim(); if (!q) return p; const r = lookup(q, seps.slice(i + 1)); if (r != null) { changed = true; return p.replace(q, r); } if (looksHr(q)) bad = true; return p; });
    if (changed && !bad) return out.join(sep);
  }
  return sentences(k);
}
// više rečenica u jednom čvoru (statični tekst + tekst iz izraza): najdulji poznati početak, pa ostatak
function sentences(k) {
  const cut = []; for (const m of k.matchAll(/[.!?:;”)](?= )/g)) cut.push(m.index + 1);
  if (!cut.length) return null;
  for (let i = cut.length - 1; i >= 0; i--) {
    const head = k.slice(0, cut[i]).trim(), tail = k.slice(cut[i]).trim();
    const h = UI[head] ?? pattern(head); if (h == null) continue;
    const r = UI[tail] ?? pattern(tail) ?? sentences(tail) ?? (looksHr(tail) ? null : tail);
    if (r != null) return h + " " + r;
  }
  return null;
}
function trText(raw) {
  const k = norm(raw); if (!k || !/[A-Za-zČĆŽŠĐčćžšđ]/.test(k)) return null;
  const e = lookup(k);
  if (e == null) { if (looksHr(k)) missing.add(k); return null; }
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0]; return lead + e + trail;
}
function skip(el) { for (let n = el; n && n.nodeType === 1; n = n.parentNode) { if (SKIP_TAGS.has(n.tagName) || n.getAttribute("translate") === "no" || n.classList.contains("notranslate") || n.isContentEditable) return true; } return false; }
export function translateDOM(root) {
  if (!isEn || !root) return;
  if (root.nodeType === 3) { if (root.parentNode && !skip(root.parentNode)) { const r = trText(root.nodeValue); if (r != null && r !== root.nodeValue) root.nodeValue = r; } return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  /* polje za unos: sadržaj je korisnikov (ne prevodi se), ali placeholder i oznake jesu */
  const attrsOnly = x => { if (x.tagName !== "TEXTAREA" || x.getAttribute("translate") === "no" || (x.parentNode && x.parentNode.nodeType === 1 && skip(x.parentNode))) return; for (const a of ATTRS) if (x.hasAttribute(a)) { const r = trText(x.getAttribute(a)); if (r != null) x.setAttribute(a, r.trim()); } };
  if (root.nodeType === 1 && root.tagName === "TEXTAREA") { attrsOnly(root); return; }
  const base = root.nodeType === 1 ? root : root.documentElement || root;
  if (base.nodeType === 1 && skip(base)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {acceptNode: n => n.nodeType === 1 && (SKIP_TAGS.has(n.tagName) || n.getAttribute("translate") === "no" || n.classList.contains("notranslate")) ? (attrsOnly(n), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT});
  const todo = []; if (root.nodeType === 1) todo.push(root);
  let n; while ((n = w.nextNode())) todo.push(n);
  for (const x of todo) {
    if (x.nodeType === 3) { const r = trText(x.nodeValue); if (r != null && r !== x.nodeValue) x.nodeValue = r; }
    else { for (const a of ATTRS) if (x.hasAttribute && x.hasAttribute(a)) { const r = trText(x.getAttribute(a)); if (r != null) x.setAttribute(a, r.trim()); }
      if (x.tagName === "INPUT" && /^(button|submit|reset)$/i.test(x.type) && x.value) { const r = trText(x.value); if (r != null) x.value = r.trim(); } }
  }
}
let observer = null;
function startObserver() {
  if (observer || typeof MutationObserver === "undefined") return;
  observer = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === "childList") m.addedNodes.forEach(nd => translateDOM(nd));
      else if (m.type === "characterData") translateDOM(m.target);
      else if (m.type === "attributes" && ATTRS.includes(m.attributeName)) { const v = m.target.getAttribute(m.attributeName); const r = v && trText(v); if (r != null && r.trim() !== v) m.target.setAttribute(m.attributeName, r.trim()); }
    }
  });
  observer.observe(document.documentElement, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
}

/* pokretanje: učitaj rječnike (samo za engleski), prevedi bazu znanja i pokreni prevodilac prikaza */
export const ready = (async () => {
  if (typeof document !== "undefined") { document.documentElement.lang = lang; }
  if (!isEn) return;
  const [ui, data] = await Promise.all([import("./i18n/en-ui.js"), import("./i18n/en-data.js")]);
  UI = {}; for (const [k, v] of Object.entries(ui.default || {})) UI[norm(k)] = v;
  PAT = ui.PATTERNS || []; BREEDS = ui.BREEDS || {}; PLURALS = ui.PLURALS || {};
  BREEDS_REV = {}; for (const [hr, en] of Object.entries(BREEDS)) { BREEDS_REV[en.toLowerCase()] = hr; BREEDS_REV[hr.toLowerCase()] = hr; }
  DATA = data.default || {};
  if (typeof window !== "undefined" && window.D) translateData(window.D, DATA);
  if (typeof document !== "undefined") { document.title = APP_NAME; translateDOM(document.body || document.documentElement); startObserver(); }
  if (typeof window !== "undefined") window.__i18nMissing = missing;
})();
await ready;
