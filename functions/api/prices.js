// /api/prices/* — praćenje cijena i akcija u trgovinama koje korisnik sam doda (Cloudflare D1, binding DB).
// Privatnost: poslužitelj zna samo anonimnu pretplatu (nasumični id s uređaja), adrese proizvoda koje ona prati
// i pravila obavijesti (prag, akcija). Bez imena, e-adrese i podataka o psu. Cijene su javne i dijele se među
// pretplatama (isti proizvod se dohvaća jednom za sve).
// Pristojnost prema trgovinama: robots.txt, iskren User-Agent i potpis bota (Web Bot Auth), rijetko (svakih 8 do 10 h),
// najviše 2 proizvoda iste trgovine po pokretanju, poštuje 429 / Retry-After; ne zaobilazi zaštite ni prijave.
import { parseProduct, shopifyJson, wooJson, wooProductId, robotsAllows, detectPlatform, pricelistLink, parsePricelist, pricelistFiles, pricelistSubpage, decodeText, unpack, nameScore, gtin } from "./price-parse.js";
import { priceReason, normRule, isSale } from "../../public/js/price-core.js";
import { RL_TABLE, rate, rlKey, clientIp, safeEqual, appOrigin } from "./guard.js";
import { vapid, vapidAuth } from "./track.js";

export const BOT_UA = "PawToPawPriceBot/1.0 (+https://paw-to-paw.com/bot)";
const BOT_NAME = "PawToPawPriceBot";
const SCHEMA = [
  RL_TABLE,
  `CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS ptarget(id TEXT PRIMARY KEY, url TEXT UNIQUE, host TEXT, name TEXT, price REAL, cur TEXT, reg REAL, anchor REAL, avail INTEGER, gtin TEXT, sku TEXT, img TEXT, src TEXT, ok_at INTEGER, fail INTEGER DEFAULT 0, err TEXT, next_at INTEGER DEFAULT 0, created INTEGER)`,
  `CREATE INDEX IF NOT EXISTS ptarget_next ON ptarget(next_at)`,
  `CREATE TABLE IF NOT EXISTS phist(tid TEXT, t INTEGER, price REAL, reg REAL, avail INTEGER)`,
  `CREATE INDEX IF NOT EXISTS phist_tid_t ON phist(tid, t)`,
  `CREATE TABLE IF NOT EXISTS psub(sid TEXT PRIMARY KEY, secret TEXT, endpoint TEXT, created INTEGER, seen INTEGER)`,
  `CREATE TABLE IF NOT EXISTS psubt(sid TEXT, tid TEXT, rule TEXT, PRIMARY KEY(sid, tid))`,
  `CREATE INDEX IF NOT EXISTS psubt_tid ON psubt(tid)`,
  `CREATE TABLE IF NOT EXISTS pnote(id INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT, tid TEXT, t INTEGER, reason TEXT, old REAL, price REAL)`,
  `CREATE INDEX IF NOT EXISTS pnote_sid_t ON pnote(sid, t)`,
  `CREATE TABLE IF NOT EXISTS phost(host TEXT PRIMARY KEY, robots TEXT, robots_at INTEGER, until INTEGER DEFAULT 0, optout INTEGER DEFAULT 0)`
];
let ready = false;
async function init(db) {
  if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s)));
  for (const a of ["ALTER TABLE phost ADD COLUMN pricelist TEXT", "ALTER TABLE psubt ADD COLUMN grp TEXT", "ALTER TABLE ptarget ADD COLUMN sale INTEGER"]) { try { await db.prepare(a).run(); } catch (e) {} }   // starije baze
  ready = true;
}

const CORS = {"access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS"};
const J = (o, s = 200, h = {}) => Response.json(o, {status: s, headers: Object.assign({"cache-control": "no-store"}, CORS, h)});
const ERR = (m, s = 400, extra = {}) => J(Object.assign({error: m}, extra), s);
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const rid = (n = 18) => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const str = (v, max = 120) => String(v ?? "").trim().slice(0, max);
const jp = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
const HOUR = 3600e3, DAY = 864e5;
const KEEP_HIST = 180 * DAY, SUB_IDLE = 90 * DAY, NOTE_KEEP = 14 * DAY;
const MAX_ITEMS = 200, MAX_BYTES = 4_000_000, MAX_LIST_BYTES = 8_000_000;

/* ---------- adrese: samo javne https stranice (bez IP adresa, prijave i neobičnih portova) ---------- */
export function safeUrl(s, env = {}) {
  let u; try { u = new URL(String(s || "").trim()); } catch (e) { return null; }
  if (u.username || u.password) return null;
  const test = env.PRICE_TEST && u.protocol === "http:" && u.hostname === "localhost";
  if (!test) {
    if (u.protocol !== "https:" || u.port) return null;
    const h = u.hostname.toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) || /^\d+\.\d+\.\d+\.\d+$/.test(h) || /(^|\.)(localhost|local|internal|lan|home\.arpa)$/.test(h)) return null;
  }
  /* proizvod iz službenog cjenika (bez vlastite stranice): adresa cjenika + #pl=<šifra> */
  u.hash = /^#pl=[\w.%-]{1,60}$/.test(u.hash) ? u.hash : "";
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_|_ga$|ref$)/i.test(k)) u.searchParams.delete(k);
  return u.toString();
}
export const tidOf = async url => (await sha(url)).slice(0, 20);
const hostKey = u => { const x = new URL(u); return x.host.replace(/^www\./, ""); };

/* ---------- Web Bot Auth (HTTP Message Signatures, Ed25519): trgovine mogu provjeriti da smo to stvarno mi ---------- */
async function botKey(db) {
  const r = await db.prepare("SELECT v FROM cfg WHERE k = 'botkey'").first();
  if (r) { const v = JSON.parse(r.v); v.key = await crypto.subtle.importKey("jwk", v.jwk, {name: "Ed25519"}, false, ["sign"]); return v; }
  const kp = await crypto.subtle.generateKey({name: "Ed25519"}, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("jwk", kp.publicKey), jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const kid = b64u(await crypto.subtle.digest("SHA-256", enc.encode(JSON.stringify({crv: "Ed25519", kty: "OKP", x: pub.x}))));   // RFC 7638
  await db.prepare("INSERT OR IGNORE INTO cfg(k, v) VALUES('botkey', ?)").bind(JSON.stringify({jwk, x: pub.x, kid})).run();
  return botKey(db);
}
const agentOf = env => (env && env.BOT_ORIGIN) || "https://paw-to-paw.com";
async function signFor(v, authority, components, params, extra = {}) {
  const lines = components.map(c => `${c.name}: ${c.value}`);
  const p = `(${components.map(c => c.name).join(" ")});` + params;
  const sig = await crypto.subtle.sign({name: "Ed25519"}, v.key, enc.encode(lines.concat(`"@signature-params": ${p}`).join("\n")));
  return Object.assign({"Signature-Input": `sig1=${p}`, "Signature": `sig1=:${b64(sig)}:`}, extra);
}
export async function botHeaders(db, env, url) {
  const v = await botKey(db), now = Math.floor(Date.now() / 1000), agent = `"${agentOf(env)}"`;
  return signFor(v, null, [{name: `"@authority"`, value: new URL(url).host}, {name: `"signature-agent"`, value: agent}],
    `created=${now};expires=${now + 60};keyid="${v.kid}";alg="ed25519";nonce="${rid(16)}";tag="web-bot-auth"`, {"Signature-Agent": agent});
}
/* /.well-known/http-message-signatures-directory (potpisan odgovor, kako traži Cloudflare) */
export async function botDirectory(req, env) {
  if (!env.DB) return new Response("Not found", {status: 404});
  await init(env.DB);
  const v = await botKey(env.DB), now = Math.floor(Date.now() / 1000), host = new URL(req.url).host;
  const sig = await signFor(v, null, [{name: `"@authority";req`, value: host}], `created=${now};expires=${now + 300};keyid="${v.kid}";alg="ed25519";tag="http-message-signatures-directory"`);
  return new Response(JSON.stringify({keys: [{kty: "OKP", crv: "Ed25519", x: v.x}]}), {headers: Object.assign({"content-type": "application/http-message-signatures-directory+json", "cache-control": "public, max-age=3600"}, sig)});
}

/* ---------- dohvat stranica uz robots.txt i stanku po trgovini ---------- */
async function hostRow(db, host) { return (await db.prepare("SELECT * FROM phost WHERE host = ?").bind(host).first()) || {host, robots: null, robots_at: 0, until: 0, optout: 0}; }
async function robotsOk(db, env, url) {
  const u = new URL(url), host = hostKey(url), h = await hostRow(db, host);
  if (h.optout) return {ok: false, why: "optout"};
  if (h.until > Date.now()) return {ok: false, why: "pause"};
  let txt = h.robots;
  if (txt == null || Date.now() - h.robots_at > DAY) {
    txt = "";
    try { const r = await fetch(`${u.protocol}//${u.host}/robots.txt`, {headers: {"user-agent": BOT_UA}, redirect: "follow", signal: AbortSignal.timeout(10000)});
      if (r.ok) txt = (await r.text()).slice(0, 200000); else if (r.status >= 500) txt = "User-agent: *\nDisallow: /"; } catch (e) {}
    await db.prepare("INSERT INTO phost(host, robots, robots_at) VALUES(?,?,?) ON CONFLICT(host) DO UPDATE SET robots = excluded.robots, robots_at = excluded.robots_at").bind(host, txt, Date.now()).run();
  }
  return robotsAllows(txt, BOT_NAME, u.pathname + u.search) ? {ok: true} : {ok: false, why: "robots"};
}
async function pauseHost(db, host, ms) { await db.prepare("INSERT INTO phost(host, until) VALUES(?,?) ON CONFLICT(host) DO UPDATE SET until = excluded.until").bind(host, Date.now() + ms).run(); }
async function getText(db, env, url, accept = "text/html,application/xhtml+xml", max = MAX_BYTES) {
  for (let hop = 0; hop < 4; hop++) {
    const safe = safeUrl(url, env); if (!safe) return {err: "url"};
    url = safe;
    const rb = await robotsOk(db, env, url); if (!rb.ok) return {err: rb.why};
    let r;
    try { r = await fetch(url, {headers: Object.assign({"user-agent": BOT_UA, accept, "accept-language": "hr,en;q=0.8"}, await botHeaders(db, env, url)), redirect: "manual", signal: AbortSignal.timeout(15000)}); }
    catch (e) { return {err: "network"}; }
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = new URL(r.headers.get("location"), url).toString(); continue; }
    if (r.status === 429 || r.status === 503) { const ra = Number(r.headers.get("retry-after")); await pauseHost(db, hostKey(url), Math.min(48 * HOUR, Math.max(HOUR, (isFinite(ra) && ra > 0 ? ra * 1000 : 6 * HOUR)))); return {err: "busy", status: r.status}; }
    if (r.status === 401 || r.status === 403) return {err: "blocked", status: r.status};
    if (!r.ok) return {err: "http", status: r.status};
    const reader = r.body.getReader(), parts = []; let n = 0;
    while (n < max) { const {done, value} = await reader.read(); if (done) break; parts.push(value); n += value.length; }
    try { reader.cancel(); } catch (e) {}
    const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p.subarray(0, Math.min(p.length, n - o)), o); o += p.length; if (o >= n) break; }
    const type = r.headers.get("content-type") || "";
    let raw = buf; if (max === MAX_LIST_BYTES) { try { raw = await unpack(buf, max); } catch (e) { return {err: "empty"}; } }   /* cjenik u .zip ili .gz */
    return {text: decodeText(raw, type), url, type};
  }
  return {err: "redirects"};
}
async function getJson(db, env, url) { const r = await getText(db, env, url, "application/json"); if (r.err) return null; try { return JSON.parse(r.text); } catch (e) { return null; } }

/* ---------- službeni cjenik trgovine: jednom dnevno, predmemorija u Workeru (isti cjenik za sve korisnike) ---------- */
const LISTS = new Map();   // host → {at, rows, file}
const LIST_TTL = 6 * HOUR, LIST_ERR_TTL = HOUR / 4;
async function setPricelist(db, host, url) { await db.prepare("INSERT INTO phost(host, pricelist) VALUES(?,?) ON CONFLICT(host) DO UPDATE SET pricelist = excluded.pricelist").bind(host, url).run(); LISTS.delete(host); }
export async function listRows(db, env, host) {
  const h = await hostRow(db, host); if (!h.pricelist) return null;
  const c = LISTS.get(host); if (c && Date.now() - c.at < (c.err ? LIST_ERR_TTL : LIST_TTL)) return c;
  const keep = o => { LISTS.set(host, o = Object.assign({at: Date.now()}, o)); return o; };
  const get = (u, accept) => getText(db, env, u, accept, MAX_LIST_BYTES), DATA = "text/csv,application/xml,text/xml,*/*;q=0.5";
  const isData = p => !/<html/i.test(p.text.slice(0, 2000)) && (/csv|\bxml/i.test(p.type) || /^\s*(\uFEFF)?\s*(<\?xml|[^<\n]*[;,\t][^<\n]*\n)/.test(p.text.slice(0, 2000)));
  let page = await get(h.pricelist, "text/html,text/csv,application/xml,text/xml;q=0.9,*/*;q=0.5");
  if (page.err) return keep({rows: [], err: page.err});
  if (isData(page)) return keep({rows: parsePricelist(page.text), file: page.url});
  let files = pricelistFiles(page.text, page.url);
  if (!files.length) {   /* popis je na podstranici ili u okviru: najviše jedan korak dalje */
    const sub = pricelistSubpage(page.text, page.url), p2 = sub && await get(sub, "text/html,*/*;q=0.5");
    if (p2 && !p2.err) { if (isData(p2)) return keep({rows: parsePricelist(p2.text), file: p2.url}); files = pricelistFiles(p2.text, p2.url); }
  }
  if (!files.length) return keep({rows: [], err: "nofile"});
  let err = null;
  for (const file of files.slice(0, 2)) {   /* današnja datoteka katkad još nije dostupna: tada sljedeća */
    const f = await get(file, DATA); if (f.err) { err = f.err; continue; }
    const rows = parsePricelist(f.text); if (rows.length) return keep({rows, file}); err = null;
  }
  return keep(err ? {rows: [], err} : {rows: [], file: files[0]});
}
const findRow = (rows, code, g) => (code && rows.find(r => r.code && r.code.toLowerCase() === String(code).toLowerCase())) || (g && rows.find(r => r.gtin === g)) || null;
const fromRow = r => ({name: r.brand && !r.name.toLowerCase().includes(r.brand.toLowerCase()) ? r.brand + " " + r.name : r.name, price: r.price, cur: "EUR", reg: r.reg, anchor: r.anchor, avail: r.avail, gtin: r.gtin, sku: r.code, sale: r.sale, src: "cjenik"});
const plCode = url => { const m = String(url).match(/#pl=([^#]+)$/); return m ? decodeURIComponent(m[1]) : null; };

/* podaci sa stranice + redak cjenika: ono što cjenik ne navodi (dostupnost, precrtana cijena, barkod) ostaje sa stranice */
function fromList(p, r) {
  const l = fromRow(r), o = Object.assign({}, p); for (const k of Object.keys(l)) if (l[k] != null) o[k] = l[k];
  o.name = p.name || l.name; if (!(o.reg > o.price)) o.reg = null;
  return o;
}
/* stranica proizvoda → cijena (schema.org / meta, pa Shopify ili WooCommerce JSON ako je trgovina na toj platformi) */
export async function readProduct(db, env, url, known = {}) {
  /* proizvod samo iz cjenika */
  const pc = plCode(url);
  if (pc) { const l = await listRows(db, env, hostKey(url)); if (!l || l.err) return {err: (l && l.err) || "nolist"}; const r = findRow(l.rows, pc); return r ? fromRow(r) : {err: "notinlist"}; }
  /* poznata šifra ili barkod i trgovina s cjenikom: dovoljan je cjenik, stranica se ne otvara (osim kad cjenik ne navodi dostupnost) */
  const lk = known.sku || known.gtin ? await listRows(db, env, hostKey(url)) : null, kr = lk && !lk.err && findRow(lk.rows, known.sku, known.gtin);
  const knownRow = kr ? Object.assign(fromRow(kr), {name: known.name || fromRow(kr).name}) : null;
  if (knownRow && kr.avail != null) return knownRow;
  const page = await getText(db, env, url); if (page.err) return knownRow && page.err !== "http" ? Object.assign(knownRow, {avail: known.avail ?? null}) : {err: page.err, status: page.status};
  let p = parseProduct(page.text, page.url);
  const u = new URL(page.url);
  if (p.platform === "shopify" && /\/products\/[^/]+/.test(u.pathname)) {
    const j = await getJson(db, env, `${u.origin}${u.pathname.replace(/\/$/, "").replace(/(\/products\/[^/]+).*$/, "$1")}.js${u.search}`);
    const s = shopifyJson(j, page.url, known.sku); if (s && s.price != null) p = Object.assign({}, p, s, {cur: p.cur || "EUR", anchor: p.anchor, img: s.img || p.img});
  } else if (p.platform === "woocommerce") {
    const id = wooProductId(page.text);
    if (id) { const s = wooJson(await getJson(db, env, `${u.origin}/wp-json/wc/store/v1/products/${id}`)); if (s && s.price != null) p = Object.assign({}, p, s, {anchor: p.anchor, img: s.img || p.img}); }
  }
  const host = hostKey(page.url);
  if (p.pricelist && !(await hostRow(db, host)).pricelist) await setPricelist(db, host, p.pricelist);
  /* cjenik ima prednost za cijenu, akciju i sidrenu cijenu (službeni podatak), kad se proizvod nađe po šifri ili barkodu */
  if (p.sku || p.gtin) { const l = await listRows(db, env, host); const r = l && !l.err && findRow(l.rows, p.sku, p.gtin); if (r) p = fromList(p, r); }
  if (p.price == null) return {err: "noprice", name: p.name, platform: p.platform};
  return p;
}

/* ---------- osvježavanje jednog cilja i obavijesti ---------- */
async function refresh(db, env, t, pushTo) {
  const now = Date.now(), p = await readProduct(db, env, t.url, t.ok_at ? {sku: t.sku, gtin: t.gtin, name: t.name, avail: t.avail == null ? null : !!t.avail} : {});
  if (p.err) {
    const fail = (t.fail || 0) + 1, wait = p.err === "busy" ? 6 * HOUR : Math.min(72, 2 ** Math.min(fail, 6)) * HOUR;
    await db.prepare("UPDATE ptarget SET fail = ?, err = ?, next_at = ? WHERE id = ?").bind(fail, p.err, now + wait, t.id).run();
    return false;
  }
  const avail = p.avail === false ? 0 : 1, next = now + (p.src === "cjenik" ? 12 : 8) * HOUR + Math.floor(Math.random() * 2 * HOUR);
  const changed = t.price == null || Math.abs(p.price - t.price) > 0.004 || (t.reg ?? null) !== (p.reg ?? null) || (t.avail ?? 1) !== avail || (t.sale != null && !!t.sale !== isSale(p));
  const st = [db.prepare("UPDATE ptarget SET name = ?, price = ?, cur = ?, reg = ?, anchor = ?, avail = ?, gtin = ?, sku = ?, img = ?, src = ?, sale = ?, ok_at = ?, fail = 0, err = NULL, next_at = ? WHERE id = ?")
    .bind(str(p.name, 200) || t.name, p.price, p.cur || "EUR", p.reg ?? null, p.anchor ?? t.anchor ?? null, avail, p.gtin || null, p.sku || null, p.img ? str(p.img, 500) : null, p.src || null, isSale(p) ? 1 : 0, now, next, t.id)];
  if (changed) st.push(db.prepare("INSERT INTO phist(tid, t, price, reg, avail) VALUES(?,?,?,?,?)").bind(t.id, now, p.price, p.reg ?? null, avail));
  await db.batch(st);
  if (!changed || t.price == null) return true;
  const ev = {old: t.price, price: p.price, wasSale: t.sale == null && p.sale ? true : isSale(t), sale: isSale(p), wasAvail: (t.avail ?? 1) !== 0, avail: !!avail, anchor: p.anchor ?? t.anchor, reg: p.reg};
  const subs = await db.prepare("SELECT x.sid, x.rule, x.grp, s.endpoint FROM psubt x JOIN psub s ON s.sid = x.sid WHERE x.tid = ?").bind(t.id).all();
  for (const s of subs.results) {
    /* najjeftinije među trgovinama istog proizvoda (ista skupina na tom uređaju) */
    let cheapest = false;
    if (s.grp && avail) {
      const o = await db.prepare("SELECT MIN(p.price) AS m FROM psubt x JOIN ptarget p ON p.id = x.tid WHERE x.sid = ? AND x.grp = ? AND x.tid != ? AND p.price IS NOT NULL AND (p.avail IS NULL OR p.avail = 1)").bind(s.sid, s.grp, t.id).first();
      cheapest = !!(o && o.m != null && p.price < o.m && !(t.price < o.m));
    }
    const reason = priceReason(Object.assign({cheapest}, ev), jp(s.rule, {})); if (!reason) continue;
    /* najviše jedna obavijest za isti proizvod dnevno (osim ponovne dostupnosti) */
    if (reason !== "back" && await db.prepare("SELECT 1 FROM pnote WHERE sid = ? AND tid = ? AND t > ? AND reason != 'back'").bind(s.sid, t.id, now - DAY).first()) continue;
    await db.prepare("INSERT INTO pnote(sid, tid, t, reason, old, price) VALUES(?,?,?,?,?,?)").bind(s.sid, t.id, now, reason, t.price, p.price).run();
    if (s.endpoint) pushTo.set(s.sid, s.endpoint);
  }
  return true;
}
async function pushAll(db, env, pushTo) {
  if (!pushTo.size) return 0;
  const v = await vapid(db); let n = 0;
  await Promise.all([...pushTo].map(async ([sid, endpoint]) => {
    try {
      const r = await fetch(endpoint, {method: "POST", headers: {TTL: "86400", Urgency: "normal", Authorization: await vapidAuth(v, endpoint), "Content-Length": "0"}});
      if ([400, 401, 403, 404, 410].includes(r.status)) await db.prepare("UPDATE psub SET endpoint = NULL WHERE sid = ?").bind(sid).run();
      else if (r.ok) n++;
    } catch (e) {}
  }));
  return n;
}
/* niz ciljeva: najviše 2 iste trgovine po pokretanju (pristojnost), ukupno PRICE_BATCH (zadano 12: besplatni Workers plan ima 50 podzahtjeva po pokretanju) */
async function runDue(db, env, list) {
  const per = new Map(), pushTo = new Map(); let n = 0;
  for (const t of list) {
    const h = t.host || hostKey(t.url); if ((per.get(h) || 0) >= 2) continue; per.set(h, (per.get(h) || 0) + 1);
    try { if (await refresh(db, env, t, pushTo)) n++; } catch (e) { console.error(e); }
  }
  await pushAll(db, env, pushTo);
  return n;
}

export async function scheduled(env) {
  const db = env.DB; if (!db) return; await init(db);
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM phist WHERE t < ?").bind(now - KEEP_HIST),
    db.prepare("DELETE FROM pnote WHERE t < ?").bind(now - NOTE_KEEP),
    db.prepare("DELETE FROM psubt WHERE sid IN (SELECT sid FROM psub WHERE seen < ?)").bind(now - SUB_IDLE),
    db.prepare("DELETE FROM psub WHERE seen < ?").bind(now - SUB_IDLE),
    db.prepare("DELETE FROM phist WHERE tid IN (SELECT id FROM ptarget WHERE created < ? AND id NOT IN (SELECT tid FROM psubt))").bind(now - DAY),
    db.prepare("DELETE FROM ptarget WHERE created < ? AND id NOT IN (SELECT tid FROM psubt)").bind(now - DAY)
  ]);
  const batch = Math.max(1, Math.min(50, Number(env.PRICE_BATCH) || 12));
  const due = await db.prepare("SELECT * FROM ptarget WHERE next_at <= ? AND id IN (SELECT tid FROM psubt) ORDER BY next_at LIMIT ?").bind(now, batch * 3).all();
  await runDue(db, env, due.results.slice(0, batch * 3));
}

async function body(req) { try { return await req.json(); } catch (e) { return {}; } }
async function subOf(db, sid, secret) {
  const s = await db.prepare("SELECT * FROM psub WHERE sid = ?").bind(str(sid, 40)).first();
  return s && safeEqual(s.secret, await sha(String(secret || ""))) ? s : null;
}
const pub = t => ({id: t.id, url: t.url, host: t.host, name: t.name, price: t.price, cur: t.cur, reg: t.reg, anchor: t.anchor, avail: t.avail == null ? null : !!t.avail, gtin: t.gtin, sale: !!t.sale, img: t.img, ok: t.ok_at, err: t.err, next: t.next_at});

export async function handle(req, env, ctx) {
  if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
  const db = env.DB; if (!db) return ERR("Praćenje cijena nije postavljeno na poslužitelju (D1)", 503);
  await init(db);
  const url = new URL(req.url), [a] = url.pathname.replace(/^\/api\/prices\/?/, "").split("/").filter(Boolean), m = req.method, ip = clientIp(req);
  /* dohvat tuđih stranica samo iz vlastite aplikacije (ne kao javni proxy) */
  const fromApp = () => { const o = req.headers.get("origin"), sfs = req.headers.get("sec-fetch-site"); return o ? !!appOrigin(req) || o === url.origin : !sfs || sfs === "same-origin" || sfs === "none"; };

  /* provjera trgovine: naziv, platforma, službeni cjenik, smije li se pratiti (robots.txt) */
  if (a === "shop" && m === "POST") {
    if (!fromApp()) return ERR("origin", 403);
    if (!(await rate(db, await rlKey("pr-probe", ip), 40, HOUR))) return ERR("Previše provjera, pokušaj kasnije", 429);
    const bd = await body(req), u = safeUrl(bd.url, env); if (!u) return ERR("Neispravna adresa");
    const home = new URL("/", u).toString(), page = await getText(db, env, home);
    const host = hostKey(home), hr = await hostRow(db, host);
    let pl = bd.pricelist ? safeUrl(bd.pricelist, env) : null;
    if (pl) { const x = new URL(pl); x.searchParams.delete("srsltid"); pl = x.toString(); }   /* oznaka iz Google rezultata */
    if (bd.pricelist && (!pl || hostKey(pl) !== host)) return ERR("Cjenik mora biti na adresi trgovine");
    if (page.err && !pl) return J({host, url: home, ok: false, err: page.err, robots: page.err !== "robots"});
    const og = page.text && (page.text.match(/<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']+)/i) || [])[1];
    const title = page.text && (page.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    const found = pl || (page.text && pricelistLink(page.text, page.url)) || hr.pricelist || null;
    if (found && found !== hr.pricelist) await setPricelist(db, host, found);
    let list = null;
    if (found) { const l = await listRows(db, env, host); list = {rows: l.rows.length, barcodes: l.rows.filter(r => r.gtin).length, sales: l.rows.filter(r => r.sale).length, err: l.err || (l.rows.length ? null : "empty")}; }
    return J({host, url: page.url || home, ok: !page.err || !!(list && list.rows), robots: page.err !== "robots", err: page.err || null, name: str(((og || title || host) + "").replace(/\s+/g, " "), 80), platform: page.text ? detectPlatform(page.text) : null, pricelist: found, list, optout: !!hr.optout});
  }
  /* provjera proizvoda prije praćenja */
  if (a === "probe" && m === "POST") {
    if (!fromApp()) return ERR("origin", 403);
    if (!(await rate(db, await rlKey("pr-probe", ip), 40, HOUR))) return ERR("Previše provjera, pokušaj kasnije", 429);
    const u = safeUrl((await body(req)).url, env); if (!u) return ERR("Neispravna adresa");
    const p = await readProduct(db, env, u);
    return J(Object.assign({url: u, host: hostKey(u), id: await tidOf(u)}, p));
  }
  /* traženje proizvoda po barkodu (i nazivu) u trgovinama korisnika: cjenik, Shopify, WooCommerce; korisnik potvrdi ponude */
  if (a === "find" && m === "POST") {
    if (!fromApp()) return ERR("origin", 403);
    if (!(await rate(db, await rlKey("pr-find", ip), 30, HOUR))) return ERR("Previše traženja, pokušaj kasnije", 429);
    const bd = await body(req), g = gtin(bd.barcode), q = str([bd.brand, bd.name].filter(Boolean).join(" "), 160);
    if (!g && q.length < 3) return ERR("Upiši barkod ili naziv");
    const shops = (Array.isArray(bd.shops) ? bd.shops : []).slice(0, 8);
    const out = await Promise.all(shops.map(async sh => {
      const u = safeUrl(sh && sh.url, env); if (!u) return null;
      const host = hostKey(u), origin = new URL(u).origin, hits = [];
      try {
        const l = await listRows(db, env, host);
        if (l && !l.err) {
          let rs = g ? l.rows.filter(r => r.gtin === g).map(r => [r, "barcode"]) : [];
          if (!rs.length && q) rs = l.rows.map(r => [r, "name", nameScore(q, (r.brand || "") + " " + r.name)]).filter(x => x[2] >= 0.6).sort((a, b) => b[2] - a[2]).slice(0, 4);
          const h = await hostRow(db, host);
          for (const [r, how] of rs) if (r.code) hits.push(Object.assign(fromRow(r), {url: `${h.pricelist.replace(/#.*$/, "")}#pl=${encodeURIComponent(r.code)}`, match: how, from: "cjenik"}));
        }
        if (!hits.length && (sh.platform === "shopify" || sh.platform === "woocommerce")) {
          for (const term of [q || g].filter(Boolean)) {   /* Shopify i WooCommerce obično ne pretražuju barkod: traži se po nazivu, korisnik potvrdi */
            if (sh.platform === "shopify") {
              const j = await getJson(db, env, `${origin}/search/suggest.json?q=${encodeURIComponent(term)}&resources[type]=product&resources[limit]=4`);
              for (const p of ((j && j.resources && j.resources.results && j.resources.results.products) || [])) {
                const score = q ? nameScore(q, p.title) : 0.6; if (score < 0.6 || !p.url) continue;
                hits.push({name: str(p.title, 200), price: Number(p.price) || null, cur: "EUR", reg: Number(p.compare_at_price_max) > Number(p.price) ? Number(p.compare_at_price_max) : null, avail: p.available !== false, url: new URL(p.url, origin).toString().replace(/\?.*$/, ""), match: "name", from: "shopify"});
              }
            } else {
              const j = await getJson(db, env, `${origin}/wp-json/wc/store/v1/products?search=${encodeURIComponent(term)}&per_page=4`);
              for (const p of (Array.isArray(j) ? j : [])) {
                const w = wooJson(p), score = q ? nameScore(q, w && w.name) : 0.6; if (!w || !p.permalink || score < 0.6) continue;
                hits.push(Object.assign(w, {url: p.permalink, match: "name", from: "woocommerce"}));
              }
            }
          }
        }
      } catch (e) { console.error(e); }
      return {host, hits: hits.slice(0, 4)};
    }));
    return J({gtin: g, shops: out.filter(Boolean)});
  }
  /* popis praćenih adresa ovog uređaja (zamjena cijelog popisa) */
  if (a === "watch" && m === "PUT") {
    if (!(await rate(db, await rlKey("pr-watch", ip), 120, HOUR))) return ERR("Previše zahtjeva", 429);
    const bd = await body(req), now = Date.now();
    let s = bd.sid ? await subOf(db, bd.sid, bd.secret) : null, secret = null;
    if (!s) { secret = rid(24); s = {sid: rid(12)}; await db.prepare("INSERT INTO psub(sid, secret, created, seen) VALUES(?,?,?,?)").bind(s.sid, await sha(secret), now, now).run(); }
    const ep = bd.endpoint === null ? null : bd.endpoint ? str(bd.endpoint, 1000) : undefined;
    if (ep && !(/^https:\/\//.test(ep) || (env.ALLOW_HTTP_PUSH && /^http:\/\/localhost/.test(ep)))) return ERR("Neispravna pretplata");
    const items = [], seen = new Set();
    for (const it of (Array.isArray(bd.items) ? bd.items : []).slice(0, MAX_ITEMS)) {
      const u = safeUrl(it && it.url, env); if (!u || seen.has(u)) continue; seen.add(u);
      items.push({url: u, id: await tidOf(u), rule: JSON.stringify(normRule(it.rule)), grp: it.g ? str(it.g, 80) : null});
    }
    const st = [db.prepare("UPDATE psub SET seen = ?" + (ep !== undefined ? ", endpoint = ?" : "") + " WHERE sid = ?").bind(...(ep !== undefined ? [now, ep, s.sid] : [now, s.sid])),
      db.prepare("DELETE FROM psubt WHERE sid = ?").bind(s.sid)];
    for (const it of items) st.push(db.prepare("INSERT OR IGNORE INTO ptarget(id, url, host, next_at, created) VALUES(?,?,?,0,?)").bind(it.id, it.url, hostKey(it.url), now),
      db.prepare("INSERT INTO psubt(sid, tid, rule, grp) VALUES(?,?,?,?)").bind(s.sid, it.id, it.rule, it.grp));
    await db.batch(st);
    /* novi proizvodi dobiju cijenu odmah (do 3), ostali kod sljedećeg crona */
    if (items.length) {
      const fresh = await db.prepare(`SELECT * FROM ptarget WHERE ok_at IS NULL AND (fail = 0 OR fail IS NULL) AND id IN (${items.map(() => "?").join(",")}) LIMIT 3`).bind(...items.map(i => i.id)).all();
      if (fresh.results.length) { const job = runDue(db, env, fresh.results); if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job; }
    }
    return J(Object.assign({sid: s.sid, items: items.map(i => ({url: i.url, id: i.id}))}, secret ? {secret} : {}));
  }
  if (a === "watch" && m === "DELETE") {
    const bd = await body(req), s = await subOf(db, bd.sid, bd.secret);
    if (s) await db.batch([db.prepare("DELETE FROM psubt WHERE sid = ?").bind(s.sid), db.prepare("DELETE FROM pnote WHERE sid = ?").bind(s.sid), db.prepare("DELETE FROM psub WHERE sid = ?").bind(s.sid)]);
    return J({ok: true});
  }
  /* trenutne cijene i povijest (javni podaci o cijenama, po id-u cilja) */
  if (a === "t" && m === "GET") {
    if (!(await rate(db, await rlKey("pr-t", ip), 600, 60000))) return ERR("Previše zahtjeva", 429);
    const ids = (url.searchParams.get("ids") || "").split(",").map(x => x.trim()).filter(x => /^[0-9a-f]{20}$/.test(x)).slice(0, MAX_ITEMS);
    if (!ids.length) return J({items: []});
    const q = ids.map(() => "?").join(","), since = Date.now() - KEEP_HIST;
    const ts = await db.prepare(`SELECT * FROM ptarget WHERE id IN (${q})`).bind(...ids).all();
    const hs = await db.prepare(`SELECT tid, t, price, reg, avail FROM phist WHERE tid IN (${q}) AND t > ? ORDER BY t`).bind(...ids, since).all();
    const by = new Map(); for (const h of hs.results) { if (!by.has(h.tid)) by.set(h.tid, []); by.get(h.tid).push([h.t, h.price, h.reg, h.avail]); }
    return J({items: ts.results.map(t => Object.assign(pub(t), {hist: (by.get(t.id) || []).slice(-120)}))});
  }
  /* obavijesti za service worker (push bez sadržaja) */
  if (a === "inbox" && m === "GET") {
    if (!(await rate(db, await rlKey("pr-inbox", ip), 600, 60000))) return ERR("Previše zahtjeva", 429);
    const s = await subOf(db, url.searchParams.get("sid"), url.searchParams.get("k")); if (!s) return ERR("Nema pretplate", 401);
    const since = +url.searchParams.get("since") || Date.now() - DAY;
    const r = await db.prepare("SELECT n.tid, n.t, n.reason, n.old, n.price, p.name, p.host, p.cur, p.url FROM pnote n JOIN ptarget p ON p.id = n.tid WHERE n.sid = ? AND n.t > ? ORDER BY n.t DESC LIMIT 10").bind(s.sid, since).all();
    await db.prepare("UPDATE psub SET seen = ? WHERE sid = ?").bind(Date.now(), s.sid).run();
    return J({notes: r.results});
  }
  /* samo u testovima: odmah dohvati sve praćene proizvode */
  if (a === "run" && m === "POST" && env.PRICE_TEST) {
    const all = await db.prepare("SELECT * FROM ptarget WHERE id IN (SELECT tid FROM psubt)").all();
    return J({n: await runDue(db, env, all.results)});
  }
  /* trgovina koja ne želi praćenje: vlasnik upisuje domenu (administrator, ADMIN_TOKEN) */
  if (a === "optout" && m === "POST") {
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!env.ADMIN_TOKEN || !safeEqual(tok, env.ADMIN_TOKEN)) return ERR("Nije dopušteno", 401);
    const bd = await body(req), host = str(bd.host, 120).toLowerCase().replace(/^www\./, ""); if (!/^[a-z0-9.-]+(:\d+)?$/.test(host)) return ERR("Neispravna domena");
    await db.prepare("INSERT INTO phost(host, optout) VALUES(?,?) ON CONFLICT(host) DO UPDATE SET optout = excluded.optout").bind(host, bd.off === false ? 0 : 1).run();
    return J({ok: true, host});
  }
  return ERR("Not found", 404);
}
