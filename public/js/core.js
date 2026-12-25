/* Jezgra: pomoćne funkcije, lokalna baza (IndexedDB), zapisi i domena */
import { isEn, LOCALE, plEn } from "./i18n.js";   // jezik se učitava prvi (prijevod baze znanja prije svega ostalog)
export { isEn, LOCALE };
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
export const DAY = 864e5, MON = 30.44 * DAY;
export const pad = n => String(n).padStart(2, "0");
export const dkey = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate()); };
export const hm = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
/* „2026-12-22” je dan bez sata: new Date() ga čita kao UTC, pa bi zapadno od Greenwicha pokazao dan ranije */
const asDay = t => new Date(typeof t === "string" && /^\d{4}-\d\d-\d\d$/.test(t) ? t + "T12:00:00" : t);
export const dHR = t => { const d = asDay(t); return isEn ? d.toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"}) : d.getDate() + ". " + (d.getMonth()+1) + ". " + d.getFullYear() + "."; };
export const dShort = t => { const d = asDay(t); return isEn ? d.toLocaleDateString("en-GB", {day: "numeric", month: "short"}) : d.getDate() + ". " + (d.getMonth()+1) + "."; };
export const norm = s => String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d");
export const uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const fmtDur = s => { s = Math.round(s); const h = Math.floor(s/3600), m = Math.floor(s%3600/60); return h ? h + " h " + m + " min" : m + ":" + pad(s%60); };
/* decimalni broj na jeziku aplikacije: 27,5 / 27.5 */
export const num = (v, dec) => { const s = dec == null ? String(v) : Number(v).toFixed(dec); return isEn ? s : s.replace(".", ","); };
export const fmtKm = m => m >= 1000 ? (isEn ? (m/1000).toFixed(2) : (m/1000).toFixed(2).replace(".", ",")) + " km" : Math.round(m) + " m";
export const plural = (n, a, b, c) => { if (isEn) return plEn(n, a, b, c); const m10 = n%10, m100 = n%100; return m10===1&&m100!==11 ? a : (m10>=2&&m10<=4&&(m100<10||m100>=20)) ? b : c; };
export const D = window.D;
export const SK = Object.fromEntries(D.skills.map(s => [s.id, s]));
export const CG = Object.fromEntries((D.care || []).map(g => [g.id, g]));   // vodiči za higijenu
export const FG = Object.fromEntries((D.fears || []).map(g => [g.id, g]));  // vodiči za strahove
export const animOf = id => SK[id] || CG[id] || FG[id];                              // vježba ili vodič: isti prikaz koraka
export const PR = Object.fromEntries(D.problems.map(p => [p.id, p]));
export const AR = Object.fromEntries(D.articles.map(a => [a.id, a]));
export const bus = new EventTarget();

/* ---------- lokalne postavke uređaja (ne sinkroniziraju se) ---------- */
export const local = {
  get(k, def) { try { const v = localStorage.getItem("sapa." + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem("sapa." + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- IndexedDB ---------- */
let idb = null;
function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sapa-po-sapa", 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("recs", {keyPath:"id"}); d.createObjectStore("blobs"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = (store, mode, fn) => new Promise((res, rej) => { const t = idb.transaction(store, mode); const s = t.objectStore(store); const out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); });
export const blobs = {
  put: (k, b) => tx("blobs", "readwrite", s => s.put(b, k)),
  get: k => new Promise(res => { const t = idb.transaction("blobs"); const r = t.objectStore("blobs").get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }),
  del: k => tx("blobs", "readwrite", s => s.delete(k)).catch(() => {})
};

/* ---------- zapisi ----------
   Svaki zapis: {id, c: kolekcija, u: vrijeme izmjene, d: uređaj, by: osoba, x: obrisano, ...polja}
   Spajanje među uređajima: noviji „u” pobjeđuje (last-write-wins po zapisu). */
export const S = { recs: new Map(), dev: "", me: "", dogId: "" };
export async function boot() {
  idb = await openDb();
  S.dev = local.get("dev", "") || uid("dev-"); local.set("dev", S.dev);
  S.me = local.get("me", ""); S.dogId = local.get("dog", "");
  const all = await new Promise(res => { const t = idb.transaction("recs"); const r = t.objectStore("recs").getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); });
  all.forEach(r => S.recs.set(r.id, r));
}
let changeT = null;
function changed(remote) { clearTimeout(changeT); changeT = setTimeout(() => bus.dispatchEvent(new CustomEvent("change", {detail:{remote}})), remote ? 50 : 10); }
export function save(rec, quiet) {
  const r = Object.assign({}, rec);
  if (!r.id) r.id = uid(r.c + "-");
  r.u = Date.now(); r.d = S.dev; if (!r.by) r.by = S.me;
  S.recs.set(r.id, r);
  tx("recs", "readwrite", s => s.put(r)).catch(() => {});
  if (!quiet) changed(false);
  bus.dispatchEvent(new CustomEvent("saved", {detail:r}));
  return r;
}
export function remove(id) { const r = S.recs.get(id); if (r) save(Object.assign({}, r, {x:true})); }
export function merge(list) {
  let n = 0; const puts = [];
  for (const r of list) { if (!r || !r.id || !r.c) continue; const cur = S.recs.get(r.id); if (!cur || (r.u||0) > (cur.u||0)) { S.recs.set(r.id, r); puts.push(r); n++; } }
  if (puts.length) { tx("recs", "readwrite", s => { puts.forEach(p => s.put(p)); }).catch(() => {}); changed(true); }
  return n;
}
export const get = id => { const r = S.recs.get(id); return r && !r.x ? r : null; };
export function list(c, f) { const out = []; for (const r of S.recs.values()) if (r.c === c && !r.x && (!f || f(r))) out.push(r); return out; }
export const mine = () => [...S.recs.values()].filter(r => r.d === S.dev);
/* brisanje podataka psa: zapis se zamjenjuje oznakom „obrisano” (bez sadržaja) koja se sinkronizira
   na sve uređaje kućanstva, pa se podaci brišu svima, a ne vraćaju se pri sljedećoj sinkronizaciji */
export const PURGE_KINDS = {
  trening: {l: "Trening: vještine, sesije, fokus, socijalizacija, problemi, postignuća", c: ["sk", "ses", "soc", "prob", "ach", "act", "ai", "claim"]},
  setnje: {l: "Šetnje", c: ["walk"]},
  pucnjava: {l: "Pucnjava koju si čuo", c: ["bang"]},
  dnevnik: {l: "Dnevnik raspoloženja", c: ["mood"]},
  hrana: {l: "Obroci, težina i ocjene hrane", c: ["meal", "weight", "foodrev", "foodrx", "foodsw"]},
  strahovi: {l: "Strahovi: razine i zapisi", c: ["fear"]},
  zdravlje: {l: "Zdravlje, veterinar i higijena", c: ["vet", "hyg", "hygset"]},
  podsjetnici: {l: "Podsjetnici", c: ["rem"]},
  mediji: {l: "Fotografije i videi", c: ["media"]},
  pracenje: {l: "Praćenje: uređaji, zone i lokacije", c: ["tracker"]}
};
export function purgeDog(dogId, groups) {
  const all = !groups, cs = all ? null : new Set(groups.flatMap(g => (PURGE_KINDS[g] || {c: []}).c));
  let n = 0;
  for (const r of [...S.recs.values()]) {
    if (r.x) continue;
    const isDog = r.c === "dog" && r.id === dogId;
    if (!(isDog && all) && !(r.dog === dogId && (all || cs.has(r.c)))) continue;
    if (r.c === "media") blobs.del(r.id);
    const t = {id: r.id, c: r.c, dog: r.dog || (isDog ? r.id : undefined), x: true};
    if (r.c === "media" && r.drive) t.drive = r.drive;
    save(t, true); n++;
  }
  if (all && S.dogId === dogId) { const o = [...S.recs.values()].find(r => r.c === "dog" && !r.x); setDog(o ? o.id : ""); }
  changed(false); return n;
}
export async function wipeLocal() { await tx("recs","readwrite", s => s.clear()); await tx("blobs","readwrite", s => s.clear()); S.recs.clear(); }

/* ---------- domena ---------- */
export const people = () => list("person").sort((a,b) => (a.created||0) - (b.created||0));
export const person = id => get(id || S.me);
/* naziv kućanstva: jedan zapis s fiksnim id-jem, sinkronizira se kao i ostali */
export const houseName = () => (get("house") || {}).name || "";
export const setHouseName = name => save(Object.assign({}, S.recs.get("house") || {}, {id: "house", c: "house", name: String(name || "").trim().slice(0, 60), x: false}));
/* spajanje dvostrukog profila: sve što pripada osobi „from” prelazi na „into” */
export function mergePeople(from, into) {
  if (!from || !into || from === into || !get(into)) return 0;
  let n = 0;
  for (const r of [...S.recs.values()]) {
    if (r.x || r.id === from) continue;
    if (r.c === "sk" && r.person === from) {
      const tid = `sk_${r.dog}_${into}_${r.skill}`, t = get(tid);
      const best = !t || (r.done && !t.done) || (!t.done && (r.lvl||0) > (t.lvl||0)) ? r : t;
      save(Object.assign({}, best, {id: tid, person: into, by: best.by === from ? into : best.by,
        n: (r.n||0) + (t ? t.n||0 : 0), ok: (r.ok||0) + (t ? t.ok||0 : 0), ses: (r.ses||0) + (t ? t.ses||0 : 0),
        last: Math.max(r.last||0, t ? t.last||0 : 0), rates: ((t && t.rates) || []).concat(r.rates || []).slice(-10)}), true);
      save(Object.assign({}, r, {x: true}), true); n++; continue;
    }
    const v = Object.assign({}, r); let ch = false;
    if (v.by === from) { v.by = into; ch = true; }
    if (v.person === from) { v.person = into; ch = true; }
    if (Array.isArray(v.who) && v.who.includes(from)) { v.who = [...new Set(v.who.map(w => w === from ? into : w))]; ch = true; }
    if (ch) { save(v, true); n++; }
  }
  const p = S.recs.get(from); if (p) save(Object.assign({}, p, {x: true, into}), true);
  if (S.me === from) setMe(into); else changed(false);
  return n;
}
export const dogs = () => list("dog").sort((a,b) => (a.created||0) - (b.created||0));
export function dog() { let d = get(S.dogId); if (!d) { d = dogs()[0] || null; if (d) { S.dogId = d.id; local.set("dog", d.id); } } return d; }
export function setDog(id) { S.dogId = id; local.set("dog", id); changed(false); }
export function setMe(id) { S.me = id; local.set("me", id); changed(false); }
export const ageM = d => Math.max(0, (Date.now() - d.birth) / MON);
export const grp = d => D.groups[d.group] || D.groups.mjesanac;
export const size = d => D.sizes[d.size] || D.sizes.m;
export const daysTog = d => d.arrived ? Math.max(0, Math.floor((Date.now() - d.arrived) / DAY)) : 0;
export function stageOf(d) {
  const m = ageM(d), z = size(d);
  const id = m < 4 ? "stene" : m < 6 ? "mlado" : m < z.adult ? "adolescent" : m < z.senior*12 ? "odrasli" : "senior";
  return D.stages.find(s => s.id === id);
}
export function ageTxt(d) {
  const m = ageM(d);
  if (m < 4) { const w = Math.round(m * 4.35); return w + " " + plural(w,"tjedan","tjedna","tjedana"); }
  const y = Math.floor(m/12), mm = Math.floor(m%12);
  return (y ? y + " " + plural(y,"godina","godine","godina") : "") + (y && mm ? (isEn ? " and " : " i ") : "") + (mm ? mm + " " + plural(mm,"mjesec","mjeseca","mjeseci") : "");
}
export const sesLen = d => { const id = stageOf(d).id; return id === "stene" ? 2 : id === "mlado" || id === "senior" ? 3 : 5; };

/* napredak vještine po psu i osobi */
const skId = (dogId, pid, sid) => `sk_${dogId}_${pid}_${sid}`;
export const blankSk = () => ({lvl:0, done:false, n:0, ok:0, ses:0, last:0, rates:[], lastN:0});
export function st(sid, pid, dogId) { const r = get(skId(dogId || S.dogId, pid || S.me, sid)); return r ? Object.assign(blankSk(), r) : blankSk(); }
export function setSt(sid, v, pid, dogId) { const id = skId(dogId || S.dogId, pid || S.me, sid); return save(Object.assign({}, v, {id, c:"sk", dog: dogId || S.dogId, person: pid || S.me, skill: sid})); }
/* najbolji napredak bilo koje osobe (za prikaz cijelog psa) */
export function stBest(sid, dogId) { let b = blankSk(); list("sk", r => r.dog === (dogId || S.dogId) && r.skill === sid).forEach(r => { if (r.done && !b.done || (!b.done && r.lvl > b.lvl)) b = Object.assign(blankSk(), r); }); return b; }
export const reqMet = (r, pid) => { const s = st(r, pid); return !!(s.done || s.lvl >= 1); };
export const activeProbs = dogId => list("prob", r => r.dog === (dogId || S.dogId) && !r.done && PR[r.pid]).map(r => Object.assign({}, PR[r.pid], {rec:r}));

/* XP i razine izračunate iz podataka (ista vrijednost na svim uređajima) */
export function xpOf(dogId) {
  dogId = dogId || S.dogId; let xp = 0;
  list("ses", r => r.dog === dogId).forEach(r => xp += (r.ok||0) + 10);
  list("sk", r => r.dog === dogId).forEach(r => xp += (r.lvl||0) * 25 + (r.done ? 60 : 0));
  xp += list("act", r => r.dog === dogId).length * 4 + list("soc", r => r.dog === dogId).length * 3 + list("walk", r => r.dog === dogId).length * 10;
  xp += list("ach", r => r.dog === dogId).length * 15 + list("read").length * 5 + list("prob", r => r.dog === dogId && r.done).length * 50;
  return xp;
}
const LVT = ["Početnici","Pripravnici","Suradnici","Pravi tim","Uigrani tim","Majstori","Legende"];
export const lvlOf = xp => { const L = Math.floor(Math.sqrt(xp/40)); const a = 40*L*L, b = 40*(L+1)*(L+1); return {n:L+1, t:LVT[Math.min(LVT.length-1, Math.floor(L/2))], p:(xp-a)/(b-a)}; };
export function activeDays(dogId) { dogId = dogId || S.dogId; const s = new Set(); ["ses","act","walk","meal"].forEach(c => list(c, r => r.dog === dogId).forEach(r => s.add(dkey(r.at || r.start)))); return s; }
export function streak(dogId) { const s = activeDays(dogId); let t = Date.now(), n = 0; if (!s.has(dkey(t))) t -= DAY; while (s.has(dkey(t))) { n++; t -= DAY; } return n; }
export const masteredBy = (pid, dogId) => list("sk", r => r.dog === (dogId || S.dogId) && (!pid || r.person === pid) && r.done).map(r => r.skill);
export const masteredAny = dogId => new Set(list("sk", r => r.dog === (dogId || S.dogId) && r.done).map(r => r.skill)).size;
export const weekKey = () => { const n = new Date(); return dkey(new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay()+6)%7))); };
