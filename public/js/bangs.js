/* Pucnjava: prijave u blizini (Šapokalipsa, preko /api/bangs), upozorenja dok je aplikacija otvorena, prijava i ono što je
   mobitel čuo (Android). Točna lokacija ne odlazi s uređaja: poslužitelj dobiva kvadrat od 0,1°, a prijava zaokruženo područje. */
import { S, list, save, get, dog, local, num } from "./core.js";
import { L } from "./i18n.js";
import { nearby, toAlert, tile, coarse, cleanReport, demoReports, COMPASS } from "./bang-core.js";

export const SITE = "https://sapokalipsa.com", MAP = SITE + "/karta";
export const cfg = () => Object.assign({alerts: false, radius: 2000}, local.get("bang", {}));
export const setCfg = o => local.set("bang", Object.assign(cfg(), o));
export const ST = {on: null, demo: false, here: null, list: [], at: 0, err: ""};   // on: null = još ne znamo
export const dirName = i => L(COMPASS.hr[i], COMPASS.en[i]);
export const where = r => r.here ? L("u tvom području", "in your area") : `${num(Math.max(.1, r.d / 1000), 1)} km · ${dirName(r.dir)}`;

export async function status() {
  try { const r = await fetch("/api/bangs/status", {cache: "no-store"}), j = await r.json(); ST.on = !!j.on; } catch (e) { if (ST.on === null) ST.on = false; }
  return ST.on;
}
export const locate = (exact) => new Promise((res, rej) => {
  if (!navigator.geolocation) return rej(new Error("geo"));
  navigator.geolocation.getCurrentPosition(p => { ST.here = [p.coords.latitude, p.coords.longitude]; res(ST.here); }, () => rej(new Error("geo")), {enableHighAccuracy: !!exact, maximumAge: 120000, timeout: 15000});
});
/* osvježi popis; greška ostaje u ST.err (geo, net) */
export async function refresh() {
  if (ST.demo) { try { await locate(); } catch (e) { ST.here = ST.here || [45.813, 15.977]; } ST.list = nearby(demoReports(ST.here, Date.now()), ST.here, cfg().radius, Date.now()); ST.at = Date.now(); ST.err = ""; return ST.list; }
  if (!ST.on) { ST.list = []; return ST.list; }
  try { await locate(); } catch (e) { ST.err = "geo"; return ST.list; }
  try {
    const r = await fetch(`/api/bangs/near?lat=${tile(ST.here[0])}&lon=${tile(ST.here[1])}`, {cache: "no-store"});
    if (!r.ok) throw new Error("net");
    const j = await r.json(); ST.on = !!j.on; ST.list = nearby(j.reports || [], ST.here, cfg().radius, Date.now()); ST.at = Date.now(); ST.err = "";
  } catch (e) { ST.err = "net"; }
  return ST.list;
}
/* upozorenja dok je aplikacija otvorena; u pozadini to radi Android aplikacija */
let timer = null, notify = null, lastStatus = 0;
async function tick() {
  if (!cfg().alerts || ST.demo) return;
  if (!ST.on) { if (Date.now() - lastStatus < 3600e3) return; lastStatus = Date.now(); if (!(await status())) return; }
  await refresh(); if (ST.err) return;
  const a = toAlert(ST.list, local.get("bangSeen", []), Date.now()); local.set("bangSeen", a.seen);
  if (a.hit && notify) notify(a.hit.here ? L("Prijavljena pucnjava u tvom području", "Bangs reported in your area") : L(`Prijavljena pucnjava: ${where(a.hit)}`, `Bangs reported: ${where(a.hit)}`),
    L(`prije ${mins(a.hit.at)} min · Šapokalipsa, neprovjereno`, `${mins(a.hit.at)} min ago · Šapokalipsa, unverified`));
}
export const mins = t => Math.max(0, Math.round((Date.now() - t) / 60e3));
export function startAlerts(fn) { if (fn) notify = fn; clearInterval(timer); timer = setInterval(tick, 3 * 60e3); lastStatus = 0; tick(); }

/* ---------- što je čuo korisnik ili mobitel ---------- */
export const heard = () => list("bang", r => !dog() || r.dog === dog().id).sort((a, b) => b.end - a.end);
let open = null;   // prijava koju treba odmah ponuditi (dodir na obavijest na Androidu)
export const takeOpen = () => { const x = open; open = null; return x; };
export function importHeard(b) {
  const d = dog(), num = v => typeof v === "number" && isFinite(v);
  if (!d || !b || !b.id || !num(b.start) || !num(b.end) || b.end < b.start || !(b.n >= 1)) return false;
  const aid = String(b.id).slice(0, 60), old = list("bang", r => r.aid === aid)[0];
  if (old && old.n >= b.n) { open = old.id; return false; }
  const geo = num(b.lat) && num(b.lon) ? {lat: coarse(b.lat), lon: coarse(b.lon)} : {};
  open = save(Object.assign({}, old || {c: "bang", dog: d.id, aid, src: "mic", by: S.me}, {start: b.start, end: b.end, n: Math.round(b.n), near: Math.round(b.near || 0)}, geo)).id;
  return true;
}
/* rep: {at, lat, lon, exact, loud, freq, src}; šalje samo kad je veza uključena i korisnik potvrdi */
export async function report(rep, recId) {
  const c = cleanReport(rep, Date.now()); let sent = false;
  if (ST.on && !ST.demo) {
    if (!c) throw new Error("old");
    const r = await fetch("/api/bangs/report", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(c)});
    if (!r.ok) throw new Error(r.status === 429 ? "rate" : "net");
    sent = true;
  }
  const old = recId && get(recId), geo = rep.lat != null ? {lat: coarse(rep.lat), lon: coarse(rep.lon)} : {};
  save(Object.assign({}, old || {c: "bang", dog: dog().id, start: rep.at, end: rep.at, n: 1, near: rep.loud === "near" ? 1 : 0, src: "ear"}, {loud: rep.loud, freq: rep.freq}, geo, sent ? {sent: Date.now()} : {}));
  return sent;
}
