// Pucnjava: pravila (udaljenost, smjer, upozorenja), /api/bangs (isključeno bez pristanka, zaokruživanje, ograničenja) i stranica #pucnjava.
// Šapokalipsa je lažna: test nikad ne šalje zahtjev na sapokalipsa.com.
import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { deflateRawSync } from "node:zlib";
import * as C from "../public/js/bang-core.js";
import { handle } from "../functions/api/bangs.js";
const errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const now = Date.now(), ZG = [45.813, 15.977];

/* ---------- pravila ---------- */
ok(Math.abs(C.distance([45.8, 15.97], [45.81, 15.97]) - 1112) < 2, "udaljenost");
ok(C.compass(C.bearing(ZG, [45.823, 15.977])) === 0 && C.compass(C.bearing(ZG, [45.813, 15.99])) === 2 && C.compass(C.bearing(ZG, [45.803, 15.977])) === 4 && C.compass(C.bearing(ZG, [45.823, 15.963])) === 7, "smjer");
const reps = [{id: "a", at: now - 60e3, lat: 45.82, lon: 15.977, r: 65}, {id: "b", at: now - 50 * 60e3, lat: 45.814, lon: 15.977, r: 65}, {id: "c", at: now - 4 * 3600e3, lat: 45.813, lon: 15.977, r: 450}, {id: "d", at: now, lat: 45.9, lon: 15.977, r: 450}];
const nb = C.nearby(reps, ZG, 2000, now);
ok(nb.map(r => r.id).join() === "b,a", "u krugu, najbliža prva, bez starijih od 3 h: " + nb.map(r => r.id));
const al = C.toAlert(nb, [], now);
ok(al.hit.id === "a" && !C.toAlert(nb, al.seen, now).hit, "upozorenje: samo svježe (30 min) i samo jednom");
const cr = C.cleanReport({at: now, lat: 45.81349, lon: 15.97712, loud: "near", freq: "x", src: "mic", name: "Ana"}, now);
ok(cr.lat === 45.81 && cr.lon === 15.98 && cr.r === 450 && cr.freq === undefined && !("name" in cr), "prijava se zaokruži i očisti " + JSON.stringify(cr));
ok(C.cleanReport({at: now, lat: 45.81349, lon: 15.97712, exact: true}, now).lat === 45.813 && !C.cleanReport({at: now - 2 * 3600e3, lat: 45, lon: 15}, now) && !C.cleanReport({at: now, lat: null, lon: null}, now), "točno mjesto na ~100 m; stara ili bez mjesta se odbija");

/* ---------- poslužitelj ---------- */
const calls = [], realFetch = globalThis.fetch; let fail = false;
globalThis.fetch = async (u, o = {}) => { calls.push({u: String(u), o}); if (fail) return new Response("", {status: 500}); return Response.json({reports: [{id: 7, at: Date.now() - 60e3, lat: 45.82, lon: 15.98, r: 65, count: 3, loud: "near", ip: "1.2.3.4"}, {id: 8, at: "x"}]}); };
const rl = new Map(), DB = {prepare: q => { let a = []; const s = {bind: (...x) => (a = x, s), run: async () => { if (/^INSERT/.test(q)) rl.set(a[0], (rl.get(a[0]) || 0) + 1); }, first: async () => ({n: rl.get(a[0])})}; return s; }};
const ON = {SAPOKALIPSA_URL: "https://sapo.test", SAPOKALIPSA_KEY: "k", DB}, req = (p, o) => new Request("https://paw-to-paw.com/api/bangs" + p, o);
const post = (env, b, h = {origin: "https://paw-to-paw.com"}) => handle(req("/report", {method: "POST", headers: h, body: JSON.stringify(b)}), env);
const good = {at: Date.now(), lat: 45.81349, lon: 15.97712, loud: "far"};
ok((await (await handle(req("/status"), {DB})).json()).on === false && (await (await handle(req("/near?lat=45.8&lon=15.9"), {DB})).json()).on === false && (await post({DB}, good)).status === 503 && (await post({DB, SAPOKALIPSA_URL: "https://sapo.test"}, good)).status === 503, "bez pristanka: isključeno");
ok(calls.length === 0, "bez pristanka: nijedan zahtjev prema Šapokalipsi");
let j = await (await handle(req("/near?lat=45.8134&lon=15.9771"), ON)).json();
ok(j.on && j.reports.length === 1 && j.reports[0].id === "7" && j.reports[0].n === 3 && !("ip" in j.reports[0]), "prijave pročišćene " + JSON.stringify(j.reports));
ok(calls[0].u === "https://sapo.test/reports?bbox=45.6,15.7,46.1,16.2", "Šapokalipsa dobiva samo šire područje: " + calls[0].u);
await handle(req("/near?lat=45.85&lon=15.93"), ON); ok(calls.length === 1, "isto područje najviše jednom u minuti");
ok((await handle(req("/near?lat=abc&lon=1"), ON)).status === 400 && (await handle(req("/near"), ON)).status === 400, "neispravno područje");
ok((await post(ON, good, {})).status === 403, "prijava samo iz aplikacije");
ok((await post(ON, {at: 1, lat: 1, lon: 1})).status === 400, "stara prijava odbijena");
ok((await post(ON, good)).status === 200 && JSON.parse(calls.at(-1).o.body).lat === 45.81 && calls.at(-1).o.headers.authorization === "Bearer k", "prijava proslijeđena, zaokružena");
for (let i = 0; i < 5; i++) await post(ON, good); ok((await post(ON, good)).status === 429, "najviše 6 prijava na sat");
fail = true; ok((await handle(req("/near?lat=44.1&lon=15.2"), ON)).status === 502, "greška Šapokalipse"); fail = false;
globalThis.fetch = realFetch;

/* ---------- aplikacija ---------- */
const root = new URL("../public/", import.meta.url).pathname, T = {".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/json"};
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, {"content-type": T[path.extname(p)] || "application/octet-stream"}); r.end(d); }); }).listen(8786);
const U = "http://localhost:8786/", enc = o => deflateRawSync(Buffer.from(JSON.stringify(o))).toString("base64url");
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
const shots = process.env.SHOTS;
async function app(lang, on, sent = [], nearQ = []) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, deviceScaleFactor: shots ? 2 : 1, locale: lang === "en" ? "en-GB" : "hr-HR", geolocation: {latitude: ZG[0], longitude: ZG[1]}, permissions: ["geolocation"], serviceWorkers: "block"});
  await ctx.addInitScript(() => { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); });
  await ctx.route("**/api/**", r => { const u = new URL(r.request().url()); if (u.pathname === "/api/bangs/status") return r.fulfill({json: {on}}); if (u.pathname === "/api/bangs/near") { nearQ.push(u.search); return r.fulfill({json: {on, reports: C.demoReports(ZG, Date.now()).map(x => ({...x, id: "r" + x.id}))}}); }
    if (u.pathname === "/api/bangs/report") { sent.push(r.request().postDataJSON()); return r.fulfill({json: {ok: true}}); } return r.fulfill({json: {}}); });
  await ctx.route("https://tile.openstreetmap.org/**", r => r.abort());
  ctx.on("request", r => { if (/sapokalipsa\.com/.test(r.url())) errs.push("zahtjev na sapokalipsa.com: " + r.url()); });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await pg.goto(U + "?lang=" + lang); await pg.waitForFunction(() => window.CORE && window.APP);
  await pg.evaluate(() => window.CORE.merge([{id: "p1", c: "person", name: "Darko", u: 1, created: 1}, {id: "d1", c: "dog", name: "Argo", breed: "Mješanac", size: "m", group: "mjesanac", birth: Date.now() - 9e10, u: 1, created: 1}]));
  await pg.waitForTimeout(200); await pg.goto(U + "?lang=" + lang + "#pucnjava"); await pg.waitForSelector("#bgHear"); await pg.waitForTimeout(500);
  return {ctx, pg, sent, nearQ, bangs: () => pg.evaluate(() => window.CORE.list("bang"))};
}
const shot = (pg, n) => shots && pg.screenshot({path: `${shots}/${n}.png`});
try {
  for (const lang of ["hr", "en"]) {
    const X = (hr, en) => lang === "en" ? en : hr;
    /* isključena veza */
    let a = await app(lang, false), pg = a.pg;
    ok(await pg.locator("#bgOff a[href='https://sapokalipsa.com/karta']").count() === 1 && !a.nearQ.length, `[${lang}] isključeno: poveznica na Šapokalipsu, bez upita`);
    await shot(pg, `off-${lang}`);
    await pg.click("#bgDemo"); await pg.waitForSelector("#bgList"); const dt = await pg.locator("#bgNear").innerText();
    ok(dt.includes(X("izmišljenim", "made-up")) && dt.includes(X("sjeveroistok", "north-east")) && !a.nearQ.length, `[${lang}] primjer je jasno označen, sa smjerom`);
    await pg.waitForTimeout(400); await shot(pg, `demo-${lang}`);
    await pg.click("#bgHear"); await pg.waitForSelector("#bfSave"); ok(!(await pg.locator("#bfSend").count()), `[${lang}] isključeno: nema slanja, samo spremanje`);
    await pg.click("[data-bf=loud][data-v=near]"); await shot(pg, `sheet-${lang}`); await pg.click("#bfSave"); await pg.waitForTimeout(400);
    let b = await a.bangs(); ok(b.length === 1 && b[0].loud === "near" && b[0].lat === 45.81 && !b[0].sent && !a.sent.length, `[${lang}] spremljeno lokalno, zaokruženo`);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 390, `[${lang}] bez vodoravnog pomicanja`);
    await a.ctx.close();
    /* uključena veza */
    a = await app(lang, true); pg = a.pg; await pg.waitForSelector("#bgList");
    ok(a.nearQ.length && a.nearQ.every(q => q === "?lat=45.8&lon=15.9"), `[${lang}] upit samo sa širim područjem ${a.nearQ[0]}`);
    ok(await pg.locator("[data-bgrep]").count() === 2, `[${lang}] polumjer 2 km`);
    await pg.click("[data-bgkm='5']"); await pg.waitForTimeout(500); ok(await pg.locator("[data-bgrep]").count() === 4, `[${lang}] polumjer 5 km`);
    const id = "bang-test-1", S0 = Date.now() - 20 * 60e3, B1 = {v: 1, id, start: S0, end: S0 + 15 * 60e3, n: 6, near: 2, lat: 45.81, lon: 15.98};
    await pg.goto(U + "?lang=" + lang + "#pucnjava&bang=" + enc(B1)); await pg.waitForSelector("#bfSend");
    ok(await pg.evaluate(() => location.hash) === "#pucnjava" && !a.sent.length, `[${lang}] ono što je mobitel čuo otvara pripremljenu prijavu, ništa se ne šalje samo`);
    await shot(pg, `mic-${lang}`);
    await pg.click("#bfSend"); await pg.waitForTimeout(500);
    ok(a.sent.length === 1 && a.sent[0].src === "mic" && a.sent[0].freq === "few" && a.sent[0].loud === "near" && a.sent[0].r === 450, `[${lang}] prijava nakon dodira ${JSON.stringify(a.sent[0])}`);
    await pg.goto(U + "?lang=" + lang + "#setnja&bang=" + enc({...B1, n: 8})); await pg.waitForTimeout(500); b = await a.bangs();
    ok(b.length === 1 && b[0].n === 8 && b[0].sent, `[${lang}] ista epizoda se dopuni, bez duplikata`);
    await a.ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.stack); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Pucnjava OK");
