// Google kalendar (CI): jedan kalendar po Google računu na svim uređajima, bez duplih događaja, ponašanje kad je kalendar
// obrisan u Googleu, prijelaz sa starih kalendara i isključivanje. Google je lažan (Playwright route).
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8805);
const U = "http://localhost:8805/", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

/* lažni Google kalendar: cals = {id: Map(događaj)} */
const G = { cals: {}, n: 0, writes: 0 };
const live = id => [...G.cals[id].values()].filter(e => e.status !== "cancelled");
async function google(r) {
  const u = new URL(r.request().url()), m = r.request().method(), body = m === "POST" || m === "PUT" ? r.request().postDataJSON() : null;
  const no = (status, message) => r.fulfill({status, json: {error: {code: status, message}}});
  const parts = u.pathname.replace("/calendar/v3/calendars", "").split("/").filter(Boolean).map(decodeURIComponent);
  if (!u.pathname.startsWith("/calendar/v3/calendars")) return r.fulfill({json: {}});
  if (m !== "GET") G.writes++;
  if (!parts.length) { const id = "cal" + (++G.n); G.cals[id] = new Map(); return r.fulfill({json: {id, summary: body.summary}}); }
  const c = G.cals[parts[0]]; if (!c) return no(404, "Not Found");
  if (parts.length === 1) { if (m === "DELETE") { delete G.cals[parts[0]]; return r.fulfill({status: 204}); } return r.fulfill({json: {id: parts[0]}}); }
  if (parts.length === 2 && m === "GET") return r.fulfill({json: {items: u.searchParams.get("showDeleted") ? [...c.values()] : live(parts[0])}});
  if (m === "POST") { const id = body.id || "rnd" + (++G.n); if (!/^[a-v0-9]{5,1024}$/.test(id)) return no(400, "Invalid resource id value."); if (c.has(id)) return no(409, "The requested identifier already exists."); c.set(id, {...body, id}); return r.fulfill({json: {id}}); }
  const ev = c.get(parts[2]); if (!ev) return no(404, "Not Found");
  if (m === "DELETE") { if (ev.status === "cancelled") return no(410, "Resource has been deleted"); ev.status = "cancelled"; return r.fulfill({status: 204}); }
  c.set(parts[2], {...body, id: parts[2]}); return r.fulfill({json: {id: parts[2]}});
}
const SCOPES = ["https://www.googleapis.com/auth/calendar.app.created", "https://www.googleapis.com/auth/drive.file"];
async function device(locale = "hr-HR", extra = {}) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 860 } });
  await ctx.addInitScript(o => { for (const [k, v] of Object.entries(o)) if (localStorage.getItem("sapa." + k) === null) localStorage.setItem("sapa." + k, JSON.stringify(v)); },
    { dog2d: true, me: "p1", gmail: "ana@example.com", gscopes: SCOPES, gtok: { t: "AT", exp: 4e12 }, ...extra });
  await ctx.route("https://www.googleapis.com/**", google);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP);
  const d = { ctx, pg,
    recs: () => pg.evaluate(() => [...window.CORE.S.recs.values()]),
    take: async o => { const rs = await o.recs(); await pg.evaluate(rs => window.CORE.merge(rs), rs); },
    save: r => pg.evaluate(r => window.CORE.save(Object.assign({}, window.CORE.S.recs.get(r.id), r), true), r),
    sync: i => pg.evaluate(async i => (await import("/js/gcal.js")).calendarSync(i), !!i),
    state: () => pg.evaluate(async () => (await import("/js/gcal.js")).calendarState()) };
  return d;
}
const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const A = await device();
await A.save({ id: "p1", c: "person", name: "Ana", created: 1 });
await A.save({ id: "d1", c: "dog", name: "Rex", breed: "Mješanac", birth: Date.now() - 1e11, group: "mjesanac", size: "m", created: 1 });
await A.save({ id: "r1", c: "rem", dog: "d1", kind: "feed", time: "08:00", title: "Jutarnji obrok", days: [], active: true });
await A.save({ id: "r2", c: "rem", dog: "d1", kind: "vet", time: "10:00", title: "Kontrola", date: today, active: true });

ok(await A.sync(false) === 0 && !Object.keys(G.cals).length, "bez zahtjeva korisnika ne nastaje kalendar");
ok(await A.sync(true) === 2 && Object.keys(G.cals).length === 1 && live("cal1").length === 2, "na zahtjev: jedan kalendar s dva podsjetnika");
const w = G.writes; ok(await A.sync(true) === 0 && G.writes === w, "ponovno slanje ne mijenja ništa");

const B = await device(); await B.take(A);
ok(await B.sync(true) === 0 && Object.keys(G.cals).length === 1 && live("cal1").length === 2, "drugi uređaj koristi isti kalendar, bez duplih događaja");
await B.save({ id: "r2", x: true }); await B.save({ id: "r1", time: "08:30" });
await B.sync(false);
ok(live("cal1").length === 1 && /T08:30/.test(live("cal1")[0].start.dateTime), "promjena i brisanje na drugom uređaju stižu u kalendar");
await A.take(B); await A.sync(false); ok(live("cal1").length === 1, "prvi uređaj ne vraća obrisani podsjetnik");

live("cal1")[0].status = "cancelled";
await A.sync(false); ok(live("cal1").length === 0, "događaj obrisan u Googleu ne vraća se sam");
await A.sync(true); ok(live("cal1").length === 1, "na zahtjev se vraća");

/* stara inačica: uređaj ima svoj kalendar; kad stigne zajednički, stari nestaje, a s tuđim događajem ostaje */
const old = async (id, own) => { G.cals[id] = new Map([["rnd" + id, { id: "rnd" + id, summary: "staro" }]]); if (own) G.cals[id].set("own", { id: "own", summary: "moj događaj" });
  return device("hr-HR", { calId: id, calMap: { r1: { ev: "rnd" + id, sig: "x" } } }); };
const C = await old("oldC"); await C.take(A); await C.sync(false);
ok(!G.cals.oldC && live("cal1").length === 1, "stari dupli kalendar uređaja je uklonjen");
const D = await old("oldD", true); await D.take(A); await D.sync(false);
ok(G.cals.oldD && live("oldD").map(e => e.id).join() === "own", "stari kalendar s korisnikovim događajem ostaje");
{ const E = await old("oldE"); const rs = (await A.recs()).filter(r => r.c !== "gcal"); await E.pg.evaluate(rs => window.CORE.merge(rs), rs); await E.sync(false);
  ok(G.cals.oldE && live("oldE").length === 1 && live("oldE")[0].id !== "rndoldE" && await E.state() === "on", "jedini stari kalendar postaje zajednički, događaji se zamijene bez duplih"); await E.ctx.close(); delete G.cals.oldE; }

delete G.cals.cal1;
await A.sync(false); ok(await A.state() === "off" && !G.cals.cal1 && Object.keys(G.cals).join() === "oldD", "kalendar obrisan u Googleu: ne stvara se sam");
await A.pg.goto(U + "#podsjetnici"); await A.pg.waitForSelector("#calSync");
ok(/obrisan u Googleu/.test(await A.pg.locator("#main").innerText()), "Podsjetnici pokazuju da je kalendar obrisan");
await A.pg.click("#calSync"); await A.pg.waitForSelector("#calOff");
ok(await A.state() === "on" && Object.keys(G.cals).length === 2, "gumb napravi novi kalendar");
await A.pg.click("#calOff"); await A.pg.click("[data-ok]"); await A.pg.waitForFunction(() => !document.querySelector("#calOff"));
ok(Object.keys(G.cals).join() === "oldD" && await A.state() === "off", "„Obriši kalendar” briše ga iz Googlea");
await B.take(A); await B.sync(false); ok(Object.keys(G.cals).join() === "oldD", "ni drugi uređaj ga ne vraća");

console.log(errs.length ? "\nGREŠKE:\n" + errs.join("\n") : "\nGoogle kalendar OK");
await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
