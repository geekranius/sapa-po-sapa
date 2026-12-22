/* Garmin sat: automatski uvoz šetnji preko Garminovog osobnog API ključa (Garmin Connect Personal API).
   - Korisnik jednom napravi ključ na connect.garmin.com (Postavke → Personal API Key) i zalijepi ga u aplikaciju.
     Ključ ostaje samo na ovom uređaju (kao AI ključ); besplatno, bez odobrenja i bez dodatne aplikacije.
   - Ključ → pristupni token (24 h) → popis zadnjih aktivnosti → izvorna .FIT datoteka (ZIP) → šetnja s trasom.
   - Garmin ne dopušta poziv iz preglednika (CORS), pa zahtjevi idu kroz /api/proxy; poslužitelj ništa ne sprema.
   - Uvozi se kad se aplikacija otvori, vrati na zaslon ili dobije internet (najviše svakih 15 min) i na „Uvezi sada”. */
import { local, list, save, dog, get } from "./core.js";
import { parseTrack, thin } from "./tracks.js";

const HOST = "https://personal.connectapi.garmin.com";
export const KEY_URL = "https://connect.garmin.com/app/settings/personalApiToken";
export const TYPES = {walk: /walk/, hike: /hik|mountaineer/, run: /run/, other: /^(other|uncategorized|generic)$|dog/};
const via = url => "/api/proxy?url=" + encodeURIComponent(url);
export const cfg = () => local.get("garmin", null);
export const connected = () => !!(cfg() && cfg().key);
const put = c => local.set("garmin", c);
const err = (code, msg) => Object.assign(new Error(msg || code), {code});

async function token(c, force) {
  if (!force && c.tok && c.tokExp > Date.now() + 60e3) return c.tok;
  const r = await fetch(via(HOST + "/personalapitoken-service/personal-api/personal-api-key/token"), {method: "POST", headers: {authorization: "ApiKey " + c.key}});
  if (r.status === 400 || r.status === 401 || r.status === 403) throw err("key");
  if (r.status === 429) throw err("rate");
  if (!r.ok) throw err("net", "HTTP " + r.status);
  let t = (await r.text()).trim();   // Garmin vraća sam JWT kao tekst (za svaki slučaj podržan je i JSON)
  try { const j = JSON.parse(t); t = typeof j === "string" ? j : j.access_token || j.accessToken || j.token || ""; } catch (e) {}
  if (!t) throw err("net", "token");
  c.tok = t; c.tokExp = Date.now() + 23 * 3600e3; put(c); return t;
}
async function api(c, path, raw) {
  const go = async t => fetch(via(HOST + path), {headers: {authorization: "Bearer " + t}});
  let r = await go(await token(c));
  if (r.status === 401) r = await go(await token(c, true));
  if (r.status === 401 || r.status === 403) throw err("key");
  if (r.status === 429) throw err("rate");
  if (!r.ok) throw err("net", "HTTP " + r.status);
  return raw ? r.arrayBuffer() : r.json();
}
const typeKey = a => String((a.activityType && (a.activityType.typeKey || a.activityType)) || a.activityTypeKey || "").toLowerCase();
const startOf = a => Number(a.beginTimestamp) || Date.parse(String(a.startTimeGMT || "").replace(" ", "T") + "Z") || Date.parse(String(a.startTimeLocal || "").replace(" ", "T")) || 0;
const wanted = (a, types) => { const k = typeKey(a); return !/indoor|treadmill|virtual/.test(k) && (types || ["walk", "hike"]).some(t => TYPES[t] && TYPES[t].test(k)); };

/* prvo povezivanje: provjera ključa i koliko je šetnji spremno za uvoz */
export async function connect(key, opts = {}) {
  key = String(key || "").trim(); if (key.length < 16 || /\s/.test(key)) throw err("format");
  const c = {key, types: opts.types || ["walk", "hike"], dog: opts.dog || (dog() && dog().id), since: Date.now() - 14 * 86400e3, last: 0, err: ""};
  const acts = await api(c, "/activitylist-service/activities/search/activities?start=0&limit=20");
  put(c);
  return {found: (Array.isArray(acts) ? acts : []).filter(a => wanted(a, c.types)).length};
}
export function disconnect() { local.set("garmin", null); }
export function setOpts(o) { const c = cfg(); if (c) put(Object.assign(c, o)); }

let busy = false;
/* ---------- šetnja iz koraka: kad aktivnost nije pokrenuta na satu ----------
   Garmin broji korake cijeli dan u odsječcima od 15 min. Za odabrani dan dohvati odsječke i dnevni zbroj
   (za duljinu koraka), predloži razdoblja hodanja, a vlasnik jednim dodirom doda šetnju (bez trase). */
async function displayName(c) {
  if (c.dn) return c.dn;
  const j = await api(c, "/userprofile-service/socialProfile");
  const dn = j && (j.displayName || j.userName); if (!dn) throw err("steps");
  c.dn = dn; put(c); return dn;
}
const gmt = v => Date.parse(String(v || "").replace(" ", "T").replace(/(\.\d+)?$/, "") + "Z");
export async function stepsDay(date) {
  const c = cfg(); if (!c || !c.key) throw err("key");
  let dn, rows, sum = null;
  try { dn = await displayName(c); rows = await api(c, `/wellness-service/wellness/dailySummaryChart/${encodeURIComponent(dn)}?date=${date}`); }
  catch (e) { if (e.code === "key" || e.code === "rate") throw e.code === "key" ? err("steps") : e; throw e; }
  try { sum = await api(c, `/usersummary-service/usersummary/daily/${encodeURIComponent(dn)}?calendarDate=${date}`); } catch (e) {}
  const b = (Array.isArray(rows) ? rows : []).map(r => ({t: gmt(r.startGMT), end: gmt(r.endGMT), steps: Number(r.steps) || 0, lvl: String(r.primaryActivityLevel || "")}))
    .filter(r => r.t && r.end > r.t).sort((a, z) => a.t - z.t);
  const totS = sum && Number(sum.totalSteps), totD = sum && Number(sum.totalDistanceMeters);
  const stride = totS > 500 && totD > 0 ? Math.min(1.1, Math.max(.45, totD / totS)) : .72;
  return {buckets: b, stride, total: totS || b.reduce((a, r) => a + r.steps, 0)};
}
/* uzastopni odsječci s barem MIN koraka = jedno hodanje; kraći prekid (jedan tihi odsječak) ne prekida šetnju */
export function walkSpans(b, min = 350) {
  const out = []; let cur = null, gap = null;   // gap = jedan tihi odsječak; broji se samo ako se hodanje nastavi
  for (const r of b) {
    if (r.steps >= min) { if (cur) { if (gap) cur.steps += gap.steps; cur.end = r.end; cur.steps += r.steps; } else cur = {start: r.t, end: r.end, steps: r.steps}; gap = null; }
    else if (cur && !gap) gap = r;
    else if (cur) { out.push(cur); cur = null; gap = null; }
  }
  if (cur) out.push(cur);
  return out.filter(x => x.steps >= 1200 || x.end - x.start >= 30 * 60e3);
}
export function stepsIn(b, from, to) {
  let n = 0; for (const r of b) { const ov = Math.min(r.end, to) - Math.max(r.t, from); if (ov > 0) n += r.steps * ov / (r.end - r.t); }
  return Math.round(n);
}

export async function sync({force = false} = {}) {
  const c = cfg(); if (!c || !c.key || busy || !navigator.onLine) return {n: 0, skip: true};
  if (!force && c.last && Date.now() - c.last < 15 * 60e3) return {n: 0, skip: true};
  busy = true;
  try {
    let acts = await api(c, "/activitylist-service/activities/search/activities?start=0&limit=40");
    acts = Array.isArray(acts) ? acts : (acts && (acts.activityList || acts.activities)) || [];
    const walks = list("walk"), have = new Set(walks.map(w => w.gid).filter(Boolean));
    const target = get(c.dog) && !get(c.dog).x ? c.dog : (dog() && dog().id);
    const todo = acts.filter(a => a && a.activityId != null && wanted(a, c.types) && startOf(a) >= (c.since || 0) && !have.has(String(a.activityId)))
      .sort((a, b) => startOf(a) - startOf(b));
    let n = 0;
    for (const a of todo) {
      const s0 = startOf(a);
      if (walks.some(w => w.dog === target && Math.abs((w.start || 0) - s0) < 3 * 60e3)) continue;   // već uvezeno ručno (GPX/FIT)
      let tr = null; try { tr = await parseTrack("a.zip", await api(c, "/download-service/files/activity/" + encodeURIComponent(a.activityId), true)); } catch (e) { if (e.code === "key") throw e; }
      const start = (tr && tr.start) || s0, dur = Math.round((tr && tr.dur) || Number(a.duration) || Number(a.elapsedDuration) || 0);
      save({c: "walk", dog: target, start, end: start + dur * 1000, dur, dist: Math.round((tr && tr.dist) || Number(a.distance) || 0),
        track: tr && tr.pts.length > 1 ? thin(tr.pts).map(p => [p[0], p[1]]) : [], media: [], trainings: [], source: "garmin", gid: String(a.activityId), name: String(a.activityName || "").slice(0, 80)});
      n++;
    }
    Object.assign(c, {last: Date.now(), err: ""}); put(c);
    /* za poruku kad nema novih šetnji: zadnja aktivnost na satu i je li preskočena zbog vrste */
    const recent = acts.filter(a => a && a.activityId != null).sort((a, b) => startOf(b) - startOf(a))[0];
    return {n, latest: recent ? {t: startOf(recent), type: typeKey(recent), wanted: wanted(recent, c.types), name: String(recent.activityName || "")} : null};
  } catch (e) { const c2 = cfg(); if (c2) { c2.err = e.code || "net"; c2.last = Date.now(); put(c2); } throw e; }
  finally { busy = false; }
}
