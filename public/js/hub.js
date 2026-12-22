/* Zajednički dio (Cloudflare D1): anonimna statistika, izazovi partnera, prijave za nagrade.
   Ništa se ne šalje bez izričitog pristanka. Šalju se samo: skupina pasmine, veličina, dob u mjesecima,
   tjedan u godini, vještina, razina i brojevi pokušaja. Nema imena, e-maila, lokacije ni ID-a uređaja. */
import { local, dog, ageM, list, save, get, DAY } from "./core.js";
import { setChoices, useFeat } from "./reg.js";

let cfgP = null;
export const hubOn = () => (cfgP ||= fetch("/api/config").then(r => r.json()).then(c => !!c.hub).catch(() => false));

/* pristanak: null = nije pitano, true/false = odluka */
export const consent = () => local.get("statsConsent", null);
export const setConsent = v => setChoices({stats: !!v});

export function isoWeek(t = Date.now()) {
  const d = new Date(t); d.setHours(0,0,0,0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const w1 = new Date(d.getFullYear(), 0, 4);
  const n = 1 + Math.round(((d - w1) / DAY - 3 + (w1.getDay() + 6) % 7) / 7);
  return d.getFullYear() + "-W" + String(n).padStart(2, "0");
}
export function track(kind, skill, x = {}) {
  if (consent() !== true) return; const d = dog(); if (!d) return;
  useFeat(kind === "done" ? "vjestina" : "trening");
  const q = local.get("evq", []);
  q.push(Object.assign({kind, skill, wk: isoWeek(), grp: d.group || "mjesanac", size: d.size || "m", agem: Math.round(ageM(d))}, x));
  local.set("evq", q.slice(-200)); flush();
}
let flushing = false;
export async function flush() {
  if (flushing || consent() !== true || !navigator.onLine || !(await hubOn())) return;
  const q = local.get("evq", []); if (!q.length) return; flushing = true;
  try { const batch = q.slice(0, 50); const r = await fetch("/api/hub/stats", {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({ev: batch})});
    if (r.ok) local.set("evq", local.get("evq", []).slice(batch.length)); }
  catch (e) {} finally { flushing = false; }
}

const cache = new Map();
export async function skillStats(skill, grp) {
  const k = skill + "|" + grp; if (cache.has(k)) return cache.get(k);
  if (!(await hubOn())) return null;
  const p = fetch(`/api/hub/stats?skill=${encodeURIComponent(skill)}&grp=${encodeURIComponent(grp || "")}`).then(r => r.ok ? r.json() : null).catch(() => null);
  cache.set(k, p); return p;
}

let chP = null;
export async function challenges(force) {
  if (!(await hubOn())) return [];
  if (force || !chP) chP = fetch("/api/hub/challenges").then(r => r.ok ? r.json() : {list: []}).then(j => j.list || []).catch(() => []);
  return chP;
}
async function call(method, path, data) {
  const r = await fetch("/api/hub/" + path, {method, headers:{"content-type":"application/json"}, body: data ? JSON.stringify(data) : undefined});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Greška " + r.status); return j;
}
/* prijava se sprema lokalno (i u Drive kućanstva) da se status može provjeriti */
export async function submitClaim(ch, {url, handle, contact, proof}) {
  const j = await call("POST", "claim", {challenge: ch.id, url, handle, contact, proof});
  const rec = {id: "claim_" + j.id, c: "claim", dog: (dog()||{}).id, cid: j.id, k: j.secret, ch: ch.id, title: ch.title, reward: ch.reward, pname: ch.pname, url, at: Date.now(), status: "pending"};
  save(rec); return rec;
}
export async function refreshClaim(rec) {
  const j = await call("GET", `claim?id=${encodeURIComponent(rec.cid)}&k=${encodeURIComponent(rec.k)}`);
  if (j.status !== rec.status || j.code !== rec.code) save(Object.assign({}, rec, {status: j.status, code: j.code || "", note: j.note || ""}));
  return get(rec.id);
}
export const myClaims = () => list("claim").sort((a,b) => b.at - a.at);
