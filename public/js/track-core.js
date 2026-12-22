/* Praćenje psa: zajednička logika za aplikaciju i poslužitelj (bez DOM-a).
   Udaljenosti, zone (krug i mnogokut), prijelazi zona, parsiranje lokacija (OsmAnd/Traccar, JSON),
   pojednostavljenje i analiza vremenske crte. */

export const R_EARTH = 6371008.8;
const rad = d => d * Math.PI / 180;

export function dist(a, b) {   // metri, haversine; a/b = {lat, lon}
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat)), x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
/* točka u mnogokutu (ray casting) u lokalnoj ravnini; pts = [[lat, lon], ...] */
export function inPolygon(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [yi, xi] = pts[i], [yj, xj] = pts[j];
    if (((yi > p.lat) !== (yj > p.lat)) && (p.lon < (xj - xi) * (p.lat - yi) / ((yj - yi) || 1e-12) + xi)) inside = !inside;
  }
  return inside;
}
/* udaljenost do ruba zone (pozitivno = unutra), za histerezu */
export function fenceDepth(p, f) {
  if (f.kind === "circle") return f.r - dist(p, {lat: f.lat, lon: f.lon});
  const inside = inPolygon(p, f.pts); let m = Infinity;
  for (let i = 0, j = f.pts.length - 1; i < f.pts.length; j = i++) m = Math.min(m, segDist(p, f.pts[j], f.pts[i]));
  return inside ? m : -m;
}
function segDist(p, a, b) {   // metri do dužine a–b (ekvidistantna projekcija oko p)
  const kx = Math.cos(rad(p.lat)) * R_EARTH * Math.PI / 180, ky = R_EARTH * Math.PI / 180;
  const ax = (a[1] - p.lon) * kx, ay = (a[0] - p.lat) * ky, bx = (b[1] - p.lon) * kx, by = (b[0] - p.lat) * ky;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
export function validFence(f) {
  if (!f || !["circle", "poly"].includes(f.kind) || !["safe", "nogo"].includes(f.mode || "safe")) return false;
  if (f.kind === "circle") return isFinite(f.lat) && isFinite(f.lon) && Math.abs(f.lat) <= 90 && Math.abs(f.lon) <= 180 && f.r >= 10 && f.r <= 50000;
  return Array.isArray(f.pts) && f.pts.length >= 3 && f.pts.length <= 100 && f.pts.every(q => Array.isArray(q) && Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180);
}

/* Prijelazi zona s histerezom i nepreciznošću: izlazak se javlja tek kad je pas jasno vani
   (dubina < -max(15 m, točnost)), a ulazak kad je jasno unutra. state = {fenceId: true/false (unutra)} */
export function evalFences(p, fences, state = {}, opts = {}) {
  const margin = Math.max(opts.margin ?? 15, Math.min(p.acc || 0, 150)), events = [], next = Object.assign({}, state);
  for (const f of fences) {
    if (!f || f.on === false || !validFence(f)) continue;
    const d = fenceDepth(p, f), was = state[f.id];
    let now = was;
    if (d > margin) now = true; else if (d < -margin) now = false; else if (was === undefined) now = d >= 0;
    next[f.id] = now;
    if (was === undefined || was === now) continue;
    const mode = f.mode || "safe";
    if (mode === "safe" && !now) events.push({type: "exit", fence: f.id, name: f.name || "Sigurna zona", depth: d});
    if (mode === "safe" && now) events.push({type: "back", fence: f.id, name: f.name || "Sigurna zona", depth: d});
    if (mode === "nogo" && now) events.push({type: "enter", fence: f.id, name: f.name || "Zabranjena zona", depth: d});
    if (mode === "nogo" && !now) events.push({type: "left", fence: f.id, name: f.name || "Zabranjena zona", depth: d});
  }
  return {state: next, events};
}

/* Parsiranje jedne lokacije: OsmAnd/Traccar Client (?id&lat&lon&timestamp...), Traccar JSON (location.coords) ili naš JSON */
export function parseFix(q) {
  if (!q) return null;
  const g = k => q[k] ?? (q.get ? q.get(k) : undefined);
  let lat, lon, t, acc, alt, spd, brg, batt, src = g("src") || "osmand";
  const loc = g("location");
  if (loc && typeof loc === "object") {   // Traccar Client JSON
    const c = loc.coords || {}; lat = +c.latitude; lon = +c.longitude; acc = +c.accuracy; alt = +c.altitude; spd = c.speed == null ? NaN : +c.speed * 3.6; brg = +c.heading;   // m/s → km/h
    t = Date.parse(loc.timestamp); batt = loc.battery ? +loc.battery.level * (loc.battery.level <= 1 ? 100 : 1) : undefined; src = "traccar";
  } else {
    lat = +(g("lat") ?? g("latitude")); lon = +(g("lon") ?? g("lng") ?? g("longitude"));
    const ts = g("timestamp") ?? g("t") ?? g("time");
    t = ts === undefined || ts === "" ? Date.now() : /^\d+(\.\d+)?$/.test(String(ts)) ? (+ts < 1e11 ? +ts * 1000 : +ts) : Date.parse(ts);
    acc = +(g("accuracy") ?? g("acc") ?? g("hdop")); alt = +(g("altitude") ?? g("alt")); spd = g("spd") != null && g("spd") !== "" ? +g("spd") : g("speed") != null && g("speed") !== "" ? +g("speed") * 1.852 : NaN; /* spd = km/h; OsmAnd/Traccar speed = čvorovi */ brg = +(g("bearing") ?? g("heading") ?? g("brg"));
    batt = g("batt") ?? g("battery") ?? g("batteryLevel");
    batt = batt === undefined || batt === "" ? undefined : +batt;
  }
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return null;
  if (!isFinite(t)) t = Date.now();
  const now = Date.now(); if (t > now + 120000) t = now;                 // sat uređaja u budućnosti
  const num = (v, lo, hi) => isFinite(v) && v >= lo && v <= hi ? Math.round(v * 100) / 100 : null;
  return {lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6, t: Math.round(t), acc: num(acc, 0, 100000), alt: num(alt, -500, 9000),
    spd: num(spd, 0, 200), brg: num(brg, 0, 360), batt: num(batt, 0, 100), src: String(src).slice(0, 12)};
}

/* Pojednostavljenje putanje (Douglas–Peucker u metrima) */
export function simplify(pts, tol = 8) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist({lat: pts[i].lat, lon: pts[i].lon}, [pts[a].lat, pts[a].lon], [pts[b].lat, pts[b].lon]); if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/* Analiza dana: ukupna udaljenost, zadržavanja (≥ minStay min u krugu od rStay m), najveća udaljenost od doma */
export function analyse(pts, opts = {}) {
  const rStay = opts.rStay || 40, minStay = (opts.minStay || 5) * 60000, home = opts.home;
  let km = 0, maxHome = 0; const stays = [];
  const clean = pts.filter((p, i) => i === 0 || !(p.acc > 200));   // izbaci jako neprecizne
  for (let i = 1; i < clean.length; i++) { const d = dist(clean[i - 1], clean[i]); if (d < 5000) km += d; }
  if (home) for (const p of clean) maxHome = Math.max(maxHome, dist(home, p));
  let s = 0;
  while (s < clean.length) {
    let e = s; const c = clean[s];
    while (e + 1 < clean.length && dist(c, clean[e + 1]) <= rStay) e++;
    if (clean[e].t - clean[s].t >= minStay) { stays.push({lat: c.lat, lon: c.lon, from: clean[s].t, to: clean[e].t}); s = e + 1; } else s++;
  }
  return {dist: Math.round(km), maxHome: Math.round(maxHome), stays, n: clean.length, from: clean[0] && clean[0].t, to: clean.length ? clean[clean.length - 1].t : null};
}
const dec = (() => { try { return /^en/.test(document.documentElement.lang) ? "." : ","; } catch (e) { return ","; } })();
export const fmtDist = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", dec) + " km" : Math.round(m) + " m";
export function ago(t, now = Date.now()) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "upravo"; if (s < 3600) return `prije ${Math.round(s / 60)} min`;
  if (s < 86400) { const h = Math.round(s / 3600); return `prije ${h} h`; }
  const d = Math.round(s / 86400); return `prije ${d} ${d === 1 ? "dan" : "dana"}`;
}
const EV_HR = {
  exit: (dog, f) => `⚠️ ${dog} je izašao iz zone „${f}”`,
  back: (dog, f) => `✅ ${dog} se vratio u zonu „${f}”`,
  enter: (dog, f) => `⛔ ${dog} je ušao u zabranjenu zonu „${f}”`,
  left: (dog, f) => `✅ ${dog} je izašao iz zabranjene zone „${f}”`,
  battery: (dog, b) => `🔋 Baterija tragača (${dog}) je na ${b} %`,
  stale: (dog, m) => `📡 Tragač (${dog}) se ne javlja ${m} min`,
  test: dog => `🔔 Probna obavijest: praćenje (${dog}) radi.`,
  dog: "Pas"
};
const EV_EN = {
  exit: (dog, f) => `⚠️ ${dog} has left the zone “${f}”`,
  back: (dog, f) => `✅ ${dog} is back in the zone “${f}”`,
  enter: (dog, f) => `⛔ ${dog} has entered the no-go zone “${f}”`,
  left: (dog, f) => `✅ ${dog} has left the no-go zone “${f}”`,
  battery: (dog, b) => `🔋 Tracker battery (${dog}) is at ${b}%`,
  stale: (dog, m) => `📡 Tracker (${dog}) hasn’t reported for ${m} min`,
  test: dog => `🔔 Test notification: tracking (${dog}) works.`,
  dog: "Dog"
};
/* tekst obavijesti na jeziku uređaja (postavka lang: "hr" | "en") */
export const evText = lang => lang === "en" ? EV_EN : EV_HR;
export const EVENT_TEXT = EV_HR;
