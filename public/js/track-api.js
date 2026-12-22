/* Praćenje: klijent za /api/track, karta (Leaflet, učitava se tek kad zatreba) i obavijesti (Web Push) */
import { t, lang } from "./i18n.js";
const B = "/api/track";

async function req(path, {method = "GET", key, body} = {}) {
  const h = {}; if (body) h["content-type"] = "application/json"; if (key) h.authorization = "Bearer " + key;
  let r;
  try { r = await fetch(B + path, {method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: "no-store"}); }
  catch (e) { throw new Error(t("Nema veze s poslužiteljem praćenja")); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(t(j.error || ("HTTP " + r.status))), {status: r.status});
  return j;
}
/* s = {id, key, ingest} (tajne ključeve uređaja dijeli kućanstvo preko Google Drivea) */
export const api = {
  create: (name, dog) => req("/new", {method: "POST", body: {name, dog, lang}}),
  info: s => req("/" + s.id, {key: s.key}),
  pos: (s, from, to, limit = 4000) => req(`/${s.id}/pos?from=${Math.round(from)}&to=${Math.round(to)}&limit=${limit}`, {key: s.key}),
  fences: (s, fences) => req(`/${s.id}/fences`, {method: "PUT", key: s.key, body: {fences}}),
  settings: (s, v) => req(`/${s.id}/settings`, {method: "PUT", key: s.key, body: Object.assign({lang}, v)}),
  rotate: s => req(`/${s.id}/rotate`, {method: "POST", key: s.key}),
  alerts: (s, since = 0) => req(`/${s.id}/alerts?since=${since}`, {key: s.key}),
  share: (s, hours) => req(`/${s.id}/share`, {method: "POST", key: s.key, body: {hours}}),
  unshare: s => req(`/${s.id}/share`, {method: "DELETE", key: s.key}),
  test: s => req(`/${s.id}/test`, {method: "POST", key: s.key}),
  del: s => req("/" + s.id, {method: "DELETE", key: s.key}),
  ingest: (ingestToken, fixes) => req("/ingest", {method: "POST", key: ingestToken, body: {fixes}}),
  shared: token => req("/share/" + encodeURIComponent(token)),
  /* FindHub Guard bridge (zasebna Android aplikacija) */
  fhStart: (key, name) => req("/findhub/start", {method: "POST", body: {key, name}}),
  fhState: (b) => req("/findhub/" + encodeURIComponent(b.bridgeId), {key: b.key}),
  fhCode: (b) => req("/findhub/" + encodeURIComponent(b.bridgeId) + "/code", {method: "PUT", key: b.key}),
  fhSelection: (b, tags) => req("/findhub/" + encodeURIComponent(b.bridgeId) + "/selection", {method: "PUT", key: b.key, body: {tags}}),
  fhDel: (b) => req("/findhub/" + encodeURIComponent(b.bridgeId), {method: "DELETE", key: b.key})
};
export const osmandBase = () => location.origin + B + "/osmand";
export const osmandUrl = ing => osmandBase() + "?id=" + encodeURIComponent(ing);

/* ---------- karta ---------- */
let lp = null;
export function leaflet() {
  if (window.L && window.L.map) return Promise.resolve(window.L);
  return lp || (lp = new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/vendor/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "/vendor/leaflet/leaflet.js"; s.onload = () => res(window.L); s.onerror = () => { lp = null; rej(new Error(t("Karta se nije učitala"))); }; document.head.appendChild(s);
  }));
}
export function baseMap(LF, el, center = [45.815, 15.982], zoom = 13) {
  const m = LF.map(el, {zoomControl: true, attributionControl: true}).setView(center, zoom);
  LF.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m);
  return m;
}
export const pawIcon = (LF, color = "#ff6b4a", label = "") => LF.divIcon({className: "pawpin", iconSize: [38, 46], iconAnchor: [19, 44],
  html: `<svg viewBox="0 0 38 46" width="38" height="46" aria-hidden="true"><path d="M19 45C19 45 3 28 3 17a16 16 0 0 1 32 0c0 11-16 28-16 28z" fill="${color}" stroke="#fff" stroke-width="2.5"/><g fill="#fff"><ellipse cx="19" cy="21" rx="6" ry="5"/><circle cx="12" cy="14" r="2.6"/><circle cx="17" cy="10.5" r="2.6"/><circle cx="22.5" cy="10.5" r="2.6"/><circle cx="27" cy="14" r="2.6"/></g></svg>${label ? `<span>${label}</span>` : ""}`});
export function drawFence(LF, map, f, opts = {}) {
  const col = f.mode === "nogo" ? "#e5484d" : "#2f9e6b", st = {color: col, weight: 2, fillOpacity: .12, dashArray: f.on === false ? "6 6" : null};
  const lay = f.kind === "poly" ? LF.polygon(f.pts.map(p => [p[0], p[1]]), st) : LF.circle([f.lat, f.lon], Object.assign({radius: f.r}, st));
  if (f.name) lay.bindTooltip(f.name, {permanent: !!opts.labels, direction: "center", className: "fencetip"});
  return lay.addTo(map);
}

/* ---------- obavijesti (Web Push bez sadržaja; service worker dohvaća što se dogodilo) ---------- */
const b64u = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function cfgCache() { return caches.open("sapa-cfg"); }
export async function pushState() {
  try { const c = await cfgCache(), r = await c.match("/__tracksub"); return r ? await r.json() : null; } catch (e) { return null; }
}
export async function pushSubscribe(trackers) {
  if (!pushSupported()) throw new Error(t("Ovaj preglednik ne podržava obavijesti"));
  const perm = await Notification.requestPermission(); if (perm !== "granted") throw new Error(t("Obavijesti nisu dopuštene u pregledniku"));
  const reg = await navigator.serviceWorker.ready, {key} = await req("/vapid");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u(key)});
  const j = await req("/sub", {method: "POST", body: {endpoint: sub.endpoint, trackers: trackers.map(s => ({id: s.id, key: s.key}))}});
  const c = await cfgCache(); await c.put("/__tracksub", new Response(JSON.stringify({sid: j.sid, secret: j.secret, lang, n: j.trackers.length, since: Date.now()}), {headers: {"content-type": "application/json"}}));
  return j;
}
export async function pushUnsubscribe() {
  const st = await pushState(); if (st) await req("/sub", {method: "DELETE", body: {sid: st.sid, secret: st.secret}}).catch(() => {});
  const c = await cfgCache(); await c.delete("/__tracksub");
  /* pretplatu preglednika zadrži ako je koriste obavijesti o cijenama (Kupnja i cijene) */
  try { if (!(await c.match("/__pricesub"))) { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } } catch (e) {}
}
