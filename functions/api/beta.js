// /api/beta/* — zatvorena beta s pozivnicama (umjesto Googleovog popisa testnih korisnika).
// Pri Google prijavi (/api/google/token) poslužitelj provjeri ima li račun mjesto: već zauzeto mjesto, pozivnica sa slobodnim
// mjestom (tko se prvi prijavi, taj ga dobije), ukućanin kojeg je pozvao korisnik s mjestom ili korisnik od prije bete.
// Ovdje se sprema samo jednosmjerni hash Google ID-ja (i hash e-maila za pozvane ukućane). Ime i e-adresa idu u popis
// korisnika samo uz pristanak (functions/api/users.js).
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS beta_cfg(k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS beta_invite(code TEXT PRIMARY KEY, seats INTEGER, note TEXT, active INTEGER DEFAULT 1, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS beta_seat(sub TEXT PRIMARY KEY, kind TEXT, invite TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS beta_allow(email TEXT PRIMARY KEY, kind TEXT, by TEXT, at INTEGER)`
];
let ready = false;
async function init(db) {
  if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s)));
  /* jednokratno (prosinac 2026.): beta je otvorena svima; poslije se po želji opet zatvara u administraciji */
  const r = await db.prepare("INSERT OR IGNORE INTO beta_cfg(k, v) VALUES('opened1', ?)").bind(String(Date.now())).run();
  if (r.meta && r.meta.changes) await db.prepare("INSERT OR REPLACE INTO beta_cfg(k, v) VALUES('mode', 'open')").run();
  ready = true;
}
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
export const hashId = async (salt, v) => hex(await crypto.subtle.digest("SHA-256", enc.encode("sapa-beta:" + salt + ":" + String(v || "").trim().toLowerCase())));
const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const CODE = /^[A-Za-z0-9_-]{6,40}$/;
const isAdmin = (env, req) => env.ADMIN_TOKEN && (req.headers.get("authorization") || "") === "Bearer " + env.ADMIN_TOKEN;
const rid = (n = 9) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/* payload id_tokena (stiže izravno od Googlea preko TLS-a pri zamjeni koda, pa potpis nije potrebno provjeravati) */
export function idClaims(idToken) {
  try { const p = String(idToken).split(".")[1]; return JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((p.length + 3) % 4))); } catch (e) { return null; }
}
async function cfg(db) {
  const rs = await db.prepare("SELECT k, v FROM beta_cfg").all(), o = {mode: "open", cap: 50};
  for (const r of rs.results) if (r.k === "mode" || r.k === "cap") o[r.k] = r.k === "cap" ? Number(r.v) : r.v;
  return o;
}
async function usage(db) {
  const r = await db.prepare("SELECT kind, COUNT(*) n FROM beta_seat GROUP BY kind").all(), o = {invite: 0, household: 0, legacy: 0, admin: 0};
  for (const x of r.results) o[x.kind] = x.n;
  return o;
}
async function inviteInfo(db, code) {
  if (!CODE.test(code || "")) return null;
  const inv = await db.prepare("SELECT * FROM beta_invite WHERE code = ?").bind(code).first(); if (!inv) return null;
  const n = await db.prepare("SELECT COUNT(*) n FROM beta_seat WHERE invite = ?").bind(code).first();
  return Object.assign(inv, {used: n.n, left: Math.max(0, inv.seats - n.n)});
}

/* odluka pri prijavi: {ok, kind} ili {ok:false, error: "beta_full" | "beta_closed"} */
export async function gate(env, claims, invite) {
  if (!env.DB || !claims || !claims.sub) return {ok: true, kind: "unknown"};
  const db = env.DB; await init(db);
  const sub = await hashId("sub", claims.sub), now = Date.now();
  if (await db.prepare("SELECT 1 FROM beta_seat WHERE sub = ?").bind(sub).first()) return {ok: true, kind: "seat"};
  const c = await cfg(db);
  const claim = async (kind, inv) => { await db.prepare("INSERT OR IGNORE INTO beta_seat(sub, kind, invite, at) VALUES(?, ?, ?, ?)").bind(sub, kind, inv || null, now).run(); return {ok: true, kind}; };
  if (claims.email && claims.email_verified !== false) {
    const al = await db.prepare("SELECT kind FROM beta_allow WHERE email = ?").bind(await hashId("email", claims.email)).first();
    if (al) return claim(al.kind === "admin" ? "admin" : "household");
  }
  if (c.mode !== "invite") return claim("legacy");
  const inv = await inviteInfo(db, invite);
  if (!inv || !inv.active) return {ok: false, error: "beta_closed"};
  const u = await usage(db);
  if (inv.left <= 0 || u.invite >= c.cap) return {ok: false, error: "beta_full"};
  return claim("invite", inv.code);
}
/* osvježavanje tokena: korisnik koji je već bio prijavljen prije uključivanja bete zadržava pristup */
export async function remember(env, claims) {
  if (!env.DB || !claims || !claims.sub) return;
  await init(env.DB);
  await env.DB.prepare("INSERT OR IGNORE INTO beta_seat(sub, kind, invite, at) VALUES(?, 'legacy', NULL, ?)").bind(await hashId("sub", claims.sub), Date.now()).run();
}
/* tko poziva ukućana mora imati mjesto: provjera Google pristupnog tokena */
async function callerSub(env, req) {
  if (env.BETA_TEST && req.headers.get("x-test-sub")) return req.headers.get("x-test-sub");
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""); if (!t) return null;
  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(t)); if (!r.ok) return null;
  const j = await r.json(); if (env.GOOGLE_CLIENT_ID && j.aud && j.aud !== env.GOOGLE_CLIENT_ID) return null;
  return j.sub || null;
}

export async function handle(request, env) {
  if (!env.DB) return J({mode: "open"});
  const db = env.DB; await init(db);
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/beta\/?/, ""), m = request.method;
  if (p === "status" && m === "GET") {
    const c = await cfg(db), u = await usage(db), inv = await inviteInfo(db, url.searchParams.get("invite"));
    const capLeft = Math.max(0, c.cap - u.invite), invLeft = inv ? Math.min(inv.left, capLeft) : 0;
    return J({mode: c.mode, cap: c.cap, left: capLeft, invite: inv ? {valid: !!inv.active && invLeft > 0, left: invLeft} : null});
  }
  if (p === "household" && m === "POST") {
    const sub = await callerSub(env, request); if (!sub) return J({error: "auth"}, 401);
    if (!await db.prepare("SELECT 1 FROM beta_seat WHERE sub = ?").bind(await hashId("sub", sub)).first()) return J({error: "no_seat"}, 403);
    const b = await request.json().catch(() => ({})); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email || "")) return J({error: "email"}, 400);
    const n = await db.prepare("SELECT COUNT(*) n FROM beta_allow WHERE by = ?").bind(await hashId("sub", sub)).first();
    if (n.n >= 12) return J({error: "limit"}, 429);
    await db.prepare("INSERT OR IGNORE INTO beta_allow(email, kind, by, at) VALUES(?, 'household', ?, ?)").bind(await hashId("email", b.email), await hashId("sub", sub), Date.now()).run();
    return J({ok: true});
  }
  if (p === "test-claim" && m === "POST" && env.BETA_TEST) {
    const b = await request.json(), claims = {sub: b.sub, email: b.email, email_verified: true, name: b.name}, g = await gate(env, claims, b.invite);
    if (g.ok && b.note) { const {noteSignIn} = await import("./users.js"); await noteSignIn(env, request, claims, Object.assign({kind: g.kind}, b.note)); }
    return J(g);
  }
  /* administracija (ADMIN_TOKEN) */
  if (p.startsWith("admin")) {
    if (!isAdmin(env, request)) return J({error: "Nemaš pristup"}, 401);
    const b = m === "GET" || m === "DELETE" ? {} : await request.json().catch(() => ({}));
    if (p === "admin" && m === "GET") {
      const c = await cfg(db), u = await usage(db), inv = await db.prepare("SELECT i.*, (SELECT COUNT(*) FROM beta_seat s WHERE s.invite = i.code) used FROM beta_invite i ORDER BY created DESC").all();
      const al = await db.prepare("SELECT kind, COUNT(*) n FROM beta_allow GROUP BY kind").all();
      return J({config: c, usage: u, invites: inv.results, allow: al.results});
    }
    if (p === "admin/config" && m === "PUT") {
      const mode = b.mode === "invite" ? "invite" : "open", cap = Math.max(0, Math.min(100000, parseInt(b.cap, 10) || 0));
      await db.batch([db.prepare("INSERT OR REPLACE INTO beta_cfg(k, v) VALUES('mode', ?)").bind(mode), db.prepare("INSERT OR REPLACE INTO beta_cfg(k, v) VALUES('cap', ?)").bind(String(cap))]);
      return J({ok: true, mode, cap});
    }
    if (p === "admin/invite" && m === "POST") {
      const code = CODE.test(b.code || "") ? b.code : rid(), seats = Math.max(1, Math.min(10000, parseInt(b.seats, 10) || 1));
      await db.prepare("INSERT INTO beta_invite(code, seats, note, active, created) VALUES(?, ?, ?, 1, ?)").bind(code, seats, String(b.note || "").slice(0, 120), Date.now()).run();
      return J({ok: true, code, seats});
    }
    const mi = p.match(/^admin\/invite\/([A-Za-z0-9_-]+)$/);
    if (mi && m === "PUT") { await db.prepare("UPDATE beta_invite SET active = ?, seats = COALESCE(?, seats) WHERE code = ?").bind(b.active ? 1 : 0, b.seats ? parseInt(b.seats, 10) : null, mi[1]).run(); return J({ok: true}); }
    if (mi && m === "DELETE") { await db.prepare("DELETE FROM beta_invite WHERE code = ?").bind(mi[1]).run(); return J({ok: true}); }
    if (p === "admin/allow" && m === "POST") {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email || "")) return J({error: "email"}, 400);
      await db.prepare("INSERT OR REPLACE INTO beta_allow(email, kind, by, at) VALUES(?, 'admin', 'admin', ?)").bind(await hashId("email", b.email), Date.now()).run();
      return J({ok: true});
    }
    return J({error: "ruta"}, 404);
  }
  return J({error: "ruta"}, 404);
}
