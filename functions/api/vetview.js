// /api/vetview/<id>/<n> — privremeni uvid za veterinara (Karta za veterinara → „Pokaži veterinaru”).
// Aplikacija sadržaj šifrira na uređaju vlasnika (AES-GCM); ključ je u dijelu poveznice iza # i nikad ne stiže ovamo.
// Dijelovi: 0 = karta (JSON), 1… = priloženi nalazi. Sve istječe 24 sata nakon prvog dijela; vlasnik briše ranije svojim ključem.
import { RL_TABLE, rate, rlKey, clientIp, safeEqual, sha256hex } from "./guard.js";

export const TTL = 24 * 3600e3, MAX_PART = 1500000, MAX_PARTS = 6;
const PUT_HOUR = 60, GET_MIN = 120, OWN_MIN = 60;
const SCHEMA = [`CREATE TABLE IF NOT EXISTS vetview(id TEXT, n INTEGER, oh TEXT, exp INTEGER, opened INTEGER DEFAULT 0, data BLOB, PRIMARY KEY(id, n))`, `CREATE INDEX IF NOT EXISTS vetview_exp ON vetview(exp)`, RL_TABLE];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }
const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const ID = /^[A-Za-z0-9_-]{24}$/, TOKEN = /^[A-Za-z0-9_-]{43}$/;

export async function handle(request, env) {
  if (!env.DB) return J({error: "db"}, 503);
  await init(env.DB); const db = env.DB, now = Date.now(), m = request.method;
  const [id, ns, more] = new URL(request.url).pathname.replace(/^\/api\/vetview\/?/, "").split("/"), n = /^\d$/.test(ns || "") ? +ns : -1;
  if (!ID.test(id || "") || more !== undefined || (ns !== undefined && (n < 0 || n >= MAX_PARTS))) return J({error: "link"}, 400);
  /* veterinar: čita bez prijave, dok nije isteklo */
  if (m === "GET" && n >= 0) {
    if (!(await rate(db, await rlKey("vv-get", clientIp(request)), GET_MIN, 60000))) return J({error: "rate"}, 429);
    const r = await db.prepare("SELECT data, exp FROM vetview WHERE id = ? AND n = ? AND exp > ?").bind(id, n, now).first();
    if (!r) return J({error: "gone"}, 404);
    if (n === 0) await db.prepare("UPDATE vetview SET opened = ? WHERE id = ? AND n = 0 AND opened = 0").bind(now, id).run();
    return new Response(new Uint8Array(r.data), {headers: {"content-type": "application/octet-stream", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-expires": String(r.exp)}});
  }
  /* vlasnik: ključ za upravljanje (nije u poveznici) */
  const tok = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!TOKEN.test(tok)) return J({error: "key"}, 401);
  const oh = await sha256hex(tok), first = await db.prepare("SELECT oh, exp, MAX(opened) opened FROM vetview WHERE id = ? AND exp > ? GROUP BY id").bind(id, now).first();
  if (first && !safeEqual(first.oh, oh)) return J({error: "key"}, 401);
  if (m === "PUT" && n >= 0) {
    if ((+request.headers.get("content-length") || 0) > MAX_PART) return J({error: "size"}, 413);
    if (!(await rate(db, await rlKey("vv-put", clientIp(request)), PUT_HOUR, 3600e3))) return J({error: "rate"}, 429);
    const body = await request.arrayBuffer(); if (body.byteLength > MAX_PART) return J({error: "size"}, 413); if (body.byteLength < 29) return J({error: "data"}, 400);
    const exp = first ? first.exp : now + TTL;
    const w = await db.prepare("INSERT INTO vetview(id, n, oh, exp, data) VALUES(?, ?, ?, ?, ?) ON CONFLICT(id, n) DO NOTHING").bind(id, n, oh, exp, body).run();
    return w.meta.changes ? J({ok: true, exp}) : J({error: "exists"}, 409);
  }
  if (ns !== undefined) return J({error: "method"}, 405);
  if (!(await rate(db, await rlKey("vv-own", clientIp(request)), OWN_MIN, 60000))) return J({error: "rate"}, 429);
  if (m === "GET") return first ? J({exp: first.exp, opened: first.opened}) : J({error: "gone"}, 404);
  if (m === "DELETE") { await db.prepare("DELETE FROM vetview WHERE id = ? AND oh = ?").bind(id, oh).run(); return J({ok: true}); }
  return J({error: "method"}, 405);
}
/* cron: istekle karte se brišu (čitanje ih odbija odmah po isteku) */
export async function scheduled(env) { if (!env.DB) return; await init(env.DB); await env.DB.prepare("DELETE FROM vetview WHERE exp <= ?").bind(Date.now()).run(); }
