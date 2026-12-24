// 3D pas u pregledniku (WebGL preko SwiftShadera): učitavanje modela, živi prikaz, sličice, video
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  if (p.endsWith(".glb")) TYPES[".glb"] = "model/gltf-binary";
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8799);
const errs = [];
const browser = await chromium.launch(Object.assign(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}, {args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}));
const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 860 }, geolocation: { latitude: 45.815, longitude: 15.98 }, permissions: ["geolocation"] });
const pg = await ctx.newPage();
pg.on("pageerror", e => errs.push("pageerror: " + e.message));
const U = "http://localhost:8799/";
await pg.goto(U); await pg.waitForTimeout(500);
await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200);
await pg.fill("#wName", "Roxy"); await pg.fill("#wBreed", "Njemački ovčar"); await pg.press("#wBreed", "Tab");
for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
await pg.goto(U + "#danas"); await pg.waitForTimeout(3000);
if (!(await pg.locator("#main canvas.dog3d").count())) errs.push("3D pas se ne prikazuje na početnoj");
await pg.goto(U + "#trening");
// sličice se crtaju tek kad se približe zaslonu, pa prođi kroz popis
for (let i = 0; i < 24; i++) { await pg.mouse.wheel(0, 700); await pg.waitForTimeout(120); }
await pg.waitForFunction(() => document.querySelectorAll("#main img.d3img").length >= 15, null, {timeout: 30000}).catch(() => {});
await pg.waitForTimeout(800);
const th = await pg.locator("#main img.d3img").count(); if (th < 10) errs.push("premalo 3D sličica: " + th);
const thInfo = await pg.evaluate(() => { const im = [...document.querySelectorAll("#main img.d3img")], src = im.map(i => i.src); return {n: im.length, loaded: im.filter(i => i.complete && i.naturalWidth > 0).length, uniq: new Set(src).size}; });
if (thInfo.uniq < 15) errs.push("sličice vježbi nisu raznolike: " + JSON.stringify(thInfo));
if (thInfo.loaded < 10) errs.push("3D sličice se nisu učitale: " + JSON.stringify(thInfo));
const st = await pg.evaluate(async () => { const m = await window.dog3dReady(), C = window.CORE, look = window.D.lookFor(C.dog()), out = {}; for (const id of ["sjedi", "lezi", "povodac", "dolazak", "nadi"]) { const u = await m.skillThumb(look, C.SK[id], 240); out[id] = u ? u.length + ":" + u.slice(-60) : "0"; } return out; });
const stVals = Object.values(st), stUniq = new Set(stVals.map(x => x.split(":")[1])).size;
if (stVals.some(x => x === "0" || +x.split(":")[0] < 4000)) errs.push("skillThumb nije vratio sliku: " + JSON.stringify(stVals.map(x => x.split(":")[0])));
if (stUniq < 4) errs.push("skillThumb slike su iste: " + JSON.stringify(st));
for (const pose of ["sit", "down", "paw", "bow", "walk", "run", "sniff"]) {
  const ok = await pg.evaluate(async p => { const m = await window.dog3dReady(); const u = await m.thumb(window.D.lookFor(window.CORE.dog()), p, 240); return !!u && u.length > 5000; }, pose);
  if (!ok) errs.push("poza ne radi: " + pose);
}
const v = await pg.evaluate(async () => { const m = await import("/js/video.js"); HTMLAnchorElement.prototype.click = function(){}; const SK = window.CORE.SK;
  const f = await m.recordSkill(SK.sjedi, SK.sjedi.a.slice(0, 1), window.D.lookFor(window.CORE.dog()), () => {}); return f.size; }).catch(e => (errs.push("video: " + e.message), 0));
if (v < 10000) errs.push("video premalen: " + v);
await browser.close(); srv.close();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("3D test OK");
