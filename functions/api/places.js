// /api/places — mjesta za pse koja su dodali korisnici i ocjene gužve (public/js/views/places.js).
// Slike vide drugi tek kad ih administrator odobri.
// Osnovni popis je statičan (public/data/places-*.json). Ovdje su samo javni podaci: mjesto i ocjena, bez imena i lokacije korisnika.
// Uređaj ima nasumični ključ samo za ovo (zaglavlje x-place-key); u bazi je njegov sažetak, da jedan uređaj ima jednu ocjenu i može obrisati svoje mjesto.
import { RL_TABLE, rate, rlKey, clientIp, sha256hex, safeEqual } from "./guard.js";
import { ID, SLOTS, COUNTRIES, checkNew, near } from "../../public/js/places-core.js";
import { mail } from "./users.js";

const DAY = 86400e3, VOTE_DAYS = 365, HIDE = 3, ADD_DAY = 10, ADD_ALL_DAY = 200, VOTE_HOUR = 60;
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS place(id TEXT PRIMARY KEY, cc TEXT, type TEXT, name TEXT, city TEXT, lat REAL, lon REAL, fenced INTEGER, note TEXT, phone TEXT, web TEXT, at INTEGER, who TEXT, ok INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS place_cc ON place(cc)`,
  `CREATE TABLE IF NOT EXISTS place_vote(pid TEXT, who TEXT, slot TEXT, lvl INTEGER, at INTEGER, PRIMARY KEY(pid, who, slot))`,
  `CREATE TABLE IF NOT EXISTS place_fact(pid TEXT, who TEXT, k TEXT, v INTEGER, at INTEGER, PRIMARY KEY(pid, who, k))`,
  `CREATE TABLE IF NOT EXISTS place_photo(id TEXT PRIMARY KEY, pid TEXT, who TEXT, at INTEGER, ok INTEGER DEFAULT 0, data BLOB)`,
  `CREATE INDEX IF NOT EXISTS place_photo_pid ON place_photo(pid)`,
  RL_TABLE
];
/* slike: samo JPEG do 400 kB (aplikacija ih smanji), najviše toliko da D1 ostane u besplatnom dijelu; javne su tek nakon odobrenja */
const PHOTO_MAX = 400000, PHOTO_ALL = 800, PHOTO_DAY = 12, PHOTO_PLACE = 8;
/* JPEG bez metapodataka (EXIF s lokacijom, XMP, komentari); null ako datoteka nije ispravan JPEG */
export function cleanJpeg(b) {
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const out = [b.subarray(0, 2)]; let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null; const k = b[i + 1], n = (b[i + 2] << 8) | b[i + 3]; if (n < 2 || i + 2 + n > b.length) return null;
    if (k === 0xda) { let e = b.length; while (e > i && !(b[e - 2] === 0xff && b[e - 1] === 0xd9)) e--; if (e <= i + 2 + n) return null; out.push(b.subarray(i, e)); const r = new Uint8Array(out.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of out) { r.set(x, o); o += x.length; } return r; }
    if (!(k >= 0xe1 && k <= 0xef) && k !== 0xfe) out.push(b.subarray(i, i + 2 + n)); i += 2 + n;
  }
  return null;
}
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }
const J = (o, s = 200, cache = "no-store") => Response.json(o, {status: s, headers: {"cache-control": cache}});
const KEY = /^[A-Za-z0-9_-]{32,64}$/;
const isAdmin = (env, req) => !!env.ADMIN_TOKEN && safeEqual(req.headers.get("authorization") || "", "Bearer " + env.ADMIN_TOKEN);
const wipe = (db, id) => db.batch(["place WHERE id", "place_vote WHERE pid", "place_fact WHERE pid", "place_photo WHERE pid"].map(t => db.prepare(`DELETE FROM ${t} = ?`).bind(id)));

/* javni podaci: dodana mjesta, zbirne ocjene i odobrene slike (koristi ih i javna stranica places-page.js) */
export async function publicData(db, cc) {
  await init(db);
  const [pl, vo, fa, ph] = await db.batch([
    db.prepare("SELECT id, type, name, city, lat, lon, fenced, note, phone, web, ok FROM place WHERE cc = ? ORDER BY at DESC LIMIT 3000").bind(cc),
    db.prepare("SELECT pid, slot, AVG(lvl) a, COUNT(*) n FROM place_vote WHERE at > ? GROUP BY pid, slot").bind(Date.now() - VOTE_DAYS * DAY),
    db.prepare("SELECT pid, k, SUM(v = 1) y, SUM(v = 0) n FROM place_fact GROUP BY pid, k"),
    db.prepare("SELECT id, pid FROM place_photo WHERE ok = 1 ORDER BY at")]);
  const stat = {}, of = id => stat[id] || (stat[id] = {a: 0, n: 0, s: {}, f: [0, 0], gone: 0, ph: []});
  for (const r of vo.results) { const s = of(r.pid); s.a = (s.a * s.n + r.a * r.n) / (s.n + r.n); s.n += r.n; s.s[r.slot] = [Math.round(r.a * 100) / 100, r.n]; }
  for (const r of fa.results) { const s = of(r.pid); if (r.k === "fence") s.f = [r.y, r.n]; else if (r.k === "gone") s.gone = r.y; }
  for (const r of ph.results) of(r.pid).ph.push(r.id);
  for (const s of Object.values(stat)) s.a = Math.round(s.a * 100) / 100;
  return {places: pl.results.filter(x => x.ok || !stat[x.id] || stat[x.id].gone < HIDE), stat};
}

export async function handle(request, env, ctx) {
  if (!env.DB) return J({error: "db"}, 503);
  await init(env.DB); const db = env.DB, now = Date.now(), m = request.method, url = new URL(request.url);
  const [p, sub] = url.pathname.replace(/^\/api\/places\/?/, "").split("/");

  /* javno: dodana mjesta i zbirne ocjene */
  if (!p && m === "GET") {
    const cc = url.searchParams.get("cc") || "hr"; if (!COUNTRIES[cc]) return J({error: "cc"}, 400);
    return J(await publicData(db, cc), 200, "public, max-age=60");
  }
  if (p === "photo" && m === "GET" && /^[0-9a-f]{24}$/.test(sub || "")) {
    const adm = isAdmin(env, request), r = await db.prepare("SELECT data, ok FROM place_photo WHERE id = ?").bind(sub).first(); if (!r || (!r.ok && !adm)) return J({error: "gone"}, 404);
    return new Response(new Uint8Array(r.data), {headers: {"content-type": "image/jpeg", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'", "cache-control": r.ok ? "public, max-age=3600" : "no-store"}});
  }
  if (p === "admin") {
    if (!isAdmin(env, request)) return J({error: "Nemaš pristup"}, 401);
    if (m === "GET" && !sub) return J({photos: (await db.prepare("SELECT h.id, h.pid, h.at, h.ok, p.name, p.city FROM place_photo h LEFT JOIN place p ON p.id = h.pid ORDER BY h.ok, h.at DESC LIMIT 60").all()).results, items: (await db.prepare("SELECT p.id, p.type, p.name, p.city, p.lat, p.lon, p.note, p.at, p.ok, (SELECT COUNT(*) FROM place_fact f WHERE f.pid = p.id AND f.k = 'gone' AND f.v = 1) gone FROM place p ORDER BY p.ok, p.at DESC LIMIT 300").all()).results});
    if (sub === "photo") { const h = url.pathname.split("/").pop(); if (!/^[0-9a-f]{24}$/.test(h)) return J({error: "id"}, 400);
      if (m === "PUT") await db.prepare("UPDATE place_photo SET ok = 1 WHERE id = ?").bind(h).run(); else if (m === "DELETE") await db.prepare("DELETE FROM place_photo WHERE id = ?").bind(h).run(); else return J({error: "method"}, 405); return J({ok: true}); }
    if (!ID.test(sub || "")) return J({error: "id"}, 400);
    if (m === "PUT") { await db.prepare("UPDATE place SET ok = 1 WHERE id = ?").bind(sub).run(); return J({ok: true}); }
    if (m === "DELETE") { await wipe(db, sub); return J({ok: true}); }
    return J({error: "method"}, 405);
  }

  const key = request.headers.get("x-place-key") || ""; if (!KEY.test(key)) return J({error: "key"}, 401);
  const who = (await sha256hex("place:" + key)).slice(0, 40), ip = clientIp(request);
  if (p === "forget" && m === "POST") {   // sve ocjene i slike ovog uređaja; dodana mjesta ostaju, ali bez veze s uređajem
    await db.batch([db.prepare("DELETE FROM place_vote WHERE who = ?").bind(who), db.prepare("DELETE FROM place_fact WHERE who = ?").bind(who), db.prepare("UPDATE place SET who = '' WHERE who = ?").bind(who), db.prepare("DELETE FROM place_photo WHERE who = ?").bind(who)]);
    return J({ok: true});
  }
  if (!p && m === "POST") {
    const c = checkNew(await request.json().catch(() => null) || {}); if (!c.ok) return J({error: c.error}, 400);
    const n = c.place, around = (await db.prepare("SELECT id, type, lat, lon FROM place WHERE cc = ? AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?").bind(n.cc, n.lat - .002, n.lat + .002, n.lon - .002, n.lon + .002).all()).results;
    const dup = near(around, n); if (dup) return J({error: "exists", id: dup.id}, 409);
    if (!(await rate(db, await rlKey("pl-add", ip), ADD_DAY, DAY)) || !(await rate(db, "pl-add-all", ADD_ALL_DAY, DAY))) return J({error: "rate"}, 429);
    const id = "u" + [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, "0")).join("");
    await db.prepare("INSERT INTO place(id, cc, type, name, city, lat, lon, fenced, note, phone, web, at, who) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, n.cc, n.type, n.name, n.city, n.lat, n.lon, n.fenced, n.note, n.phone, n.web, now, who).run();
    ctx.waitUntil(mail(env, {subject: `[Novo mjesto za pse] ${n.name}, ${n.city}`, id: "pl" + now + "." + id, text: ["Korisnik je dodao mjesto na kartu. Već je vidljivo svima, s oznakom „nije provjereno”.", "", `Naziv: ${n.name}`, `Grad: ${n.city}`, `Vrsta: ${n.type}`, n.note ? `Napomena: ${n.note}` : null,
      `Karta: https://www.openstreetmap.org/?mlat=${n.lat}&mlon=${n.lon}#map=18/${n.lat}/${n.lon}`, "", `Potvrdi ili obriši: https://${url.host}/#admin`].filter(x => x !== null).join("\n")}).catch(e => console.error("places mail", e.message)));
    return J({ok: true, id});
  }
  if (p === "photo" && m === "DELETE") { const w = await db.prepare("DELETE FROM place_photo WHERE id = ? AND who = ?").bind(sub || "", who).run(); return w.meta.changes ? J({ok: true}) : J({error: "key"}, 403); }
  if (!ID.test(p || "")) return J({error: "id"}, 400);
  const own = p[0] === "u" ? await db.prepare("SELECT who FROM place WHERE id = ?").bind(p).first() : null;
  if (p[0] === "u" && !own) return J({error: "gone"}, 404);
  if (m === "DELETE" && !sub) { if (!own || !safeEqual(own.who, who)) return J({error: "key"}, 403); await wipe(db, p); return J({ok: true}); }
  if (sub === "photo" && m === "POST") {
    if ((+request.headers.get("content-length") || 0) > PHOTO_MAX) return J({error: "size"}, 413);
    if (!(await rate(db, await rlKey("pl-ph", ip), PHOTO_DAY, DAY))) return J({error: "rate"}, 429);
    const raw = new Uint8Array(await request.arrayBuffer()); if (raw.length > PHOTO_MAX) return J({error: "size"}, 413);
    const img = cleanJpeg(raw); if (!img) return J({error: "image"}, 400);
    const c = await db.prepare("SELECT COUNT(*) n, SUM(pid = ?) k FROM place_photo").bind(p).first(); if (c.n >= PHOTO_ALL || (c.k || 0) >= PHOTO_PLACE) return J({error: "full"}, 409);
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join("");
    await db.prepare("INSERT INTO place_photo(id, pid, who, at, data) VALUES(?, ?, ?, ?, ?)").bind(id, p, who, now, img.buffer).run();
    if (await rate(db, "pl-ph-mail", 5, DAY)) ctx.waitUntil(mail(env, {subject: "[Slika mjesta za pse] čeka odobrenje", id: "ph" + now + "." + id, text: `Korisnik je poslao sliku mjesta. Nije javna dok je ne odobriš.\n\nPregledaj: https://${url.host}/#admin`}).catch(e => console.error("places mail", e.message)));
    return J({ok: true, id});
  }
  if (m !== "PUT" || !["vote", "fence", "gone"].includes(sub)) return J({error: "method"}, 405);
  if (!(await rate(db, await rlKey("pl-vote", ip), VOTE_HOUR, 3600e3))) return J({error: "rate"}, 429);
  const b = await request.json().catch(() => null) || {};
  if (sub === "vote") {
    if (!Number.isInteger(b.level) || b.level < 1 || b.level > 5 || !SLOTS.includes(b.slot)) return J({error: "level"}, 400);
    await db.prepare("INSERT OR REPLACE INTO place_vote(pid, who, slot, lvl, at) VALUES(?, ?, ?, ?, ?)").bind(p, who, b.slot, b.level, now).run();
  } else {
    if (typeof b.v !== "boolean") return J({error: "v"}, 400);
    await db.prepare("INSERT OR REPLACE INTO place_fact(pid, who, k, v, at) VALUES(?, ?, ?, ?, ?)").bind(p, who, sub, b.v ? 1 : 0, now).run();
  }
  return J({ok: true});
}
/* cron: stare ocjene gužve se brišu */
export async function scheduled(env) { if (!env.DB) return; await init(env.DB); await env.DB.prepare("DELETE FROM place_vote WHERE at < ?").bind(Date.now() - VOTE_DAYS * DAY).run(); }
