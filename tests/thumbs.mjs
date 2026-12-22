// Sličice vježbi u 2D prikazu (bez WebGL-a): svaka vježba ima svoju scenu iz stvarnog koraka animacije.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const root = join(import.meta.dirname, "..", "public");
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join(root, p)); res.writeHead(200, {"content-type": TYPES[extname(p)] || "application/octet-stream"}); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8797);
const errs = [];
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}});
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.lang", "hr"); } catch (e) {} });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  await pg.goto("http://localhost:8797/?lang=hr"); await pg.waitForTimeout(600);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  await pg.goto("http://localhost:8797/#trening"); await pg.waitForTimeout(600);
  const info = await pg.evaluate(() => {
    const cards = [...document.querySelectorAll("#main .skill")];
    const html = id => { const c = cards.find(x => x.dataset.skill === id); const s = c && c.querySelector("svg.dog"); return s ? s.innerHTML : ""; };
    return {n: cards.length, uniq: new Set(cards.map(c => { const s = c.querySelector("svg.dog"); return s ? s.innerHTML : ""; })).size,
      sjedi: html("sjedi"), lezi: html("lezi"), povodac: html("povodac"), nadi: html("nadi"), marker: html("marker")};
  });
  if (info.n < 30) errs.push("malo kartica vježbi: " + info.n);
  if (info.uniq < 25) errs.push("sličice vježbi nisu raznolike: " + info.uniq + "/" + info.n);
  if (!/Da!/.test(info.sjedi)) errs.push("sjedi: sličica nema oznaku Da!");
  if (info.sjedi === info.lezi || info.sjedi === info.povodac || info.nadi === info.marker) errs.push("dvije vježbe imaju istu sličicu");
  /* scena: oblačić "Da!" (tekst) i vlasnik (boja majice #3f7f8c) uz psa */
  if (!/<text/.test(info.sjedi)) errs.push("sjedi: nema oblačića u sceni");
  if (!/#3f7f8c/i.test(info.povodac)) errs.push("povodac: nema vlasnika u sceni");
  await ctx.close();
} catch (e) { errs.push(String(e.stack || e)); }
await browser.close(); srv.close();
if (errs.length) { console.error(errs.map(x => "✗ " + x).join("\n")); process.exit(1); }
console.log("Sličice vježbi (2D) OK"); process.exit(0);
