// /api/users/* — popis korisnika (samo uz pristanak), obavijest autoru o prijavama i anonimna statistika korištenja.
// - Popis korisnika: tko pristane („Upiši me u popis korisnika”), šalje ime iz aplikacije, imena i pasmine pasa, jezik i adresu;
//   pri prijavi Googleom dodaje se e-adresa i ime s Google računa. Zapis je vezan uz nasumični ID instalacije (uid).
//   Povlačenje pristanka briše zapis. Zapis bez aktivnosti briše se nakon godinu dana.
// - Obavijest autoru (e-mail): nova registracija i prijava Googleom (najviše jednom u 12 h po korisniku). Bez pristanka
//   e-mail ne sadrži ime ni e-adresu, samo približnu lokaciju, uređaj i jezik.
// - Anonimna statistika korištenja (samo uz pristanak za anonimne podatke): dnevni zbroj po ključu (aktivni uređaji, jezik,
//   platforma, instalirana aplikacija, otvoreni dijelovi aplikacije). Nema ID-a, imena ni IP adrese; zapisi se ne mogu povezati.
import { mime } from "./feedback.js";
import { hashId } from "./beta.js";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS app_user(uid TEXT PRIMARY KEY, sub TEXT, email TEXT, gname TEXT, name TEXT, dogs TEXT, lang TEXT, host TEXT,
    country TEXT, device TEXT, pwa INTEGER, first INTEGER, last INTEGER, signins INTEGER DEFAULT 0, mailed INTEGER DEFAULT 0, iph TEXT)`,
  `CREATE INDEX IF NOT EXISTS app_user_sub ON app_user(sub)`,
  `CREATE INDEX IF NOT EXISTS app_user_last ON app_user(last)`,
  `CREATE TABLE IF NOT EXISTS notify(k TEXT PRIMARY KEY, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS usage(day TEXT, k TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(day, k))`
];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }

const DAY = 86400e3, YEAR = 365 * DAY, MAIL_EVERY = 12 * 3600e3;
const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const UID = /^[A-Za-z0-9_-]{16,64}$/;
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const isAdmin = (env, req) => env.ADMIN_TOKEN && (req.headers.get("authorization") || "") === "Bearer " + env.ADMIN_TOKEN;
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const ipHash = async req => hex(await crypto.subtle.digest("SHA-256", enc.encode("usr:" + new Date().toISOString().slice(0, 10) + ":" + (req.headers.get("cf-connecting-ip") || "local"))));

/* ---------- podaci o zahtjevu (za e-mail; IP se ne sprema) ---------- */
function device(ua) {
  ua = ua || "";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /CrOS/.test(ua) ? "ChromeOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "?";
  const br = /EdgA?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /OPR\//.test(ua) ? "Opera" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "?";
  return os === "?" && br === "?" ? "nepoznat" : os + " · " + br;
}
function where(req) {
  const c = req.cf || {};
  return {country: /^[A-Z]{2}$/.test(c.country || "") ? c.country : "", place: [c.city, c.region, c.country].filter(Boolean).map(x => clean(x, 40)).join(", ")};
}
const when = t => new Date(t).toLocaleString("hr-HR", {timeZone: "Europe/Zagreb", dateStyle: "medium", timeStyle: "short"});
const parseDogs = s => { try { const a = JSON.parse(s || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const dogsText = a => a.length ? a.map(d => d.name + (d.breed ? ` (${d.breed})` : "")).join(", ") : "—";
function cleanDogs(a) {
  return (Array.isArray(a) ? a : []).slice(0, 10).map(d => ({name: clean(d && d.name, 40), breed: clean(d && d.breed, 60)})).filter(d => d.name);
}
const KIND = {legacy: "otvoreno (bez pozivnice)", invite: "pozivnica", household: "ukućanin (pozvan u kućanstvo)", admin: "dodao administrator", seat: "korisnik od prije", unknown: "—"};

/* ---------- e-mail autoru (Cloudflare Email Routing, binding MAIL) ---------- */
export async function mail(env, {subject, text, replyTo, id}) {
  if (!env.MAIL) return false;
  const {EmailMessage} = await import("cloudflare:email");
  const from = env.MAIL_FROM || "paw-to-paw@geekranius.stream", to = env.MAIL_TO || "vedran.art@gmail.com";
  await env.MAIL.send(new EmailMessage(from, to, mime({from, fromName: "Paw to Paw", to, replyTo, subject, text, id})));
  return true;
}
async function totals(db, now) {
  const r = await db.prepare("SELECT COUNT(*) n, SUM(first > ?) d, SUM(email IS NOT NULL AND email != '') e FROM app_user").bind(now - DAY).first();
  return `Popis korisnika: ${r.n || 0} (s e-adresom ${r.e || 0}) · novih u zadnja 24 h: ${r.d || 0}`;
}
const adminUrl = req => `https://${new URL(req.url).host}/#admin`;
function userLines(u, req) {
  const w = where(req);
  return [
    u.name ? `Ime u aplikaciji: ${u.name}` : null,
    u.email ? `E-adresa: ${u.email}${u.gname ? ` (Google: ${u.gname})` : ""}` : "E-adresa: nije prijavljen Googleom",
    `Psi: ${dogsText(parseDogs(u.dogs))}`,
    `Jezik: ${u.lang === "en" ? "engleski" : "hrvatski"} · adresa: ${u.host || new URL(req.url).host}`,
    `Lokacija (približno, po IP-u): ${w.place || "nepoznato"}`,
    `Uređaj: ${device(req.headers.get("user-agent"))}${u.pwa ? " · instalirana aplikacija" : ""}`,
    `Prvi put: ${when(u.first)}${u.signins ? ` · prijava Googleom: ${u.signins}.` : ""}`
  ].filter(x => x !== null);
}

/* ---------- prijava Googleom (poziva /api/google/token nakon provjere bete) ---------- */
export async function noteSignIn(env, request, claims, o = {}) {
  if (!env.DB || !claims || !claims.sub) return;
  const db = env.DB; await init(db);
  const now = Date.now(), sub = await hashId("sub", claims.sub), w = where(request), host = new URL(request.url).host;
  const email = claims.email && claims.email_verified !== false ? clean(claims.email, 200) : "", gname = clean(claims.name, 80);
  const lang = o.lang === "en" ? "en" : "hr", kind = KIND[o.kind] || KIND.unknown;
  if (o.reg && UID.test(o.uid || "")) {
    /* uz pristanak: e-adresa i Google ime idu u zapis ove instalacije (drugi zapisi istog računa dobivaju istu e-adresu) */
    const old = await db.prepare("SELECT * FROM app_user WHERE uid = ?").bind(o.uid).first();
    await db.prepare(`INSERT INTO app_user(uid, sub, email, gname, lang, host, country, device, pwa, first, last, signins) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(uid) DO UPDATE SET sub = excluded.sub, email = excluded.email, gname = excluded.gname, lang = excluded.lang, host = excluded.host,
      country = excluded.country, device = excluded.device, pwa = excluded.pwa, last = excluded.last, signins = signins + 1`)
      .bind(o.uid, sub, email, gname, lang, host, w.country, device(request.headers.get("user-agent")), o.pwa ? 1 : 0, now, now).run();
    const u = await db.prepare("SELECT * FROM app_user WHERE uid = ?").bind(o.uid).first();
    if (old && old.email === email && now - (old.mailed || 0) < MAIL_EVERY) return;   // nova e-adresa uz zapis javlja se odmah
    const first = !old && o.kind !== "seat";
    const sent = await mail(env, {subject: `[${first ? "Novi korisnik" : "Prijava"}] ${u.name || gname || email} <${email || "bez e-adrese"}>`, replyTo: email || undefined, id: "u" + now + "." + o.uid.slice(0, 8),
      text: [`${first ? "Novi korisnik se prijavio Googleom" : "Korisnik se prijavio Googleom"} u aplikaciju Paw to Paw.`, "", ...userLines(u, request), `Pristup: ${kind}${o.invite ? " " + clean(o.invite, 40) : ""}`, "",
        await totals(db, now), "", email ? "Odgovori na ovaj e-mail da pišeš korisniku." : null, `Administracija: ${adminUrl(request)}`].filter(x => x !== null).join("\n")}).catch(e => { console.error("users mail", e.message); return false; });
    if (sent) await db.prepare("UPDATE app_user SET mailed = ? WHERE uid = ?").bind(now, o.uid).run();
    return;
  }
  /* bez pristanka: samo da je netko ušao (bez imena i e-adrese), najviše jednom u 12 h po računu */
  const k = "s:" + sub, n = await db.prepare("SELECT at FROM notify WHERE k = ?").bind(k).first();
  if (n && now - n.at < MAIL_EVERY) return;
  await db.prepare("INSERT OR REPLACE INTO notify(k, at) VALUES(?, ?)").bind(k, now).run();
  await mail(env, {subject: `[Prijava] korisnik bez pristanka na popis${o.kind === "seat" ? "" : " (prvi put)"}`, id: "s" + now + "." + sub.slice(0, 8),
    text: [`Netko se prijavio Googleom u aplikaciju Paw to Paw, ali nije pristao na upis u popis korisnika, pa ime i e-adresa nisu poslani.`, "",
      `Jezik: ${lang === "en" ? "engleski" : "hrvatski"} · adresa: ${host}`, `Lokacija (približno, po IP-u): ${w.place || "nepoznato"}`,
      `Uređaj: ${device(request.headers.get("user-agent"))}${o.pwa ? " · instalirana aplikacija" : ""}`, `Pristup: ${kind}`, `Vrijeme: ${when(now)}`, "", await totals(db, now)].join("\n")}).catch(e => console.error("users mail", e.message));
}
/* osvježavanje prijave: zadnja aktivnost (najviše jednom na sat) */
export async function seen(env, claims) {
  if (!env.DB || !claims || !claims.sub) return;
  await init(env.DB); const now = Date.now();
  await env.DB.prepare("UPDATE app_user SET last = ? WHERE sub = ? AND last < ?").bind(now, await hashId("sub", claims.sub), now - 3600e3).run();
}
export async function scheduled(env) {
  if (!env.DB) return; await init(env.DB); const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM app_user WHERE last < ?").bind(now - YEAR),
    env.DB.prepare("DELETE FROM notify WHERE at < ?").bind(now - 30 * DAY),
    env.DB.prepare("DELETE FROM usage WHERE day < ?").bind(new Date(now - 2 * YEAR).toISOString().slice(0, 10))
  ]);
}

export async function handle(request, env) {
  if (!env.DB) return J({error: "Nema baze"}, 503);
  const db = env.DB; await init(db);
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/users\/?/, ""), m = request.method, now = Date.now();

  /* upis ili osvježavanje zapisa (samo uz pristanak; aplikacija šalje kad se nešto promijeni ili jednom dnevno) */
  if (p === "register" && m === "POST") {
    const b = await request.json().catch(() => null); if (!b || !UID.test(b.uid || "")) return J({error: "uid"}, 400);
    const name = clean(b.name, 60), dogs = JSON.stringify(cleanDogs(b.dogs)), lang = b.lang === "en" ? "en" : "hr", host = url.host, w = where(request);
    const old = await db.prepare("SELECT * FROM app_user WHERE uid = ?").bind(b.uid).first();
    if (!old) {
      const iph = await ipHash(request), c = await db.prepare("SELECT COUNT(*) n FROM app_user WHERE iph = ? AND first > ?").bind(iph, now - DAY).first();
      if ((c.n || 0) >= 20) return J({error: "limit"}, 429);
      await db.prepare("INSERT INTO app_user(uid, name, dogs, lang, host, country, device, pwa, first, last, iph) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(b.uid, name, dogs, lang, host, w.country, device(request.headers.get("user-agent")), b.pwa ? 1 : 0, now, now, iph).run();
      const u = await db.prepare("SELECT * FROM app_user WHERE uid = ?").bind(b.uid).first();
      const sent = await mail(env, {subject: `[Novi korisnik] ${name || "bez imena"}${parseDogs(dogs).length ? " · " + parseDogs(dogs).map(d => d.name).join(", ") : ""}`, id: "r" + now + "." + b.uid.slice(0, 8),
        text: ["Novi korisnik se upisao u popis korisnika aplikacije Paw to Paw.", "", ...userLines(u, request), "", await totals(db, now), "", `Administracija: ${adminUrl(request)}`].join("\n")})
        .catch(e => { console.error("users mail", e.message); return false; });
      if (sent) await db.prepare("UPDATE app_user SET mailed = ? WHERE uid = ?").bind(now, b.uid).run();
      return J({ok: true, new: true});
    }
    await db.prepare("UPDATE app_user SET name = ?, dogs = ?, lang = ?, host = ?, country = COALESCE(NULLIF(?, ''), country), device = ?, pwa = ?, last = ? WHERE uid = ?")
      .bind(name, dogs, lang, host, w.country, device(request.headers.get("user-agent")), b.pwa ? 1 : 0, now, b.uid).run();
    return J({ok: true});
  }
  /* povučen pristanak: zapis se briše */
  if (p === "forget" && m === "POST") {
    const b = await request.json().catch(() => null); if (!b || !UID.test(b.uid || "")) return J({error: "uid"}, 400);
    await db.prepare("DELETE FROM app_user WHERE uid = ?").bind(b.uid).run();
    return J({ok: true});
  }
  /* anonimna statistika korištenja: jedan zbroj po danu (bez ID-a uređaja) */
  if (p === "usage" && m === "POST") {
    const b = await request.json().catch(() => null), today = new Date(now).toISOString().slice(0, 10);
    if (!b || !/^\d{4}-\d{2}-\d{2}$/.test(b.day || "") || b.day > today || b.day < new Date(now - 14 * DAY).toISOString().slice(0, 10)) return J({error: "day"}, 400);
    const keys = new Set();   // prvi zahtjev uređaja u danu broji uređaj, jezik, platformu i instalaciju; ostali samo nove dijelove
    if (b.first) { keys.add("active"); keys.add("lang:" + (b.lang === "en" ? "en" : "hr")); keys.add("pwa:" + (b.pwa ? 1 : 0)); if (/^(android|ios|windows|macos|linux|chromeos|other)$/.test(b.plat || "")) keys.add("plat:" + b.plat); }
    for (const r of (Array.isArray(b.routes) ? b.routes : []).slice(0, 40)) if (/^[a-z]{2,20}$/.test(r)) keys.add("r:" + r);
    for (const f of (Array.isArray(b.feat) ? b.feat : []).slice(0, 40)) if (/^[a-z][a-z0-9_]{1,30}$/.test(f)) keys.add("f:" + f);
    if (!keys.size) return J({ok: true});
    await db.batch([...keys].map(k => db.prepare("INSERT INTO usage(day, k, n) VALUES(?, ?, 1) ON CONFLICT(day, k) DO UPDATE SET n = n + 1").bind(b.day, k)));
    return J({ok: true});
  }
  /* administracija: popis korisnika i statistika korištenja */
  if (p === "admin" && m === "GET") {
    if (!isAdmin(env, request)) return J({error: "Nemaš pristup"}, 401);
    const users = (await db.prepare("SELECT uid, email, gname, name, dogs, lang, host, country, device, pwa, first, last, signins, mailed FROM app_user ORDER BY first DESC LIMIT 500").all()).results
      .map(u => Object.assign(u, {dogs: parseDogs(u.dogs)}));
    const t = await db.prepare("SELECT COUNT(*) n, SUM(email IS NOT NULL AND email != '') e, SUM(last > ?) a7 FROM app_user").bind(now - 7 * DAY).first();
    const since = new Date(now - 30 * DAY).toISOString().slice(0, 10);
    const days = (await db.prepare("SELECT day, n FROM usage WHERE k = 'active' AND day >= ? ORDER BY day").bind(since).all()).results;
    const sums = (await db.prepare("SELECT k, SUM(n) n FROM usage WHERE day >= ? AND k != 'active' GROUP BY k ORDER BY n DESC").bind(since).all()).results;
    return J({total: t.n || 0, withEmail: t.e || 0, active7: t.a7 || 0, users, usage: {days, sums}, mail: !!env.MAIL});
  }
  const md = p.match(/^admin\/([A-Za-z0-9_-]{16,64})$/);
  if (md && m === "DELETE") {
    if (!isAdmin(env, request)) return J({error: "Nemaš pristup"}, 401);
    await db.prepare("DELETE FROM app_user WHERE uid = ?").bind(md[1]).run();
    return J({ok: true});
  }
  return J({error: "ruta"}, 404);
}
