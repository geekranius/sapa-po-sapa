// /api/bangs: veza sa Šapokalipsom (sapokalipsa.com). ISKLJUČENA dok autori ne pristanu: bez varijabli SAPOKALIPSA_URL i
// SAPOKALIPSA_KEY poslužitelj njihovoj stranici ne šalje nijedan zahtjev, a aplikaciji vraća {on: false}.
//   GET  /api/bangs/status                 → {on}
//   GET  /api/bangs/near?lat=45.8&lon=16   → {on, reports: [{id, at, lat, lon, r, n, loud}]}   (lat i lon: kvadrat od 0,1°)
//   POST /api/bangs/report                 → {ok} (samo prijava koju je korisnik potvrdio)
// Prijedlog ugovora s njihove strane (test: tests/bangs.mjs; kad stigne pravi opis, mijenjaju se samo fetchReports i sendReport):
//   GET  {URL}/reports?bbox=jug,zapad,sjever,istok → {reports: [{id, at, lat, lon, r, count, loud}]}    POST {URL}/reports
import { rate, clientIp, rlKey, appOrigin, RL_TABLE } from "./guard.js";
import { cleanReport, tile, MAX_AGE } from "../../public/js/bang-core.js";

const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const on = env => !!(env.SAPOKALIPSA_URL && env.SAPOKALIPSA_KEY);
const head = env => ({authorization: "Bearer " + env.SAPOKALIPSA_KEY, "content-type": "application/json", "user-agent": "paw-to-paw"});
const MARGIN = .2;   // najveći polumjer upozorenja u aplikaciji je 10 km

async function fetchReports(env, lat, lon) {
  const bbox = [lat - MARGIN, lon - MARGIN, lat + .1 + MARGIN, lon + .1 + MARGIN].map(v => v.toFixed(1)).join(",");
  const r = await fetch(`${env.SAPOKALIPSA_URL}/reports?bbox=${bbox}`, {headers: head(env), signal: AbortSignal.timeout(8000)});
  if (!r.ok) throw new Error("Šapokalipsa " + r.status);
  const j = await r.json(), now = Date.now(), num = v => typeof v === "number" && isFinite(v);
  return (Array.isArray(j.reports) ? j.reports : []).filter(x => x && num(x.at) && num(x.lat) && num(x.lon) && now - x.at < MAX_AGE).slice(0, 500)
    .map(x => ({id: String(x.id).slice(0, 80), at: x.at, lat: x.lat, lon: x.lon, r: Math.min(2000, Math.max(50, num(x.r) ? x.r : 450)), n: num(x.count) ? Math.max(1, Math.round(x.count)) : 1, loud: x.loud === "near" || x.loud === "far" ? x.loud : undefined}));
}
async function sendReport(env, rep) {
  const r = await fetch(env.SAPOKALIPSA_URL + "/reports", {method: "POST", headers: head(env), body: JSON.stringify(rep), signal: AbortSignal.timeout(8000)});
  if (!r.ok) throw new Error("Šapokalipsa " + r.status);
}

/* isto područje pitamo njih najviše jednom u minuti, koliko god korisnika bilo */
const cache = new Map();
async function near(env, lat, lon) {
  const k = lat + "," + lon, c = cache.get(k), now = Date.now();
  if (c && now - c.t < 60000) return c.p;
  if (cache.size > 300) cache.clear();
  const p = fetchReports(env, lat, lon); cache.set(k, {t: now, p});
  p.catch(() => { if (cache.get(k)?.p === p) cache.set(k, {t: now - 45000, p}); });   // nakon greške pokušaj tek za 15 s
  return p;
}
let ready = false;
async function allowed(env, req, scope, max, win) {
  if (!env.DB) return false;
  if (!ready) { await env.DB.prepare(RL_TABLE).run(); ready = true; }
  return rate(env.DB, await rlKey(scope, clientIp(req)), max, win);
}

export async function handle(req, env) {
  const u = new URL(req.url), p = u.pathname.slice("/api/bangs".length);
  if (p === "/status" && req.method === "GET") return J({on: on(env)});
  if (p === "/near" && req.method === "GET") {
    if (!on(env)) return J({on: false, reports: []});
    const q = k => u.searchParams.get(k) ? Number(u.searchParams.get(k)) : NaN, lat = tile(q("lat")), lon = tile(q("lon"));
    if (!(Math.abs(lat) <= 85) || !(Math.abs(lon) <= 180)) return J({error: "lat, lon"}, 400);
    if (!(await allowed(env, req, "bang-near", 120, 3600e3))) return J({error: "Previše zahtjeva"}, 429);
    try { return J({on: true, reports: await near(env, lat, lon)}); } catch (e) { console.error(e); return J({on: true, error: "upstream"}, 502); }
  }
  if (p === "/report" && req.method === "POST") {
    if (!on(env)) return J({error: "off"}, 503);
    if (!appOrigin(req)) return J({error: "origin"}, 403);
    const raw = await req.text(); let b = null; if (raw.length < 2000) try { b = JSON.parse(raw); } catch (e) {}
    const rep = cleanReport(b, Date.now()); if (!rep) return J({error: "Neispravna prijava"}, 400);
    if (!(await allowed(env, req, "bang-rep", 6, 3600e3))) return J({error: "Previše zahtjeva"}, 429);
    try { await sendReport(env, rep); cache.clear(); return J({ok: true}); } catch (e) { console.error(e); return J({error: "upstream"}, 502); }
  }
  return new Response("Not found", {status: 404});
}
