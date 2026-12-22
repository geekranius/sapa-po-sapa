// Šetnja iz Android aplikacije: paw-to-paw.com/#setnja&nw=<deflate-raw base64url> → šetnja u aplikaciji, bez duplikata.
// Podaci se kodiraju isto kao u android/…/Walk.kt (JSON → deflate-raw → base64url, više šetnji odvojeno točkom).
import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { deflateRawSync } from "node:zlib";
const root = new URL("../public/", import.meta.url).pathname, T = {".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".glb": "model/gltf-binary", ".webmanifest": "application/json"};
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, {"content-type": T[path.extname(p)] || "application/octet-stream"}); r.end(d); }); }).listen(8795);
const U = "http://localhost:8795/", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const enc = o => deflateRawSync(Buffer.from(JSON.stringify(o))).toString("base64url");
const S0 = Date.now() - 3 * 3600e3;
const W1 = {v: 1, id: "and-test-1", start: S0, end: S0 + 42 * 60e3, steps: 4100, dist: 2870, track: [[4581500, 1597800, 0], [4581600, 1597900, 60], [4581700, 1598000, 120]]};
const W2 = {v: 1, id: "and-test-2", start: S0 + 4 * 60e3 * 60, end: S0 + 4 * 60e3 * 60 + 20 * 60e3, steps: 1500, dist: 1100, track: []};
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: "hr-HR"});
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  await ctx.route("**/api/**", r => r.fulfill({json: {}}));
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  /* bez psa: šetnja čeka; nakon izrade psa se uveze */
  await pg.goto(U + "?lang=hr#setnja&nw=" + enc(W1)); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => location.hash) !== "" && !/nw=/.test(await pg.evaluate(() => location.hash)), "podaci maknuti iz adrese");
  await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Argo");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
  await pg.goto(U + "?lang=hr#setnja&nw=" + enc(W1) + "." + enc(W2)); await pg.waitForTimeout(900);
  const walks = () => pg.evaluate(() => window.CORE.list("walk").filter(w => w.source === "android").map(w => ({aid: w.aid, dur: w.dur, dist: w.dist, steps: w.steps, n: w.track.length, lat: w.track[0] && w.track[0][0]})).sort((a, b) => a.aid < b.aid ? -1 : 1));
  const w = await walks();
  ok(w.length === 2 && w[0].dur === 2520 && w[0].dist === 2870 && w[0].steps === 4100 && w[0].n === 3 && Math.abs(w[0].lat - 45.815) < 1e-6 && w[1].n === 0, "dvije šetnje uvezene s trasom: " + JSON.stringify(w));
  await pg.goto(U + "?lang=hr#setnja&nw=" + enc(W1)); await pg.waitForTimeout(800);
  ok((await walks()).length === 2, "ponovno slanje: bez duplikata");
  ok(/Povijest/.test(await pg.locator("main").innerText()), "otvara se Šetnja");
  await ctx.close();
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Android uvoz OK");
