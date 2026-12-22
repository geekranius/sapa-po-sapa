// /api/feedback — prijave problema, prijedlozi i upiti za suradnju (sponzorstvo, donacije) iz aplikacije.
// Svaka prijava: zapis u D1 → GitHub issue u privatnom repozitoriju za prijave, bez e-adrese → e-mail autoru (s e-adresom za odgovor).
// Status i odgovor (komentar koji počinje s „Odgovor:” ili „Reply:”) korisnik vidi u aplikaciji pod „Moje prijave”.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY, kind TEXT, title TEXT, body TEXT, org TEXT, contact TEXT, lang TEXT, diag TEXT, ip TEXT, at INTEGER,
    issue INTEGER, mailed INTEGER DEFAULT 0, state TEXT, reason TEXT, labels TEXT, reply TEXT, ncom INTEGER DEFAULT 0, checked INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS feedback_ip ON feedback(ip, at)`
];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }

export const KINDS = {
  bug: {label: "prijava", hr: "Problem", en: "Problem"},
  idea: {label: "prijedlog", hr: "Prijedlog", en: "Idea"},
  partner: {label: "suradnja", hr: "Suradnja / sponzorstvo", en: "Partnership / sponsorship"}
};
const LIMIT = {hour: 5, day: 20, all: 500};
const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,180}\.[A-Za-z]{2,24}$/;
const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const rid = () => "fb_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replace(/\+/g, "-").replace(/\//g, "_");
const isAdmin = (env, req) => env.ADMIN_TOKEN && (req.headers.get("authorization") || "") === "Bearer " + env.ADMIN_TOKEN;
/* tekst bez kontrolnih znakova (osim novog reda i tabulatora), skraćen */
const clean = (s, n) => String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, n);
const oneLine = (s, n) => clean(s, 400).replace(/\s+/g, " ").slice(0, n).trim();
/* @spominjanja i reference u tekstu korisnika ne smiju nikoga obavještavati na GitHubu */
const quiet = s => s.replace(/@(?=[A-Za-z0-9])/g, "@​").replace(/```/g, "ˋˋˋ");

/* ---------- GitHub ---------- */
async function gh(env, path, opt = {}) {
  const r = await fetch((env.GITHUB_API || "https://api.github.com") + path, Object.assign({}, opt, {headers: {
    authorization: "Bearer " + env.GITHUB_TOKEN, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28",
    "user-agent": "paw-to-paw-feedback", "content-type": "application/json"}}));
  if (!r.ok) throw new Error("GitHub " + r.status);
  return r.json();
}
const repo = env => env.GITHUB_REPO || "geekranius/sapa-po-sapa-arhiva";
function issueBody(f) {
  const k = KINDS[f.kind], lines = [
    `**${k.hr}** · ${f.lang === "en" ? "engleski" : "hrvatski"}${f.page ? ` · \`#${f.page.replace(/[`\s]/g, "")}\`` : ""}${f.org ? ` · ${quiet(f.org)}` : ""}`, "",
    f.body.split("\n").map(l => "> " + quiet(l)).join("\n"), ""];
  if (f.diag) lines.push("<details><summary>Tehnički podaci</summary>", "", "```json", quiet(f.diag), "```", "", "</details>", "");
  lines.push("---", `_Iz aplikacije · ${f.id} · ${f.contact ? "korisnik je ostavio e-adresu (samo u e-mailu)" : "bez kontakta"}._`,
    "_Odgovor korisniku: komentar koji počinje s `Odgovor:` (ili `Reply:`) prikazuje se u aplikaciji pod „Moje prijave”._");
  return lines.join("\n");
}
async function createIssue(env, f) {
  if (!env.GITHUB_TOKEN) return null;
  const j = await gh(env, `/repos/${repo(env)}/issues`, {method: "POST", body: JSON.stringify({
    title: f.title, body: issueBody(f), labels: [KINDS[f.kind].label, "iz-aplikacije"]})});
  return j && j.number ? j.number : null;
}

/* ---------- e-mail (Cloudflare Email Routing, binding MAIL) ---------- */
const b64 = s => { let bin = ""; for (const x of enc.encode(s)) bin += String.fromCharCode(x); return btoa(bin); };
/* zaglavlje: ASCII ostaje, ostalo RFC 2047 riječi po 10 znakova (svaka kraća od 75) */
function hdr(s) {
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const ch = [...s], out = []; for (let i = 0; i < ch.length; i += 10) out.push("=?UTF-8?B?" + b64(ch.slice(i, i + 10).join("")) + "?=");
  return out.join("\r\n ");
}
export function mime({from, fromName, to, replyTo, subject, text, id}) {
  return [`From: ${hdr(fromName)} <${from}>`, `To: <${to}>`, replyTo ? `Reply-To: <${replyTo}>` : null, `Subject: ${hdr(subject)}`,
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${id}@${from.split("@")[1]}>`, "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(text).replace(/.{76}/g, "$&\r\n")].filter(x => x !== null).join("\r\n");
}
async function sendMail(env, f, issue) {
  if (!env.MAIL) return false;
  const {EmailMessage} = await import("cloudflare:email");
  const from = env.MAIL_FROM || "paw-to-paw@geekranius.stream", to = env.MAIL_TO || "vedran.art@gmail.com", k = KINDS[f.kind];
  const text = [`${k.hr}${issue ? ` · GitHub #${issue}` : ""} · ${f.lang === "en" ? "engleski" : "hrvatski"}${f.page ? ` · #${f.page}` : ""}`,
    f.org ? `Organizacija: ${f.org}` : null, f.contact ? `Kontakt: ${f.contact} (odgovori na ovaj e-mail)` : "Kontakt: nije ostavljen", "",
    f.title, "", f.body, "", issue ? `https://github.com/${repo(env)}/issues/${issue}` : "GitHub issue nije napravljen (provjeri GITHUB_TOKEN).",
    f.diag ? "\nTehnički podaci:\n" + f.diag : null, "", f.id].filter(x => x !== null).join("\n");
  const raw = mime({from, fromName: "Paw to Paw", to, replyTo: f.contact, subject: `[${k.hr}] ${f.title}`, text, id: f.id});
  await env.MAIL.send(new EmailMessage(from, to, raw));
  return true;
}

/* ---------- status s GitHuba (najviše svakih 5 min po prijavi) ---------- */
const REPLY = /^\s*(odgovor|reply)\s*:\s*/i;
async function refresh(env, db, row) {
  const is = await gh(env, `/repos/${repo(env)}/issues/${row.issue}`);
  const labels = (is.labels || []).map(l => typeof l === "string" ? l : l.name).filter(n => n && !Object.values(KINDS).some(k => k.label === n) && n !== "iz-aplikacije");
  let reply = row.reply;
  if (is.comments && is.comments !== row.ncom) {
    const cs = await gh(env, `/repos/${repo(env)}/issues/${row.issue}/comments?per_page=100`);
    const last = (cs || []).filter(c => REPLY.test(c.body || "")).pop();
    reply = last ? clean(last.body.replace(REPLY, "").split(/\n\s*-{3,}\s*\n/)[0], 2000) || null : null;   // bez potpisa ispod „---”
  }
  const o = {state: is.state === "closed" ? "closed" : "open", reason: is.state_reason || null, labels: JSON.stringify(labels.slice(0, 6)), reply, ncom: is.comments || 0, checked: Date.now()};
  await db.prepare("UPDATE feedback SET state = ?, reason = ?, labels = ?, reply = ?, ncom = ?, checked = ? WHERE id = ?").bind(o.state, o.reason, o.labels, o.reply, o.ncom, o.checked, row.id).run();
  return Object.assign({}, row, o);
}
const pub = r => ({id: r.id, kind: r.kind, title: r.title, at: r.at, issue: r.issue || null, state: r.state || "open", reason: r.reason || null,
  labels: (() => { try { return JSON.parse(r.labels || "[]"); } catch (e) { return []; } })(), reply: r.reply || null});

export async function handle(request, env) {
  if (!env.DB) return J({error: "Nema baze"}, 503);
  const db = env.DB; await init(db);
  const url = new URL(request.url), p = url.pathname.replace(/^\/api\/feedback\/?/, ""), m = request.method, now = Date.now();

  if (p === "" && m === "POST") {
    const b = await request.json().catch(() => null); if (!b || typeof b !== "object") return J({error: "json"}, 400);
    if (b.hp) return J({ok: true, id: rid(), issue: null});           // zamka za botove: tiho „uspije”
    const kind = KINDS[b.kind] ? b.kind : "bug", body = clean(b.text, 5000);
    if (body.length < 10) return J({error: "text"}, 400);
    const contact = EMAIL.test(String(b.contact || "").trim()) ? String(b.contact).trim() : "";
    const ip = hex(await crypto.subtle.digest("SHA-256", enc.encode("fb:" + new Date().toISOString().slice(0, 10) + ":" + (request.headers.get("cf-connecting-ip") || "local"))));
    const n = await db.prepare("SELECT SUM(ip = ? AND at > ?) h, SUM(ip = ? AND at > ?) d, COUNT(*) a FROM feedback WHERE at > ?").bind(ip, now - 3600e3, ip, now - 86400e3, now - 86400e3).first();
    if ((n.h || 0) >= LIMIT.hour || (n.d || 0) >= LIMIT.day || (n.a || 0) >= LIMIT.all) return J({error: "limit"}, 429);
    let diag = ""; if (b.diag && typeof b.diag === "object") { try { diag = JSON.stringify(b.diag, null, 1).slice(0, 6000); } catch (e) {} }
    const f = {id: rid(), kind, body, contact, diag, lang: b.lang === "en" ? "en" : "hr", page: oneLine(b.page, 40).replace(/[^\w\-/]/g, ""),
      org: kind === "partner" ? oneLine(b.org, 120) : "", title: oneLine(b.title, 100)};
    if (!f.title) { const first = oneLine(body.split("\n")[0], 400); f.title = first.length > 80 ? first.slice(0, 79).trim() + "…" : first; }
    await db.prepare("INSERT INTO feedback(id, kind, title, body, org, contact, lang, diag, ip, at, state) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')")
      .bind(f.id, kind, f.title, body, f.org, contact, f.lang, diag, ip, now).run();
    let issue = null, mailed = false;
    try { issue = await createIssue(env, f); } catch (e) { console.error("feedback issue", e.message); }
    try { mailed = await sendMail(env, f, issue); } catch (e) { console.error("feedback mail", e.message); }
    await db.prepare("UPDATE feedback SET issue = ?, mailed = ? WHERE id = ?").bind(issue, mailed ? 1 : 0, f.id).run();
    return J({ok: true, id: f.id, issue});
  }

  if (p === "status" && m === "GET") {
    const ids = (url.searchParams.get("ids") || "").split(",").filter(x => /^fb_[\w-]{8,20}$/.test(x)).slice(0, 30);
    if (!ids.length) return J({items: []});
    const rows = (await db.prepare(`SELECT * FROM feedback WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results;
    let budget = 6; const items = [], ttl = Number(env.FEEDBACK_TTL ?? 300e3);
    for (const r of rows.sort((a, b) => b.at - a.at)) {
      let x = r;
      if (r.issue && env.GITHUB_TOKEN && now - (r.checked || 0) >= ttl && budget-- > 0) { try { x = await refresh(env, db, r); } catch (e) {} }
      items.push(pub(x));
    }
    return J({items});
  }

  /* administracija: zadnje prijave s kontaktom (rezerva ako GitHub ili e-mail ne rade) */
  if (p === "admin" && m === "GET") {
    if (!isAdmin(env, request)) return J({error: "Nemaš pristup"}, 401);
    const rs = await db.prepare("SELECT id, kind, title, body, org, contact, lang, at, issue, mailed, state, reason FROM feedback ORDER BY at DESC LIMIT 100").all();
    return J({items: rs.results, github: !!env.GITHUB_TOKEN, mail: !!env.MAIL});
  }
  return J({error: "Not found"}, 404);
}

/* čišćenje: prijave starije od godinu dana */
export async function scheduled(env) {
  if (!env.DB) return; await init(env.DB);
  await env.DB.prepare("DELETE FROM feedback WHERE at < ?").bind(Date.now() - 365 * 86400e3).run();
}
