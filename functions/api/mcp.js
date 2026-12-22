// /api/mcp/* — MCP poslužitelj (Streamable HTTP, JSON-RPC) za vlastiti AI korisnika (Claude, ChatGPT…), i na mobitelu.
// Link: /api/mcp/<sid>.<ključ>. Aplikacija šifrira sažetak podataka o psu na uređaju (AES-GCM, ključ iz linka) i šalje ga ovamo;
// poslužitelj sprema samo šifrirani zapis i hash ključa. Ključ stiže samo u zahtjevu AI-a i ne sprema se.
// AI ne mijenja podatke izravno: propose_actions sprema prijedloge (također šifrirane), a vlasnik ih pregleda i potvrdi u aplikaciji.
import { ACTION_SCHEMA, SECTIONS, roughCheck } from "../../public/js/action-schema.js";
import { RL_TABLE, rate, rlKey, clientIp, safeEqual } from "./guard.js";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS mcp(sid TEXT PRIMARY KEY, kh TEXT, iv TEXT, data TEXT, lang TEXT, upd INTEGER, used INTEGER)`,
  `CREATE TABLE IF NOT EXISTS mcpprop(id TEXT PRIMARY KEY, sid TEXT, iv TEXT, data TEXT, at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS mcpprop_sid ON mcpprop(sid, at)`,
  RL_TABLE
];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }

export const KEEP_DAYS = 120, PROP_DAYS = 30, MAX_SNAPSHOT = 600000, MAX_PENDING = 50, MAX_BODY = 64000, MAX_BATCH = 20;
const RPC_MIN = 120, PROP_HOUR = 20, NEW_HOUR = 30, UPD_HOUR = 240;
export const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS", "access-control-expose-headers": "mcp-session-id"};
const J = (o, s = 200) => Response.json(o, {status: s, headers: Object.assign({"cache-control": "no-store"}, CORS)});
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const SID = /^[A-Za-z0-9_-]{16,40}$/, KEY = /^[A-Za-z0-9_-]{43}$/;
const keyHash = async key => hex(await crypto.subtle.digest("SHA-256", unb64u(key)));
const aesKey = key => crypto.subtle.importKey("raw", unb64u(key), "AES-GCM", false, ["encrypt", "decrypt"]);
async function seal(key, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); return {iv: b64u(iv), data: b64u(await crypto.subtle.encrypt({name: "AES-GCM", iv}, await aesKey(key), enc.encode(JSON.stringify(obj))))}; }
async function unseal(key, iv, data) { return JSON.parse(dec.decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: unb64u(iv)}, await aesKey(key), unb64u(data)))); }
const bearer = req => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");

async function row(db, sid, key) {
  if (!SID.test(sid || "") || !KEY.test(key || "")) return null;
  const r = await db.prepare("SELECT * FROM mcp WHERE sid = ?").bind(sid).first();
  return r && safeEqual(r.kh, await keyHash(key)) ? r : null;
}
/* Tijelo zahtjeva s ogranicenjem velicine: vraca {tooLarge:true} ili {text}. */
async function readBody(req) {
  const len = +req.headers.get("content-length") || 0;
  if (len > MAX_BODY) return {tooLarge: true};
  const text = await req.text();
  if (text.length > MAX_BODY) return {tooLarge: true};
  return {text};
}

export async function handle(request, env) {
  if (!env.DB) return J({error: "D1 baza nije povezana"}, 503);
  if (request.method === "OPTIONS") return new Response(null, {status: 204, headers: CORS});
  await init(env.DB);
  const url = new URL(request.url), parts = url.pathname.replace(/^\/api\/mcp\/?/, "").split("/").filter(Boolean);
  const m = request.method;
  /* MCP krajnja točka: /api/mcp/<sid>.<ključ> */
  if (parts.length === 1 && parts[0].includes(".")) {
    const [sid, key] = parts[0].split(".");
    if (m === "GET") return new Response("This MCP endpoint uses Streamable HTTP POST without an SSE stream.", {status: 405, headers: Object.assign({allow: "POST, OPTIONS"}, CORS)});
    if (m === "DELETE") return new Response(null, {status: 204, headers: CORS});
    if (m !== "POST") return J({error: "method"}, 405);
    const rb = await readBody(request);
    if (rb.tooLarge) return J({jsonrpc: "2.0", id: null, error: {code: -32600, message: "Request too large"}}, 413);
    let msg; try { msg = JSON.parse(rb.text); } catch (e) { return J({jsonrpc: "2.0", id: null, error: {code: -32700, message: "Parse error"}}, 400); }
    if (Array.isArray(msg) && msg.length > MAX_BATCH) return J({jsonrpc: "2.0", id: null, error: {code: -32600, message: "Too many requests in one batch (max 20)"}}, 400);
    const r = await row(env.DB, sid, key);
    if (!r) return J({jsonrpc: "2.0", id: Array.isArray(msg) ? null : msg && msg.id !== undefined ? msg.id : null, error: {code: -32001, message: "Unknown or revoked link. Create a new MCP link in the app (More → AI and MCP)."}}, 404);
    if (!(await rate(env.DB, "mcp-rpc:" + sid, RPC_MIN, 60000))) return J({jsonrpc: "2.0", id: Array.isArray(msg) ? null : msg && msg.id !== undefined ? msg.id : null, error: {code: -32002, message: "Too many requests. Try again in a minute."}}, 429);
    const ctx = {db: env.DB, sid, key, r, lang: r.lang === "en" ? "en" : "hr"};
    const list = Array.isArray(msg) ? msg : [msg], out = [];
    for (const one of list) { const res = await rpc(one, ctx); if (res) out.push(res); }
    await env.DB.prepare("UPDATE mcp SET used = ? WHERE sid = ?").bind(Date.now(), sid).run();
    if (!out.length) return new Response(null, {status: 202, headers: CORS});
    return J(Array.isArray(msg) ? out : out[0]);
  }
  /* upravljanje iz aplikacije: /api/mcp/<sid>/snapshot | /proposals[/<id>] | (DELETE) /<sid> — Bearer <ključ> */
  const sid = parts[0], key = bearer(request);
  if (!SID.test(sid || "") || !KEY.test(key || "")) return J({error: "link"}, 400);
  if (parts[1] === "snapshot" && m === "PUT") {
    const rb = await readBody(request);
    if (rb.tooLarge) return J({error: "podaci"}, 413);
    let b; try { b = JSON.parse(rb.text); } catch (e) { b = null; }
    if (!b || typeof b.iv !== "string" || typeof b.data !== "string" || b.iv.length > 200 || b.data.length > MAX_SNAPSHOT) return J({error: "podaci"}, 400);
    const ex = await env.DB.prepare("SELECT kh FROM mcp WHERE sid = ?").bind(sid).first(), kh = await keyHash(key);
    if (ex && !safeEqual(ex.kh, kh)) return J({error: "ključ"}, 401);
    if (ex) {
      if (!(await rate(env.DB, "mcp-upd:" + sid, UPD_HOUR, 3600e3))) return J({error: "Previše osvježavanja u kratkom vremenu"}, 429);
      await env.DB.prepare("UPDATE mcp SET iv = ?, data = ?, lang = ?, upd = ? WHERE sid = ?").bind(b.iv, b.data, b.lang === "en" ? "en" : "hr", Date.now(), sid).run();
    } else {
      if (!(await rate(env.DB, await rlKey("mcp-new", clientIp(request)), NEW_HOUR, 3600e3))) return J({error: "Previše novih linkova u kratkom vremenu"}, 429);
      await env.DB.prepare("INSERT INTO mcp(sid, kh, iv, data, lang, upd, used) VALUES(?, ?, ?, ?, ?, ?, 0)").bind(sid, kh, b.iv, b.data, b.lang === "en" ? "en" : "hr", Date.now()).run();
    }
    return J({ok: true, created: !ex});
  }
  const r = await row(env.DB, sid, key); if (!r) return J({error: "ključ"}, 401);
  if (parts.length === 1 && m === "GET") { const n = await env.DB.prepare("SELECT COUNT(*) n FROM mcpprop WHERE sid = ?").bind(sid).first(); return J({upd: r.upd, used: r.used, pending: n.n}); }
  if (parts.length === 1 && m === "DELETE") { await env.DB.batch([env.DB.prepare("DELETE FROM mcpprop WHERE sid = ?").bind(sid), env.DB.prepare("DELETE FROM mcp WHERE sid = ?").bind(sid)]); return J({ok: true}); }
  if (parts[1] === "proposals" && parts.length === 2 && m === "GET") { const rs = await env.DB.prepare("SELECT id, iv, data, at FROM mcpprop WHERE sid = ? ORDER BY at").bind(sid).all(); return J({proposals: rs.results}); }
  if (parts[1] === "proposals" && parts[2] && m === "DELETE") { await env.DB.prepare("DELETE FROM mcpprop WHERE sid = ? AND id = ?").bind(sid, parts[2]).run(); return J({ok: true}); }
  return J({error: "ruta"}, 404);
}

/* ---------- JSON-RPC ---------- */
const T = (lang, hr, en) => lang === "en" ? en : hr;
export function tools(lang) {
  const dogArg = {type: "string", description: T(lang, "Ime psa; izostavi ako je samo jedan pas", "The dog’s name; omit if there is only one dog")};
  return [
    {name: "list_dogs", title: T(lang, "Psi u kućanstvu", "Dogs in the household"), description: T(lang, "Popis pasa s osnovnim podacima i vremenom zadnjeg osvježavanja podataka iz aplikacije.", "Lists the household’s dogs with basic details and when the app last refreshed the data."),
      inputSchema: {type: "object", properties: {}}, annotations: {readOnlyHint: true, openWorldHint: false}},
    {name: "get_dog_data", title: T(lang, "Podaci o psu", "Dog data"), description: T(lang, "Podaci o psu iz aplikacije Šapa po šapa kao Markdown: profil i zdravstveni podaci, trening i vještine (s oznakama za fokus), zdravlje (cijepljenja, antiparazitici, lijekovi, rokovi), hrana i težina, šetnje, dnevnik stanja i podsjetnici. Prije savjeta uvijek pročitaj podatke.", "The dog’s data from the Paw to Paw app as Markdown: profile and health details, training and skills (with ids for focus), health (vaccinations, parasite treatments, medications, due dates), food and weight, walks, mood journal and reminders. Always read the data before giving advice."),
      inputSchema: {type: "object", properties: {dog: dogArg, sections: {type: "array", items: {type: "string", enum: SECTIONS}, description: T(lang, "Izostavi za sve odjeljke", "Omit for all sections")}}}, annotations: {readOnlyHint: true, openWorldHint: false}},
    {name: "propose_actions", title: T(lang, "Predloži upise u aplikaciju", "Propose entries in the app"), description: T(lang, "Predloži upise u aplikaciju: bilješke u dnevnik, podsjetnike (obavijest + Google kalendar), zdravstvene zapise s rokovima, terapije lijekovima s podsjetnicima od–do, težinu, zdravstvene podatke profila i fokus treninga. Ništa se ne mijenja odmah: vlasnik prijedloge pregleda i potvrdi u aplikaciji. Koristi samo činjenice iz podataka, dokumenata ili razgovora; ne izmišljaj datume ni doze.", "Propose entries in the app: journal notes, reminders (notification + Google Calendar), health records with due dates, medication courses with from–until reminders, weight, profile health details and training focus. Nothing changes immediately: the owner reviews and confirms the proposals in the app. Use only facts from the data, documents or conversation; never invent dates or doses."),
      inputSchema: {type: "object", required: ["actions"], properties: {dog: dogArg, summary: {type: "string", maxLength: 300, description: T(lang, "Jedna rečenica: što predlažeš i zašto", "One sentence: what you propose and why")}, actions: {type: "array", minItems: 1, maxItems: 40, items: ACTION_SCHEMA}}},
      annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false}},
    {name: "list_proposals", title: T(lang, "Prijedlozi na čekanju", "Pending proposals"), description: T(lang, "Prijedlozi koje vlasnik još nije pregledao (da ih ne ponavljaš).", "Proposals the owner hasn’t reviewed yet (so you don’t repeat them)."),
      inputSchema: {type: "object", properties: {}}, annotations: {readOnlyHint: true, openWorldHint: false}}
  ];
}
const instructions = lang => T(lang,
  "Šapa po šapa je aplikacija za brigu o psu i dresuru. Pri svakom pitanju o psu prvo pozovi get_dog_data. Savjetuj ISKLJUČIVO humane metode nagrađivanja (AVSAB 2021.): bez prong, šok, sprej ili davilica i bez kažnjavanja. Za zdravstvene probleme uputi na veterinara i ne navodi doze koje veterinar nije propisao. Kad vlasnik želi nešto zapisati, zakazati ili dobiti podsjetnik (npr. tablete, ampula protiv buha, kontrola), pozovi propose_actions; vlasnik prijedloge potvrđuje u aplikaciji.",
  "Paw to Paw is a dog care and training app. For any question about the dog, call get_dog_data first. Recommend EXCLUSIVELY humane, reward-based methods (AVSAB 2021): no prong, shock, spray or choke collars and no punishment. For health problems refer to a vet and don’t give doses a vet hasn’t prescribed. When the owner wants something recorded, scheduled or a reminder (e.g. tablets, flea spot-on, a check-up), call propose_actions; the owner confirms proposals in the app.");

const text = (t, isError = false) => ({content: [{type: "text", text: t}], isError});
function pickDog(snap, name) {
  const dogs = snap.dogs || []; if (!dogs.length) return {err: "no dogs"};
  if (!name) return dogs.length === 1 ? {d: dogs[0]} : {d: dogs.find(x => x.current) || dogs[0]};
  const n = String(name).toLowerCase().trim(), d = dogs.find(x => String(x.name).toLowerCase() === n) || dogs.find(x => String(x.name).toLowerCase().includes(n));
  return d ? {d} : {err: dogs.map(x => x.name).join(", ")};
}
async function rpc(msg, c) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return msg && msg.id !== undefined ? {jsonrpc: "2.0", id: msg.id, error: {code: -32600, message: "Invalid request"}} : null;
  const isNote = msg.id === undefined || msg.id === null;
  const ok = result => isNote ? null : {jsonrpc: "2.0", id: msg.id, result};
  const fail = (code, message) => isNote ? null : {jsonrpc: "2.0", id: msg.id, error: {code, message}};
  const p = msg.params || {};
  switch (msg.method) {
    case "initialize": return ok({protocolVersion: PROTOCOLS.includes(p.protocolVersion) ? p.protocolVersion : PROTOCOLS[1], capabilities: {tools: {listChanged: false}},
      serverInfo: {name: "sapa-po-sapa", title: c.lang === "en" ? "Paw to Paw" : "Šapa po šapa", version: "1.0.0"}, instructions: instructions(c.lang)});
    case "ping": return ok({});
    case "tools/list": return ok({tools: tools(c.lang)});
    case "resources/list": return ok({resources: []});
    case "resources/templates/list": return ok({resourceTemplates: []});
    case "prompts/list": return ok({prompts: []});
    case "tools/call": {
      let snap; try { snap = await unseal(c.key, c.r.iv, c.r.data); } catch (e) { return ok(text(T(c.lang, "Podaci se ne mogu otključati. Napravi novi MCP link u aplikaciji.", "The data can’t be unlocked. Create a new MCP link in the app."), true)); }
      const a = p.arguments || {}, age = new Date(snap.at || c.r.upd).toISOString().slice(0, 16).replace("T", " ") + " UTC";
      if (p.name === "list_dogs") return ok(text((snap.dogs || []).map(d => `- ${d.name}${d.summary ? ": " + d.summary : ""}`).join("\n") + `\n\n${T(c.lang, "Podaci osvježeni", "Data refreshed")}: ${age}`));
      if (p.name === "get_dog_data") {
        const {d, err} = pickDog(snap, a.dog); if (!d) return ok(text(T(c.lang, "Nema tog psa. Psi: ", "No such dog. Dogs: ") + err, true));
        const secs = Array.isArray(a.sections) && a.sections.length ? a.sections.filter(s => SECTIONS.includes(s)) : SECTIONS;
        return ok(text(`# ${d.name}\n${T(c.lang, "Danas", "Today")}: ${new Date().toISOString().slice(0, 10)} · ${T(c.lang, "podaci osvježeni", "data refreshed")}: ${age}\n\n` + secs.map(s => (d.sections || {})[s]).filter(Boolean).join("\n\n")));
      }
      if (p.name === "propose_actions") {
        const {d, err} = pickDog(snap, a.dog); if (!d) return ok(text(T(c.lang, "Nema tog psa. Psi: ", "No such dog. Dogs: ") + err, true));
        const {ok: acts, bad} = roughCheck(a.actions); if (!acts.length) return ok(text(T(c.lang, "Nema valjanih radnji. Dopuštene vrste: note, reminder, health, medication, weight, profile, focus.", "No valid actions. Allowed types: note, reminder, health, medication, weight, profile, focus."), true));
        const body = JSON.stringify(acts); if (body.length > 40000) return ok(text("Too large", true));
        if (!(await rate(c.db, "mcp-prop:" + c.sid, PROP_HOUR, 3600e3))) return ok(text(T(c.lang, "Previše prijedloga u kratkom vremenu. Pokušaj ponovno kasnije.", "Too many proposals in a short time. Try again later."), true));
        const n = await c.db.prepare("SELECT COUNT(*) n FROM mcpprop WHERE sid = ?").bind(c.sid).first();
        if (n.n >= MAX_PENDING) return ok(text(T(c.lang, "Previše prijedloga čeka pregled. Zamoli vlasnika da ih pregleda u aplikaciji.", "Too many proposals are waiting. Ask the owner to review them in the app."), true));
        const sealed = await seal(c.key, {dog: d.id, dogName: d.name, summary: String(a.summary || "").slice(0, 300), actions: acts, at: Date.now()});
        const id = b64u(crypto.getRandomValues(new Uint8Array(9)));
        await c.db.prepare("INSERT INTO mcpprop(id, sid, iv, data, at) VALUES(?, ?, ?, ?, ?)").bind(id, c.sid, sealed.iv, sealed.data, Date.now()).run();
        return ok(text(T(c.lang, `Spremljeno ${acts.length} prijedloga za ${d.name}${bad ? ` (${bad} nevaljanih preskočeno)` : ""}. Vlasnik ih pregleda i potvrdi u aplikaciji (Danas ili Više → AI i MCP). Reci mu to.`, `Saved ${acts.length} proposals for ${d.name}${bad ? ` (${bad} invalid skipped)` : ""}. The owner reviews and confirms them in the app (Today or More → AI and MCP). Tell them.`)));
      }
      if (p.name === "list_proposals") {
        const rs = await c.db.prepare("SELECT iv, data, at FROM mcpprop WHERE sid = ? ORDER BY at").bind(c.sid).all(), out = [];
        for (const x of rs.results) { try { const o = await unseal(c.key, x.iv, x.data); out.push(`- ${new Date(x.at).toISOString().slice(0, 10)} · ${o.dogName}: ${o.summary || o.actions.map(y => y.type + (y.title ? " " + y.title : "")).join(", ")}`); } catch (e) {} }
        return ok(text(out.length ? out.join("\n") : T(c.lang, "Nema prijedloga na čekanju.", "No pending proposals.")));
      }
      return fail(-32602, "Unknown tool: " + p.name);
    }
    default:
      if (msg.method.startsWith("notifications/")) return null;
      return fail(-32601, "Method not found: " + msg.method);
  }
}

/* cron: brisanje neosvježenih podataka i starih prijedloga */
export async function scheduled(env) {
  if (!env.DB) return; await init(env.DB); const now = Date.now();
  const old = await env.DB.prepare("SELECT sid FROM mcp WHERE upd < ?").bind(now - KEEP_DAYS * 864e5).all();
  const st = [env.DB.prepare("DELETE FROM rl WHERE exp < ?").bind(now), env.DB.prepare("DELETE FROM mcpprop WHERE at < ?").bind(now - PROP_DAYS * 864e5)];
  for (const r of old.results) st.push(env.DB.prepare("DELETE FROM mcpprop WHERE sid = ?").bind(r.sid), env.DB.prepare("DELETE FROM mcp WHERE sid = ?").bind(r.sid));
  await env.DB.batch(st);
}
