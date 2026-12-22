// /api/hub/* — zajednički dio na Cloudflare D1 (binding DB).
// Anonimna statistika treninga, izazovi partnera i prijave za nagrade.
// Bez D1 bindinga sve rute vraćaju 503, a aplikacija te dijelove skriva.

import { RL_TABLE, rate, rlKey, clientIp, safeEqual } from "./guard.js";

const SCHEMA = [
  RL_TABLE,
  `CREATE TABLE IF NOT EXISTS ev(id INTEGER PRIMARY KEY, wk TEXT, kind TEXT, grp TEXT, size TEXT, agem INTEGER, skill TEXT, lvl INTEGER, n INTEGER, ok INTEGER, dur INTEGER, ses INTEGER, days INTEGER)`,
  `CREATE INDEX IF NOT EXISTS ev_skill ON ev(skill, kind)`,
  `CREATE TABLE IF NOT EXISTS partner(id TEXT PRIMARY KEY, name TEXT, url TEXT, handle TEXT, keyhash TEXT, active INTEGER DEFAULT 1, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS challenge(id TEXT PRIMARY KEY, partner TEXT, program TEXT, title TEXT, reward TEXT, tags TEXT, terms TEXT, mindays INTEGER DEFAULT 7, active INTEGER DEFAULT 1, until INTEGER, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS claim(id TEXT PRIMARY KEY, challenge TEXT, secret TEXT, url TEXT UNIQUE, handle TEXT, contact TEXT, proof TEXT, status TEXT DEFAULT 'pending', code TEXT, note TEXT, created INTEGER, updated INTEGER)`,
  `CREATE INDEX IF NOT EXISTS claim_ch ON claim(challenge, status)`
];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }

const J = (o, s = 200, h = {}) => Response.json(o, { status: s, headers: Object.assign({ "cache-control": "no-store" }, h) });
const ERR = (m, s = 400) => J({ error: m }, s);
const rid = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(36).padStart(2, "0")).join("").slice(0, n * 1.5);
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const str = (v, max = 200) => String(v ?? "").trim().slice(0, max);
const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
const ID = /^[a-z0-9_]{1,32}$/;
const WK = /^\d{4}-W\d{2}$/;
const isUrl = u => { try { const x = new URL(u); return x.protocol === "https:"; } catch { return false; } };
async function body(req) { try { return await req.json(); } catch { return {}; } }

async function partnerOf(db, req) {
  const k = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!k) return null;
  return db.prepare("SELECT * FROM partner WHERE keyhash = ? AND active = 1").bind(await sha(k)).first();
}
const isAdmin = (env, req) => env.ADMIN_TOKEN && (req.headers.get("authorization") || "") === "Bearer " + env.ADMIN_TOKEN;

export async function handle(req, env) {
  const db = env.DB; if (!db) return ERR("Zajednički dio nije postavljen (D1)", 503);
  await init(db);
  const url = new URL(req.url), p = url.pathname.replace(/^\/api\/hub\/?/, ""), m = req.method;

  /* --- anonimna statistika: samo pasmina-skupina, veličina, dob u mjesecima, tjedan, brojevi --- */
  if (p === "stats" && m === "POST") {
    if (!(await rate(db, await rlKey("hub-stats", clientIp(req)), 60, 60000))) return ERR("Previše zahtjeva", 429);
    const b = await body(req), evs = Array.isArray(b.ev) ? b.ev.slice(0, 50) : [];
    const rows = [];
    for (const e of evs) {
      if (!ID.test(e.skill || "") || !ID.test(e.grp || "") || !/^[a-z]{1,3}$/.test(e.size || "") || !WK.test(e.wk || "")) continue;
      const kind = e.kind === "done" ? "done" : "ses";
      rows.push(db.prepare("INSERT INTO ev(wk,kind,grp,size,agem,skill,lvl,n,ok,dur,ses,days) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(e.wk, kind, e.grp, e.size, int(e.agem, 0, 240), e.skill, int(e.lvl, 0, 9), int(e.n, 0, 200), int(e.ok, 0, 200), int(e.dur, 0, 7200), int(e.ses, 0, 1000), int(e.days, 0, 3650)));
    }
    if (rows.length) await db.batch(rows);
    return J({ ok: rows.length });
  }
  if (p === "stats" && m === "GET") {
    const skill = url.searchParams.get("skill") || "", grp = url.searchParams.get("grp") || "";
    if (!ID.test(skill)) return ERR("skill");
    const all = await db.prepare("SELECT COUNT(*) c, AVG(ses) s, AVG(days) d FROM ev WHERE skill = ? AND kind = 'done'").bind(skill).first();
    const rate = await db.prepare("SELECT COUNT(*) c, SUM(ok) ok, SUM(n) n FROM ev WHERE skill = ? AND kind = 'ses'").bind(skill).first();
    let g = null; if (ID.test(grp)) g = await db.prepare("SELECT COUNT(*) c, AVG(ses) s, AVG(days) d FROM ev WHERE skill = ? AND kind = 'done' AND grp = ?").bind(skill, grp).first();
    const K = 5; // ispod 5 pasa ne prikazujemo ništa
    const out = { sessions: rate.c, rate: rate.n ? rate.ok / rate.n : null,
      done: all.c >= K ? { n: all.c, ses: all.s, days: all.d } : null, grp: g && g.c >= K ? { n: g.c, ses: g.s, days: g.d } : null };
    return J(out, 200, { "cache-control": "public, max-age=3600" });
  }

  /* --- izazovi partnera (javno) --- */
  if (p === "challenges" && m === "GET") {
    const now = Date.now();
    const r = await db.prepare(`SELECT c.id, c.program, c.title, c.reward, c.tags, c.terms, c.mindays, c.until, p.name pname, p.url purl, p.handle phandle
      FROM challenge c JOIN partner p ON p.id = c.partner WHERE c.active = 1 AND p.active = 1 AND (c.until IS NULL OR c.until > ?)`).bind(now).all();
    return J({ list: r.results }, 200, { "cache-control": "public, max-age=300" });
  }

  /* --- prijava korisnika: poveznica na javnu objavu, kod stiže u aplikaciju --- */
  if (p === "claim" && m === "POST") {
    if (!(await rate(db, await rlKey("hub-claim", clientIp(req)), 20, 3600e3))) return ERR("Previše prijava u kratkom vremenu", 429);
    const b = await body(req);
    const ch = await db.prepare("SELECT id FROM challenge WHERE id = ? AND active = 1").bind(str(b.challenge, 40)).first();
    if (!ch) return ERR("Izazov ne postoji ili je završen", 404);
    const u = str(b.url, 500); if (!isUrl(u)) return ERR("Upiši ispravnu https poveznicu na objavu");
    const id = rid(10), secret = rid(16), now = Date.now();
    try {
      await db.prepare("INSERT INTO claim(id,challenge,secret,url,handle,contact,proof,created,updated) VALUES(?,?,?,?,?,?,?,?,?)")
        .bind(id, ch.id, await sha(secret), u, str(b.handle, 60), str(b.contact, 120), JSON.stringify(b.proof || {}).slice(0, 2000), now, now).run();
    } catch (e) { return ERR("Ta objava je već prijavljena", 409); }
    return J({ id, secret });
  }
  if (p === "claim" && m === "GET") {
    const c = await db.prepare("SELECT status, code, note, secret FROM claim WHERE id = ?").bind(str(url.searchParams.get("id"), 20)).first();
    if (!c || !safeEqual(c.secret, await sha(url.searchParams.get("k") || ""))) return ERR("Nema prijave", 404);
    return J({ status: c.status, code: c.status === "approved" ? c.code : null, note: c.note || "" });
  }

  /* --- partner: pregled prijava i slanje koda --- */
  if (p === "partner/claims" && m === "GET") {
    const pt = await partnerOf(db, req); if (!pt) return ERR("Neispravan ključ partnera", 401);
    const st = ["pending", "approved", "rejected"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "pending";
    const r = await db.prepare(`SELECT k.id, k.url, k.handle, k.contact, k.proof, k.status, k.code, k.note, k.created, c.title FROM claim k JOIN challenge c ON c.id = k.challenge
      WHERE c.partner = ? AND k.status = ? ORDER BY k.created DESC LIMIT 200`).bind(pt.id, st).all();
    return J({ partner: { name: pt.name, handle: pt.handle }, list: r.results });
  }
  if (p === "partner/decide" && m === "POST") {
    const pt = await partnerOf(db, req); if (!pt) return ERR("Neispravan ključ partnera", 401);
    const b = await body(req), ok = b.approve === true;
    if (ok && !str(b.code, 80)) return ERR("Upiši kod za popust");
    const r = await db.prepare(`UPDATE claim SET status = ?, code = ?, note = ?, updated = ? WHERE id = ? AND challenge IN (SELECT id FROM challenge WHERE partner = ?)`)
      .bind(ok ? "approved" : "rejected", ok ? str(b.code, 80) : null, str(b.note, 300), Date.now(), str(b.id, 20), pt.id).run();
    return J({ ok: r.meta.changes === 1 });
  }

  /* --- administrator: partneri i izazovi (ADMIN_TOKEN je Cloudflare Secret) --- */
  if (p.startsWith("admin/")) {
    if (!isAdmin(env, req)) return ERR("Nemaš pristup", 401);
    const b = m === "POST" ? await body(req) : {};
    if (p === "admin/list") {
      const ps = await db.prepare("SELECT id, name, url, handle, active FROM partner ORDER BY created DESC").all();
      const cs = await db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM claim k WHERE k.challenge = c.id) claims FROM challenge c ORDER BY created DESC`).all();
      const ev = await db.prepare("SELECT COUNT(*) c FROM ev").first();
      return J({ partners: ps.results, challenges: cs.results, events: ev.c });
    }
    if (p === "admin/partner" && m === "POST") {
      if (!str(b.name)) return ERR("Naziv");
      const id = b.id && ID.test(b.id) ? b.id : rid(6), key = b.rotate || !b.id ? "pk_" + rid(24) : null;
      await db.prepare(`INSERT INTO partner(id,name,url,handle,keyhash,active,created) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name, url=excluded.url, handle=excluded.handle, active=excluded.active, keyhash=COALESCE(?, partner.keyhash)`)
        .bind(id, str(b.name), str(b.url, 300), str(b.handle, 60), key ? await sha(key) : "", b.active === false ? 0 : 1, Date.now(), key ? await sha(key) : null).run();
      return J({ id, key });
    }
    if (p === "admin/challenge" && m === "POST") {
      if (!str(b.partner) || !ID.test(b.program || "") || !str(b.title) || !str(b.reward)) return ERR("Partner, program, naslov i nagrada su obavezni");
      const id = b.id && ID.test(b.id) ? b.id : rid(6);
      await db.prepare(`INSERT INTO challenge(id,partner,program,title,reward,tags,terms,mindays,active,until,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET partner=excluded.partner, program=excluded.program, title=excluded.title, reward=excluded.reward, tags=excluded.tags, terms=excluded.terms, mindays=excluded.mindays, active=excluded.active, until=excluded.until`)
        .bind(id, str(b.partner), b.program, str(b.title), str(b.reward), str(b.tags, 200), str(b.terms, 1000), int(b.mindays ?? 7, 1, 60), b.active === false ? 0 : 1, b.until ? int(b.until, 0, 9e15) : null, Date.now()).run();
      return J({ id });
    }
    if (p === "admin/cleanup" && m === "POST") {
      const r = await db.prepare("DELETE FROM claim WHERE updated < ?").bind(Date.now() - 180 * 864e5).run();
      return J({ deleted: r.meta.changes });
    }
  }
  return ERR("Nepoznata ruta", 404);
}
