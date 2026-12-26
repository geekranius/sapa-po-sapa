// POST /api/companion/ask: besplatni AI za AI pratitelja (Cloudflare Workers AI, bez ključa i prijave, samo uz pristanak korisnika u aplikaciji).
// MORA OSTATI BESPLATNO i za korisnika i za Vedrana (2026-12-26). Cloudflare dnevno daje 10.000 neurona po računu; na plaćenom planu višak bi se
// naplatio, zato se prije svakog poziva u D1 rezervira najveći mogući trošak, a kad dnevni dio (DAY_CAP) ne dostaje, AI se gasi do ponoći (UTC).
// Bez baze, AI veze ili uspješne rezervacije poziva nema. Pitanja i odgovori se ne spremaju i ne zapisuju u dnevnik poslužitelja.
import { RL_TABLE, rate, rlKey, clientIp, appOrigin } from "./guard.js";

export const MODEL = "@cf/google/gemma-4-26b-a4b-it", IN = 9091 / 1e6, OUT = 27273 / 1e6;   // neurona po tokenu; pri promjeni modela obavezno upiši nove cijene
/* polovica dnevnog dijela: ostatak ostaje drugim projektima na istom Cloudflare računu */
export const DAY_CAP = 5000, MAX_OUT = 450, PER_MIN = 6, PER_DAY = 25;
const MAX_BODY = 12000, MAX_Q = 600, MAX_SRC = 1200, HIST = 4, OVERHEAD = 200, WAIT = 25000;
const SCHEMA = [`CREATE TABLE IF NOT EXISTS aiuse(day TEXT PRIMARY KEY, used REAL NOT NULL, n INTEGER NOT NULL)`, RL_TABLE];
const inited = new WeakSet();
async function init(db) { if (inited.has(db)) return; await db.batch(SCHEMA.map(s => db.prepare(s))); inited.add(db); }
const J = (o, s = 200) => Response.json(o, {status: s, headers: {"cache-control": "no-store"}});
const line = (v, n) => String(v ?? "").replace(/[\s<>]+/g, " ").trim().slice(0, n), today = () => new Date().toISOString().slice(0, 10);

const RULES = {
  hr: n => `Ti si ${n}, pratitelj u aplikaciji za brigu o psu. Odgovaraj ispravnim hrvatskim standardnim jezikom, toplo i konkretno, najviše 120 riječi, a korake piši kao kratku listu. Radiš isključivo humanim metodama nagrađivanja: nikad ne preporučuj prong, šok, sprej ili davilicu, kažnjavanje, vikanje, dominaciju ni preplavljivanje. Ne postavljaj dijagnoze i nikad ne navodi doze lijekova. Kod bolesti, ozljede, trovanja, ugriza ili nagle promjene ponašanja prvo uputi veterinaru. Ako nešto ne znaš, reci to. Govori samo o psima i ovoj aplikaciji, a drugo ljubazno odbij. Ne glumi da si korisnikov pas.`,
  en: n => `You are ${n}, a companion in a dog care app. Answer in British English, warmly and concretely, in at most 120 words, with steps as a short list. Use only humane, reward-based methods: never recommend prong, shock, spray or choke collars, punishment, shouting, dominance or flooding. Don’t diagnose and never give medication doses. For illness, injury, poisoning, bites or a sudden change in behaviour, refer to a vet first. If you don’t know something, say so. Talk only about dogs and this app and politely decline anything else. Don’t pretend to be the user’s dog.`
};
/* tijelo zahtjeva → poruke za model, ili null; pravila sastavlja poslužitelj, a ne preglednik */
export function build(b) {
  if (!b || !Array.isArray(b.msgs) || !b.msgs.length || b.msgs.some(m => !m || typeof m.content !== "string" || !["user", "assistant"].includes(m.role))) return null;
  const last = b.msgs[b.msgs.length - 1]; if (last.role !== "user" || !last.content.trim() || last.content.length > MAX_Q) return null;
  const hr = b.lang !== "en", hist = [];
  /* model traži naizmjenične uloge: od uzastopnih poruka iste osobe ostaje zadnja, a prije pitanja mora biti odgovor */
  for (const m of b.msgs.slice(0, -1)) { const x = {role: m.role, content: m.content.slice(0, MAX_Q)}; if (hist.length && hist[hist.length - 1].role === m.role) hist.pop(); hist.push(x); }
  if (hist.length && hist[hist.length - 1].role === "user") hist.pop(); hist.splice(0, Math.max(0, hist.length - HIST)); if (hist.length && hist[0].role !== "user") hist.shift();
  const d = b.dog || {}, facts = [line(d.name, 40), line(d.breed, 60), line(d.age, 40), line(d.sex, 12), line(d.kg, 12)].filter(Boolean).join(", "), src = line(b.src, MAX_SRC), page = line(b.page, 80);
  const info = [facts && `${hr ? "Pas" : "Dog"}: ${facts}.`, page && `${hr ? "Korisnik gleda" : "The user is viewing"}: ${page}.`, src && `${hr ? "Iz vodiča u aplikaciji (osloni se na ovo ako odgovara pitanju)" : "From the app’s guides (rely on this if it fits the question)"}: ${src}`].filter(Boolean).join("\n");
  return [{role: "system", content: RULES[hr ? "hr" : "en"](line(b.name, 24) || (hr ? "Njuško" : "Sniffy")) + (info ? "\n\n" + info : "")}, ...hist, {role: "user", content: last.content.trim()}];
}
/* gornja granica: token je najmanje jedan bajt, pa ulaz ne može imati više tokena nego bajtova */
export const worst = msgs => (new TextEncoder().encode(JSON.stringify(msgs)).length + OVERHEAD) * IN + MAX_OUT * OUT;

/* jedna SQL naredba provjeri i rezervira, pa istodobni zahtjevi ne mogu zajedno prijeći granicu */
async function reserve(db, day, need) {
  await db.prepare("INSERT INTO aiuse(day, used, n) VALUES(?, 0, 0) ON CONFLICT(day) DO NOTHING").bind(day).run();
  const r = await db.prepare("UPDATE aiuse SET used = used + ?, n = n + 1 WHERE day = ? AND used + ? <= ?").bind(need, day, need, DAY_CAP).run();
  return !!(r.meta && r.meta.changes === 1);
}
export async function handle(request, env) {
  if (new URL(request.url).pathname !== "/api/companion/ask") return J({error: "path"}, 404);
  if (request.method !== "POST") return J({error: "method"}, 405);
  if (!appOrigin(request)) return J({error: "origin"}, 403);
  if (!env.DB || !env.AI || env.AI_OFF === "1") return J({error: "off"}, 503);
  if ((+request.headers.get("content-length") || 0) > MAX_BODY) return J({error: "size"}, 413);
  const raw = await request.text(); if (raw.length > MAX_BODY) return J({error: "size"}, 413);
  let b; try { b = JSON.parse(raw); } catch (e) { return J({error: "data"}, 400); }
  if (!b || b.consent !== true) return J({error: "consent"}, 403);
  const msgs = build(b); if (!msgs) return J({error: "data"}, 400);
  await init(env.DB); const db = env.DB, ip = clientIp(request);
  if (!(await rate(db, await rlKey("ai-min", ip), PER_MIN, 60000))) return J({error: "rate"}, 429);
  if (!(await rate(db, await rlKey("ai-day", ip), PER_DAY, 864e5))) return J({error: "you"}, 429);
  const day = today(), need = worst(msgs); if (!(await reserve(db, day, need))) return J({error: "day"}, 429);
  let r, timer;
  try {
    r = await Promise.race([env.AI.run(MODEL, {messages: msgs, max_tokens: MAX_OUT, max_completion_tokens: MAX_OUT, temperature: .4, chat_template_kwargs: {enable_thinking: false}}), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })]);
  } catch (e) {   // rezervacija ostaje (ne znamo je li potrošeno); potrošen dnevni dio cijelog računa gasi AI do sutra
    const all = /\b(3036|4006)\b|daily free allocation/i.test(`${e && e.code} ${e && e.message}`);
    if (all) await db.prepare("UPDATE aiuse SET used = MAX(used, ?) WHERE day = ?").bind(DAY_CAP, day).run();
    console.warn("companion ai", all ? "allocation" : e && e.message === "timeout" ? "timeout" : "error"); return J({error: all ? "day" : "busy"}, all ? 429 : 503);
  } finally { clearTimeout(timer); }
  const u = r && r.usage || {}, real = Number.isFinite(u.neurons) ? u.neurons : Number.isFinite(u.prompt_tokens) && Number.isFinite(u.completion_tokens) ? u.prompt_tokens * IN + u.completion_tokens * OUT : need;
  await db.prepare("UPDATE aiuse SET used = used + ? WHERE day = ?").bind(real - need, day).run();
  const m = r && r.choices && r.choices[0] && r.choices[0].message, text = String((m && m.content) || (r && r.response) || "").trim();
  return text ? J({text: text.slice(0, 4000)}) : J({error: "empty"}, 502);
}
/* cron: dnevni zbrojevi (bez podataka o korisnicima) čuvaju se 30 dana */
export async function scheduled(env) { if (!env.DB) return; await init(env.DB); await env.DB.prepare("DELETE FROM aiuse WHERE day < ?").bind(new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).run(); }
