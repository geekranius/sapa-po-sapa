/* Pucnjava: vlastite bilješke o tome što je čuo korisnik ili mobitel (Android). Sve ostaje u aplikaciji.
   Dojave građana su na Šapokalipsi (nezavisna karta): aplikacija ih ne čita i ne šalje, samo vodi na njihovu kartu ili je ugradi. */
import { S, list, save, get, dog } from "./core.js";
import { coarse } from "./bang-core.js";

export const SITE = "https://sapokalipsa.com", MAP = SITE + "/karta", EMBED = SITE + "/embed";
export const heard = () => list("bang", r => !dog() || r.dog === dog().id).sort((a, b) => b.end - a.end);
const locate = () => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res([p.coords.latitude, p.coords.longitude]), () => res(null), {maximumAge: 120000, timeout: 8000});
});
let open = null;   // bilješka koju treba odmah otvoriti (dodir na obavijest na Androidu)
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
/* nova bilješka ili dopuna postojeće: {loud, freq} */
export async function note(v, recId) {
  const old = recId && get(recId);
  if (old) return save(Object.assign({}, old, v));
  const at = Date.now(), d = dog().id, p = await locate();
  return save(Object.assign({c: "bang", dog: d, start: at, end: at, n: 1, near: v.loud === "near" ? 1 : 0, src: "ear"}, v, p ? {lat: coarse(p[0]), lon: coarse(p[1])} : {}));
}
