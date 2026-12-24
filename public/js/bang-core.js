/* Pucnjava: čista pravila (bez preglednika), ista kao u android/…/BangLog.kt. */
const R = Math.PI / 180;
export function distance(a, b) {
  const dl = (b[0] - a[0]) * R, dn = (b[1] - a[1]) * R, h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dn / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
/* smjer od a prema b u stupnjevima (0 = sjever, 90 = istok) */
export function bearing(a, b) {
  const y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R);
  return (Math.atan2(y, x) / R + 360) % 360;
}
export const COMPASS = {hr: ["sjever", "sjeveroistok", "istok", "jugoistok", "jug", "jugozapad", "zapad", "sjeverozapad"], en: ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]};
export const compass = deg => Math.round(deg / 45) % 8;
/* poslužitelju ide samo kvadrat od 0,1° (oko 8 × 11 km) */
export const tile = v => Math.floor(v * 10 + 1e-9) / 10;
/* „negdje oko mene” ≈ 0,8 × 1,1 km; „točno mjesto” ≈ 80 × 110 m */
export const coarse = v => Math.round(v * 100) / 100;
export const spot = v => Math.round(v * 1000) / 1000;

export const MAX_AGE = 3 * 3600e3, ALERT_AGE = 30 * 60e3, LINK_AGE = 3600e3;
/* prijave unutar polumjera, najbliža prva; here = [lat, lon] */
export function nearby(reports, here, radius, now) {
  return reports.map(r => { const d = distance(here, [r.lat, r.lon]); return Object.assign({}, r, {d, here: d <= r.r, dir: compass(bearing(here, [r.lat, r.lon]))}); })
    .filter(r => now - r.at <= MAX_AGE && r.at - now < 120e3 && r.d <= radius + r.r).sort((a, b) => a.d - b.d);
}
/* o čemu obavijestiti: svježe i još neviđeno, jedna obavijest za najbližu */
export function toAlert(list, seen, now) {
  const fresh = list.filter(r => now - r.at <= ALERT_AGE && !seen.includes(r.id));
  return {hit: fresh[0] || null, seen: seen.concat(fresh.map(r => r.id)).slice(-200)};
}
/* provjera prijave prije slanja (koriste je aplikacija i poslužitelj); vraća očišćenu prijavu ili null */
export function cleanReport(b, now) {
  if (!b || typeof b !== "object") return null;
  const lat = Number(b.lat), lon = Number(b.lon), at = Number(b.at);
  if (b.lat == null || b.lon == null || !(Math.abs(lat) <= 85) || !(Math.abs(lon) <= 180) || !(at <= now + 120e3 && at >= now - LINK_AGE)) return null;
  const exact = b.exact === true, f = exact ? spot : coarse, pick = (v, l) => l.includes(v) ? v : undefined;
  return {id: /^[A-Za-z0-9-]{6,60}$/.test(b.id) ? b.id : undefined, at: Math.min(at, now), lat: f(lat), lon: f(lon), r: exact ? 65 : 450, exact, loud: pick(b.loud, ["near", "far"]), freq: pick(b.freq, ["once", "few", "many"]), src: pick(b.src, ["ear", "mic"]) || "ear"};
}
/* izmišljene prijave za pregled dok veza nije uključena (uvijek označene kao primjer) */
export const demoReports = (here, now) => [[.0075, .009, 4, 65, 3, "near"], [-.012, -.016, 11, 450, 1, "far"], [.028, .035, 38, 450, 5, undefined], [-.041, .02, 95, 65, 2, "far"]]
  .map(([a, b, m, r, n, loud], i) => ({id: "demo-" + i, at: now - m * 60e3, lat: here[0] + a, lon: here[1] + b, r, n, loud}));
