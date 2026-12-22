// /api/track/* — praćenje psa (Cloudflare D1, binding DB).
// Prijem lokacija (OsmAnd/Traccar Client, JSON serije iz aplikacije, mostova za Find Hub), zone na poslužitelju,
// upozorenja (Web Push s VAPID-om, Telegram), link uživo za pomagače, dnevno čišćenje (cron).
import { parseFix, evalFences, validFence, evText } from "../../public/js/track-core.js";
import { RL_TABLE, rate, rlKey, clientIp, safeEqual } from "./guard.js";

const SCHEMA = [
  RL_TABLE,
  `CREATE TABLE IF NOT EXISTS trk(id TEXT PRIMARY KEY, keyhash TEXT, ingest TEXT UNIQUE, name TEXT, dog TEXT, fences TEXT DEFAULT '[]', state TEXT DEFAULT '{}', last TEXT, settings TEXT DEFAULT '{}', flags TEXT DEFAULT '{}', created INTEGER, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS pos(trk TEXT, t INTEGER, lat REAL, lon REAL, acc REAL, alt REAL, spd REAL, brg REAL, batt REAL, src TEXT)`,
  `CREATE INDEX IF NOT EXISTS pos_trk_t ON pos(trk, t)`,
  `CREATE TABLE IF NOT EXISTS alert(id INTEGER PRIMARY KEY, trk TEXT, t INTEGER, type TEXT, msg TEXT, lat REAL, lon REAL)`,
  `CREATE INDEX IF NOT EXISTS alert_trk_t ON alert(trk, t)`,
  `CREATE TABLE IF NOT EXISTS sub(sid TEXT PRIMARY KEY, secret TEXT, endpoint TEXT UNIQUE, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS subtrk(sid TEXT, trk TEXT, PRIMARY KEY(sid, trk))`,
  `CREATE TABLE IF NOT EXISTS share(token TEXT PRIMARY KEY, trk TEXT, exp INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS fh_bridge(id TEXT PRIMARY KEY, name TEXT, owner_hash TEXT, code_hash TEXT, code_exp INTEGER, ingest_hash TEXT UNIQUE, created INTEGER, last_seen INTEGER, companion TEXT)`,
  `CREATE TABLE IF NOT EXISTS fh_tag(bridge TEXT, tag TEXT, name TEXT, selected INTEGER DEFAULT 0, trk TEXT, updated INTEGER, PRIMARY KEY(bridge, tag))`,
  `CREATE TABLE IF NOT EXISTS fh_event(id INTEGER PRIMARY KEY AUTOINCREMENT, bridge TEXT, t INTEGER, title TEXT, body TEXT)`
];
let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  try { await db.prepare("ALTER TABLE share ADD COLUMN created INTEGER").run(); } catch (e) {}   // starije baze
  ready = true;
}

/* API je namijenjen vlastitoj aplikaciji (ista domena) i GPS klijentima koji ne koriste CORS. */
const CORS = {"access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS"};
const J = (o, s = 200, h = {}) => Response.json(o, {status: s, headers: Object.assign({"cache-control": "no-store"}, CORS, h)});
const ERR = (m, s = 400) => J({error: m}, s);
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rid = (n = 18) => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const str = (v, max = 120) => String(v ?? "").trim().slice(0, max);
const jp = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
async function body(req) { const t = (req.headers.get("content-type") || "").toLowerCase(); try { if (t.includes("json")) return await req.json(); if (t.includes("form")) return Object.fromEntries(await req.formData()); const x = await req.text(); return x ? jp(x, Object.fromEntries(new URLSearchParams(x))) : {}; } catch (e) { return {}; } }
const bearer = req => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
const KEEP_DAYS = 30;

async function owner(db, req, id) {
  const k = bearer(req); if (!k || !id) return null;
  const t = await db.prepare("SELECT * FROM trk WHERE id = ?").bind(id).first();
  return t && safeEqual(t.keyhash, await sha(k)) ? t : null;
}

/* ---------- VAPID (Web Push bez vanjskog servisa) ---------- */
export async function vapid(db) {
  const r = await db.prepare("SELECT v FROM cfg WHERE k = 'vapid'").first();
  if (r) { const v = JSON.parse(r.v); v.key = await crypto.subtle.importKey("jwk", v.jwk, {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]); return v; }
  const kp = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign", "verify"]);
  const v = {pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), jwk: await crypto.subtle.exportKey("jwk", kp.privateKey)};
  await db.prepare("INSERT OR IGNORE INTO cfg(k, v) VALUES('vapid', ?)").bind(JSON.stringify(v)).run();
  return vapid(db);
}
export async function vapidAuth(v, endpoint, subj = "mailto:sapa-po-sapa@users.noreply.github.com") {
  const aud = new URL(endpoint).origin, h = b64u(enc.encode(JSON.stringify({typ: "JWT", alg: "ES256"})));
  const p = b64u(enc.encode(JSON.stringify({aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subj})));
  const sig = await crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, v.key, enc.encode(h + "." + p));
  return `vapid t=${h}.${p}.${b64u(sig)}, k=${v.pub}`;
}
async function pushAll(db, env, trkId) {
  const subs = await db.prepare("SELECT s.sid, s.endpoint FROM sub s JOIN subtrk x ON x.sid = s.sid WHERE x.trk = ?").bind(trkId).all();
  if (!subs.results.length) return 0;
  const v = await vapid(db); let n = 0;
  await Promise.all(subs.results.map(async s => {
    try {
      const r = await fetch(s.endpoint, {method: "POST", headers: {TTL: "600", Urgency: "high", Authorization: await vapidAuth(v, s.endpoint), "Content-Length": "0"}});
      if ([400, 401, 403, 404, 410].includes(r.status)) await db.batch([db.prepare("DELETE FROM sub WHERE sid = ?").bind(s.sid), db.prepare("DELETE FROM subtrk WHERE sid = ?").bind(s.sid)]);
      else if (r.ok) n++;
    } catch (e) {}
  }));
  return n;
}
async function telegram(settings, text, fix, env) {
  const tg = settings && settings.tg; if (!tg || !tg.token || !tg.chat) return;
  const api = `${(env && env.TG_API) || "https://api.telegram.org"}/bot${encodeURIComponent(tg.token)}`;
  try {
    await fetch(`${api}/sendMessage`, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({chat_id: tg.chat, text})});
    if (fix) await fetch(`${api}/sendLocation`, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({chat_id: tg.chat, latitude: fix.lat, longitude: fix.lon})});
  } catch (e) {}
}
async function raise(db, env, ctx, t, list, fix) {
  if (!list.length) return;
  const now = Date.now(), settings = jp(t.settings, {});
  await db.batch(list.map(a => db.prepare("INSERT INTO alert(trk, t, type, msg, lat, lon) VALUES(?,?,?,?,?,?)").bind(t.id, now, a.type, a.msg, fix ? fix.lat : null, fix ? fix.lon : null)));
  const work = Promise.all([pushAll(db, env, t.id), ...list.map(a => telegram(settings, a.msg, a.type === "stale" || a.type === "battery" || a.type === "test" ? null : fix, env))]);
  if (ctx && ctx.waitUntil) ctx.waitUntil(work); else await work;
}

/* ---------- prijem lokacija ---------- */
export async function ingest(db, env, ctx, t, fixes) {
  const oldest = Date.now() - KEEP_DAYS * 864e5;
  fixes = fixes.filter(f => f && f.t >= oldest).sort((a, b) => a.t - b.t).slice(-500);
  if (!fixes.length) return {stored: 0};
  const last = jp(t.last, null);
  const rows = fixes.filter((f, i) => !(i && f.t - fixes[i - 1].t < 1000) && !(last && Math.abs(f.t - last.t) < 1000 && f.lat === last.lat && f.lon === last.lon));
  if (rows.length) await db.batch(rows.map(f => db.prepare("INSERT INTO pos(trk, t, lat, lon, acc, alt, spd, brg, batt, src) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(t.id, f.t, f.lat, f.lon, f.acc, f.alt, f.spd, f.brg, f.batt, f.src)));
  const newest = fixes[fixes.length - 1], isNew = !last || newest.t >= last.t;
  const alerts = [], flags = jp(t.flags, {}), settings = jp(t.settings, {}), EV = evText(settings.lang), dogName = t.dog || EV.dog;
  let state = jp(t.state, {});
  if (isNew) {
    for (const f of fixes.filter(x => !last || x.t >= last.t)) {   // zone po svakoj novoj točki, redom
      const r = evalFences(f, jp(t.fences, []), state); state = r.state;
      r.events.forEach(e => alerts.push({type: e.type, msg: EV[e.type](dogName, e.name), fence: e.fence}));
    }
    const low = settings.battLow ?? 15;
    if (newest.batt != null) {
      if (newest.batt <= low && !flags.batt) { flags.batt = 1; alerts.push({type: "battery", msg: EV.battery(dogName, Math.round(newest.batt))}); }
      if (newest.batt > low + 10) delete flags.batt;
    }
    delete flags.stale;
    const merged = Object.assign({}, last || {}, newest); if (newest.batt == null && last && last.batt != null) merged.batt = last.batt;
    await db.prepare("UPDATE trk SET last = ?, state = ?, flags = ?, updated = ? WHERE id = ?").bind(JSON.stringify(merged), JSON.stringify(state), JSON.stringify(flags), Date.now(), t.id).run();
  }
  await raise(db, env, ctx, t, alerts, newest);
  return {stored: rows.length, alerts: alerts.map(a => a.type)};
}

/* ---------- cron: čišćenje i „tragač se ne javlja” ---------- */
export async function scheduled(env) {
  const db = env.DB; if (!db) return; await init(db);
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM rl WHERE exp < ?").bind(now),
    db.prepare("DELETE FROM pos WHERE t < ?").bind(now - KEEP_DAYS * 864e5),
    db.prepare("DELETE FROM alert WHERE t < ?").bind(now - KEEP_DAYS * 864e5),
    db.prepare("DELETE FROM share WHERE exp < ?").bind(now)
  ]);
  const r = await db.prepare("SELECT * FROM trk WHERE last IS NOT NULL").all();
  for (const t of r.results) {
    const s = jp(t.settings, {}), f = jp(t.flags, {}), last = jp(t.last, null), min = s.staleMin || 0;
    if (!min || !last || f.stale || now - last.t < min * 60000) continue;
    f.stale = 1; await db.prepare("UPDATE trk SET flags = ? WHERE id = ?").bind(JSON.stringify(f), t.id).run();
    await raise(db, env, null, t, [{type: "stale", msg: evText(s.lang).stale(t.dog || evText(s.lang).dog, Math.round((now - last.t) / 60000))}], null);
  }
}

export async function handle(req, env, ctx) {
  if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
  const db = env.DB; if (!db) return ERR("Praćenje nije postavljeno na poslužitelju (D1)", 503);
  await init(db);
  const url = new URL(req.url), parts = url.pathname.replace(/^\/api\/track\/?/, "").split("/").filter(Boolean), m = req.method;
  const [a, b, c] = parts;

  /* FindHub Guard bridge: uparivanje, popis tagova, odabir po psu i prijem lokacija. */
  if (a === "findhub") return fhHandle(db, env, ctx, parts.slice(1), req, m);

  /* OsmAnd / Traccar Client: id = tajni token za slanje */
  if (a === "osmand" || (a === "ingest" && m !== "OPTIONS")) {
    if (!(await rate(db, await rlKey("trk-ip", clientIp(req)), 1200, 60000))) return ERR("Previše zahtjeva", 429);
    const q = Object.fromEntries(url.searchParams), bd = m === "POST" ? await body(req) : {};
    const token = q.id || q.deviceid || q.token || bd.device_id || bd.id || bearer(req);
    if (!token) return ERR("Nedostaje token", 401);
    const t = await db.prepare("SELECT * FROM trk WHERE ingest = ?").bind(await sha(String(token))).first();
    if (!t) return ERR("Nepoznat tragač", 401);
    if (!(await rate(db, "trk-ing:" + t.id, 240, 60000))) return ERR("Previše lokacija u kratkom vremenu", 429);
    let fixes;
    if (Array.isArray(bd.fixes)) fixes = bd.fixes.slice(0, 500).map(parseFix);
    else if (Array.isArray(bd)) fixes = bd.slice(0, 500).map(parseFix);
    else fixes = [parseFix(Object.keys(bd).length && (bd.location || bd.lat) ? bd : q)];
    const r = await ingest(db, env, ctx, t, fixes);
    return a === "osmand" ? new Response("OK", {headers: CORS}) : J(r);
  }
  if (a === "vapid" && m === "GET") return J({key: (await vapid(db)).pub}, 200, {"cache-control": "public, max-age=86400"});

  /* novi tragač (vraća tajne ključeve samo jednom) */
  if (a === "new" && m === "POST") {
    if (!(await rate(db, await rlKey("trk-new", clientIp(req)), 20, 3600e3))) return ERR("Previše novih tragača u kratkom vremenu", 429);
    const bd = await body(req), id = rid(9), key = rid(24), ing = rid(18), now = Date.now();
    await db.prepare("INSERT INTO trk(id, keyhash, ingest, name, dog, settings, created, updated) VALUES(?,?,?,?,?,?,?,?)").bind(id, await sha(key), await sha(ing), str(bd.name, 60), str(bd.dog, 40), JSON.stringify({lang: bd.lang === "en" ? "en" : "hr"}), now, now).run();
    return J({id, key, ingest: ing});
  }

  /* pretplata na obavijesti (Web Push) */
  if (a === "sub" && m === "POST") {
    if (!(await rate(db, await rlKey("trk-sub", clientIp(req)), 60, 3600e3))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req); if (!bd.endpoint || !(/^https:\/\//.test(bd.endpoint) || (env.ALLOW_HTTP_PUSH && /^http:\/\/localhost/.test(bd.endpoint)))) return ERR("Neispravna pretplata");
    const list = Array.isArray(bd.trackers) ? bd.trackers.slice(0, 20) : [];
    const ok = []; for (const x of list) { const t = await db.prepare("SELECT id, keyhash FROM trk WHERE id = ?").bind(str(x.id, 30)).first(); if (t && safeEqual(t.keyhash, await sha(String(x.key || "")))) ok.push(t.id); }
    const ex = await db.prepare("SELECT sid FROM sub WHERE endpoint = ?").bind(bd.endpoint).first();
    const sid = ex ? ex.sid : rid(12), secret = rid(18);
    await db.batch([db.prepare("INSERT OR REPLACE INTO sub(sid, secret, endpoint, created) VALUES(?,?,?,?)").bind(sid, await sha(secret), str(bd.endpoint, 1000), Date.now()),
      db.prepare("DELETE FROM subtrk WHERE sid = ?").bind(sid), ...ok.map(id => db.prepare("INSERT INTO subtrk(sid, trk) VALUES(?,?)").bind(sid, id))]);
    return J({sid, secret, trackers: ok});
  }
  if (a === "sub" && m === "DELETE") {
    const bd = await body(req), s = await db.prepare("SELECT * FROM sub WHERE sid = ?").bind(str(bd.sid, 40)).first();
    if (s && safeEqual(s.secret, await sha(String(bd.secret || "")))) await db.batch([db.prepare("DELETE FROM sub WHERE sid = ?").bind(s.sid), db.prepare("DELETE FROM subtrk WHERE sid = ?").bind(s.sid)]);
    return J({ok: true});
  }
  /* service worker nakon obavijesti dohvaća što se dogodilo */
  if (a === "inbox" && m === "GET") {
    if (!(await rate(db, await rlKey("trk-inbox", clientIp(req)), 600, 60000))) return ERR("Previše zahtjeva", 429);
    const s = await db.prepare("SELECT * FROM sub WHERE sid = ?").bind(str(url.searchParams.get("sid"), 40)).first();
    if (!s || !safeEqual(s.secret, await sha(url.searchParams.get("k") || ""))) return ERR("Nema pretplate", 401);
    const since = +url.searchParams.get("since") || Date.now() - 15 * 60000;
    const r = await db.prepare("SELECT a.trk, a.t, a.type, a.msg, a.lat, a.lon FROM alert a JOIN subtrk x ON x.trk = a.trk WHERE x.sid = ? AND a.t > ? ORDER BY a.t DESC LIMIT 10").bind(s.sid, since).all();
    return J({alerts: r.results});
  }
  /* javni link uživo za pomagače u potrazi */
  if (a === "share" && b && m === "GET") {
    if (!(await rate(db, await rlKey("trk-share", clientIp(req)), 600, 60000))) return ERR("Previše zahtjeva", 429);
    const s = await db.prepare("SELECT * FROM share WHERE token = ?").bind(await sha(b)).first();
    if (!s || s.exp < Date.now()) return ERR("Link je istekao", 404);
    const t = await db.prepare("SELECT dog, last FROM trk WHERE id = ?").bind(s.trk).first();
    const from = Math.max(Date.now() - 3 * 3600e3, Number(s.created) || s.exp - 3 * 3600e3);
    const p = await db.prepare("SELECT t, lat, lon, acc FROM pos WHERE trk = ? AND t > ? ORDER BY t ASC LIMIT 2000").bind(s.trk, from).all();
    return J({dog: t ? t.dog : "", last: t ? jp(t.last, null) : null, track: p.results, exp: s.exp});
  }

  /* --- vlasnik tragača (ključ u zaglavlju Authorization) --- */
  if (!a) return ERR("Nepoznata ruta", 404);
  const t = await owner(db, req, a);
  if (!t) return ERR("Neispravan ključ tragača", 401);
  if (!(await rate(db, "trk-own:" + t.id, 600, 60000))) return ERR("Previše zahtjeva", 429);
  if (!b && m === "GET") { const al = await db.prepare("SELECT t, type, msg, lat, lon FROM alert WHERE trk = ? ORDER BY t DESC LIMIT 30").bind(t.id).all();
    return J({id: t.id, name: t.name, dog: t.dog, last: jp(t.last, null), state: jp(t.state, {}), fences: jp(t.fences, []), settings: Object.assign(jp(t.settings, {}), {tg: jp(t.settings, {}).tg ? {set: true} : null}), alerts: al.results}); }
  if (!b && m === "DELETE") { await db.batch(["DELETE FROM pos WHERE trk = ?", "DELETE FROM alert WHERE trk = ?", "DELETE FROM subtrk WHERE trk = ?", "DELETE FROM share WHERE trk = ?", "DELETE FROM trk WHERE id = ?"].map(s => db.prepare(s).bind(t.id))); return J({ok: true}); }
  if (b === "pos" && m === "GET") {
    const from = +url.searchParams.get("from") || Date.now() - 864e5, to = +url.searchParams.get("to") || Date.now() + 60000, lim = Math.max(1, Math.min(5000, Math.floor(+url.searchParams.get("limit")) || 3000));
    const r = await db.prepare("SELECT t, lat, lon, acc, alt, spd, brg, batt, src FROM pos WHERE trk = ? AND t BETWEEN ? AND ? ORDER BY t ASC LIMIT ?").bind(t.id, from, to, lim).all();
    return J({pos: r.results});
  }
  if (b === "fences" && m === "PUT") {
    const bd = await body(req), list = (Array.isArray(bd.fences) ? bd.fences : []).slice(0, 30).filter(validFence).map(f => ({id: str(f.id, 40), name: str(f.name, 40), kind: f.kind, mode: f.mode || "safe", lat: f.lat, lon: f.lon, r: f.r, pts: f.pts, on: f.on !== false}));
    const st = jp(t.state, {}), flags = jp(t.flags, {}), oldSig = flags.fenceSig || {}, keep = {}, sig = {};
    const fsig = f => JSON.stringify([f.kind, f.mode, f.on, f.kind === "circle" ? [f.lat, f.lon, f.r] : f.pts]);
    /* Stanje "unutar zone" vrijedi samo za nepromijenjenu zonu; nakon promjene geometrije prva točka postavlja novo stanje bez lažne obavijesti. */
    list.forEach(f => { sig[f.id] = fsig(f); if (f.id in st && oldSig[f.id] === sig[f.id]) keep[f.id] = st[f.id]; });
    flags.fenceSig = sig;
    await db.prepare("UPDATE trk SET fences = ?, state = ?, flags = ? WHERE id = ?").bind(JSON.stringify(list), JSON.stringify(keep), JSON.stringify(flags), t.id).run();
    return J({fences: list.length});
  }
  if (b === "settings" && m === "PUT") {
    const bd = await body(req), s = jp(t.settings, {});
    if (bd.battLow != null) s.battLow = Math.max(5, Math.min(50, +bd.battLow || 15));
    if (bd.staleMin != null) s.staleMin = Math.max(0, Math.min(1440, +bd.staleMin || 0));
    if (bd.lang === "en" || bd.lang === "hr") s.lang = bd.lang;
    if (bd.tg === null) delete s.tg; else if (bd.tg && bd.tg.token && bd.tg.chat) s.tg = {token: str(bd.tg.token, 80), chat: str(bd.tg.chat, 40)};
    const dog = bd.dog != null ? str(bd.dog, 40) : t.dog, name = bd.name != null ? str(bd.name, 60) : t.name;
    await db.prepare("UPDATE trk SET settings = ?, dog = ?, name = ? WHERE id = ?").bind(JSON.stringify(s), dog, name, t.id).run();
    return J({ok: true});
  }
  if (b === "rotate" && m === "POST") { const ing = rid(18); await db.prepare("UPDATE trk SET ingest = ? WHERE id = ?").bind(await sha(ing), t.id).run(); return J({ingest: ing}); }
  if (b === "alerts" && m === "GET") { const since = +url.searchParams.get("since") || 0; const r = await db.prepare("SELECT t, type, msg, lat, lon FROM alert WHERE trk = ? AND t > ? ORDER BY t DESC LIMIT 100").bind(t.id, since).all(); return J({alerts: r.results}); }
  if (b === "share" && m === "POST") {
    const bd = await body(req), hours = Math.max(1, Math.min(72, +bd.hours || 24)), tok = rid(15), now = Date.now();
    await db.prepare("INSERT INTO share(token, trk, exp, created) VALUES(?,?,?,?)").bind(await sha(tok), t.id, now + hours * 3600e3, now).run();
    return J({token: tok, exp: now + hours * 3600e3});
  }
  if (b === "share" && m === "DELETE") { await db.prepare("DELETE FROM share WHERE trk = ?").bind(t.id).run(); return J({ok: true}); }
  if (b === "test" && m === "POST") { await raise(db, env, ctx, t, [{type: "test", msg: evText(jp(t.settings, {}).lang).test(t.dog || evText(jp(t.settings, {}).lang).dog)}], null); return J({ok: true}); }
  return ERR("Nepoznata ruta", 404);
}

/* ---------- FindHub Guard bridge (zasebna Android aplikacija) ----------
   Vlasnik u Paw to Pawu: start -> kod -> (FindHub Guard upiše kod) -> odabir tagova po psu.
   FindHub Guard: pair -> devices -> status -> ingest (Bearer bridge token). */
const FH_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function fhCode() { const a = new Uint8Array(8), r = crypto.getRandomValues(a); return [...a].map(x => FH_ALPHA[x % FH_ALPHA.length]).join(""); }
async function fhOwner(db, req, id) {
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id || "")) return null;
  const k = bearer(req); if (!k) return null;
  const b = await db.prepare("SELECT * FROM fh_bridge WHERE id = ?").bind(id).first();
  return b && safeEqual(b.owner_hash, await sha(k)) ? b : null;
}
async function fhBridge(db, req) {
  const t = bearer(req); if (!t || t.length < 16) return null;
  const b = await db.prepare("SELECT * FROM fh_bridge WHERE ingest_hash = ?").bind(await sha(t)).first();
  return b || null;
}
async function fhHandle(db, env, ctx, path, req, m) {
  /* --- FindHub Guard (Android): Bearer bridge token --- */
  if (path[0] === "devices" && m === "POST") {
    const br = await fhBridge(db, req); if (!br) return ERR("Neispravan bridge token", 401);
    if (!(await rate(db, "fh-dev:" + br.id, 120, 60000))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), list = (Array.isArray(bd.tags) ? bd.tags : []).slice(0, 100), now = Date.now();
    for (const x of list) {
      const tag = str(x.id, 80), name = str(x.name, 80) || tag; if (!tag) continue;
      await db.prepare("INSERT INTO fh_tag(bridge, tag, name, selected, updated) VALUES(?, ?, ?, 0, ?) ON CONFLICT(bridge, tag) DO UPDATE SET name = excluded.name, updated = excluded.updated").bind(br.id, tag, name, now).run();
    }
    await db.prepare("UPDATE fh_bridge SET last_seen = ?, companion = COALESCE(NULLIF(companion, ''), ?) WHERE id = ?").bind(now, str(bd.name, 60), br.id).run();
    const sel = await db.prepare("SELECT tag FROM fh_tag WHERE bridge = ? AND selected = 1").bind(br.id).all();
    return J({ok: true, selected: sel.results.map(x => x.tag), tags: (await db.prepare("SELECT tag, name, selected FROM fh_tag WHERE bridge = ?").bind(br.id).all()).results.map(x => ({id: x.tag, name: x.name, selected: !!x.selected}))});
  }
  if (path[0] === "status" && m === "GET") {
    const br = await fhBridge(db, req); if (!br) return ERR("Neispravan bridge token", 401);
    const sel = await db.prepare("SELECT tag FROM fh_tag WHERE bridge = ? AND selected = 1").bind(br.id).all();
    await db.prepare("UPDATE fh_bridge SET last_seen = ? WHERE id = ?").bind(Date.now(), br.id).run();
    return J({ok: true, selected: sel.results.map(x => x.tag), bridgeId: br.id, name: br.name || ""});
  }
  if (path[0] === "notif" && m === "POST") {
    const br = await fhBridge(db, req); if (!br) return ERR("Neispravan bridge token", 401);
    if (!(await rate(db, "fh-ntf:" + br.id, 60, 60000))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), list = (Array.isArray(bd.events) ? bd.events : []).slice(0, 20), now = Date.now();
    let n = 0;
    for (const ev of list) {
      const tv = Number(ev && ev.t), tt = Number.isFinite(tv) && tv > 1e11 ? Math.round(tv) : (Number.isFinite(tv) && tv > 1e9 ? Math.round(tv * 1000) : now);
      const title = str(ev && ev.title, 200), bodyTxt = str(ev && ev.body, 500);
      if (!title && !bodyTxt) continue;
      await db.prepare("INSERT INTO fh_event(bridge, t, title, body) VALUES(?, ?, ?, ?)").bind(br.id, Math.min(tt, now), title, bodyTxt).run();
      n++;
    }
    await db.prepare("DELETE FROM fh_event WHERE bridge = ? AND t < ?").bind(br.id, now - 30 * 864e5).run();
    await db.prepare("UPDATE fh_bridge SET last_seen = ? WHERE id = ?").bind(now, br.id).run();
    return J({ok: true, stored: n});
  }
  if (path[0] === "ingest" && m === "POST") {
    const br = await fhBridge(db, req); if (!br) return ERR("Neispravan bridge token", 401);
    if (!(await rate(db, "fh-ing:" + br.id, 240, 60000))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), list = (Array.isArray(bd.fixes) ? bd.fixes : []).slice(0, 200);
    const byTag = new Map();
    for (const f of list) { const tag = str(f && f.tag, 80); if (!tag) continue; const fix = parseFix(Object.assign({}, f, {src: "findhub"})); if (!fix) continue; if (!byTag.has(tag)) byTag.set(tag, []); byTag.get(tag).push(fix); }
    let stored = 0; const alerts = [];
    for (const [tag, fixes] of byTag) {
      const ft = await db.prepare("SELECT selected, trk FROM fh_tag WHERE bridge = ? AND tag = ?").bind(br.id, tag).first();
      if (!ft || !ft.selected || !ft.trk) continue;   // neodabrani tagovi se ne spremaju
      const tr = await db.prepare("SELECT * FROM trk WHERE id = ?").bind(ft.trk).first();
      if (!tr) continue;
      const r = await ingest(db, env, ctx, tr, fixes);
      stored += r.stored || 0; alerts.push(...(r.alerts || []));
    }
    await db.prepare("UPDATE fh_bridge SET last_seen = ? WHERE id = ?").bind(Date.now(), br.id).run();
    return J({ok: true, stored, alerts});
  }
  /* --- Paw to Paw (vlasnik): owner ključ u Authorization --- */
  if (path[0] === "start" && m === "POST") {
    if (!(await rate(db, await rlKey("fh-start", clientIp(req)), 30, 3600e3))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), key = str(bd.key, 200), name = str(bd.name, 60) || "Kućanstvo";
    if (key.length < 20) return ERR("Neispravan ključ", 400);
    const id = "fb" + rid(9), code = fhCode(), now = Date.now(), exp = now + 10 * 60e3;
    await db.prepare("INSERT INTO fh_bridge(id, name, owner_hash, code_hash, code_exp, created, last_seen) VALUES(?, ?, ?, ?, ?, ?, 0)").bind(id, name, await sha(key), await sha(code), exp, now).run();
    return J({ok: true, id, code, exp});
  }
  if (path[0] === "pair" && m === "POST") {
    if (!(await rate(db, await rlKey("fh-pair", clientIp(req)), 60, 3600e3))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), code = str(bd.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) return ERR("Nedostaje kod", 400);
    const now = Date.now(), b = await db.prepare("SELECT * FROM fh_bridge WHERE code_hash = ? AND code_exp > ? AND ingest_hash IS NULL").bind(await sha(code), now).first();
    if (!b) return ERR("Kod nije valjan ili je istekao", 404);
    const token = rid(24);
    await db.prepare("UPDATE fh_bridge SET ingest_hash = ?, code_exp = 0, last_seen = ?, companion = ? WHERE id = ?").bind(await sha(token), now, str(bd.name, 60), b.id).run();
    return J({ok: true, bridgeId: b.id, token});
  }
  const id = path[0], owner = await fhOwner(db, req, id);
  if (!owner) return ERR("Neispravan ključ bridgea", 401);
  if (path.length === 1 && m === "GET") {
    const tags = await db.prepare("SELECT tag, name, selected, trk, updated FROM fh_tag WHERE bridge = ? ORDER BY name COLLATE NOCASE").bind(owner.id).all();
    const evs = await db.prepare("SELECT t, title, body FROM fh_event WHERE bridge = ? ORDER BY t DESC, id DESC LIMIT 20").bind(owner.id).all();
    return J({ok: true, id: owner.id, name: owner.name || "", paired: !!owner.ingest_hash, companion: owner.companion || "", lastSeen: owner.last_seen || 0, codeExp: owner.code_exp || 0, tags: tags.results.map(x => ({tag: x.tag, name: x.name, selected: !!x.selected, trk: x.trk || "", updated: x.updated})), events: evs.results});
  }
  /* odspajanje: token FindHub Guarda prestaje vrijediti; tragači i njihove lokacije ostaju vlasniku */
  if (path.length === 1 && m === "DELETE") {
    await db.batch(["DELETE FROM fh_tag WHERE bridge = ?", "DELETE FROM fh_event WHERE bridge = ?", "DELETE FROM fh_bridge WHERE id = ?"].map(q => db.prepare(q).bind(owner.id)));
    return J({ok: true});
  }
  if (path[1] === "code" && m === "PUT") {
    if (!(await rate(db, await rlKey("fh-code", clientIp(req)), 60, 3600e3))) return ERR("Previše zahtjeva", 429);
    const code = fhCode(), exp = Date.now() + 10 * 60e3;
    await db.prepare("UPDATE fh_bridge SET code_hash = ?, code_exp = ? WHERE id = ?").bind(await sha(code), exp, owner.id).run();
    return J({ok: true, code, exp});
  }
  if (path[1] === "selection" && m === "PUT") {
    const bd = await body(req), list = (Array.isArray(bd.tags) ? bd.tags : []).slice(0, 100), now = Date.now();
    for (const t of list) {
      const tag = str(t.tag, 80); if (!tag) continue;
      const name = str(t.name, 80) || tag, sel = t.selected ? 1 : 0, trk = str(t.trkId, 30);
      if (sel) {
        if (!trk) return ERR("Nedostaje tracker za tag", 400);
        const tr = await db.prepare("SELECT id FROM trk WHERE id = ?").bind(trk).first(); if (!tr) return ERR("Uređaj ne postoji", 404);
        await db.prepare("UPDATE trk SET name = ?, dog = ?, updated = ? WHERE id = ?").bind(name, str(t.dogName, 40), now, trk).run();
        await db.prepare("INSERT INTO fh_tag(bridge, tag, name, selected, trk, updated) VALUES(?, ?, ?, 1, ?, ?) ON CONFLICT(bridge, tag) DO UPDATE SET name = excluded.name, selected = 1, trk = excluded.trk, updated = excluded.updated").bind(owner.id, tag, name, trk, now).run();
      } else {
        await db.prepare("INSERT INTO fh_tag(bridge, tag, name, selected, updated) VALUES(?, ?, ?, 0, ?) ON CONFLICT(bridge, tag) DO UPDATE SET name = excluded.name, selected = 0, updated = excluded.updated").bind(owner.id, tag, name, now).run();
      }
    }
    const tags = await db.prepare("SELECT tag, name, selected, trk, updated FROM fh_tag WHERE bridge = ? ORDER BY name COLLATE NOCASE").bind(owner.id).all();
    return J({ok: true, tags: tags.results.map(x => ({tag: x.tag, name: x.name, selected: !!x.selected, trk: x.trk || "", updated: x.updated}))});
  }
  return ERR("Nepoznata ruta", 404);
}
