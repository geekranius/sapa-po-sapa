// Smoke test u pregledniku (pokreće se u GitHub Actions): novi korisnik, pas, obrok, šetnja, trening, sve rute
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
}).listen(8799);
const errs = [];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 860 }, geolocation: { latitude: 45.815, longitude: 15.98 }, permissions: ["geolocation"] });
const pg = await ctx.newPage();
pg.on("pageerror", e => errs.push("pageerror: " + e.message));
const U = "http://localhost:8799/"; const warn = [], bad = [];
pg.on("console", m => { if (["error","warning"].includes(m.type())) warn.push(m.type() + ": " + m.text()); });
pg.on("requestfailed", r => bad.push(r.url())); pg.on("response", r => { if (r.status() >= 400 && !r.url().includes("/api/")) bad.push(r.status() + " " + r.url()); });
await pg.goto(U); await pg.waitForTimeout(500);
await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200);
await pg.fill("#wName", "Roxy"); await pg.fill("#wBreed", "Mješanac"); await pg.press("#wBreed", "Tab");
for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
const routes = ["danas","trening","setnja","dnevnik","vise","hrana","zdravlje","karta","podsjetnici","problemi","znanje","novosti","napredak","trener","ukucani","postavke","dijeljenje","izvori"];
const res = {};
for (const r of routes) { await pg.goto(U + "#" + r); await pg.waitForTimeout(350);
  res[r] = await pg.evaluate(() => { const m = document.querySelector("#main"); const over = [...document.querySelectorAll("#main *")].filter(e => e.getBoundingClientRect().right > innerWidth + 2 && getComputedStyle(e).position !== "fixed").slice(0,3).map(e => e.tagName + "." + e.className + ":" + (e.textContent||"").slice(0,30));
    const imgs = [...document.querySelectorAll("img")].filter(i => i.complete && !i.naturalWidth).map(i => i.src.slice(0,60)); const btns = [...document.querySelectorAll("button")].filter(b => !b.textContent.trim() && !b.getAttribute("aria-label") && !b.title).length;
    return {len: m.innerText.length, over, imgs, nolabel: btns}; });
  await pg.screenshot({path: `/tmp/viz/r_${r}.png`, fullPage: false}); }
for (const [k,v] of Object.entries(res)) if (v.over.length || v.imgs.length || v.nolabel || v.len < 40) console.log(k, JSON.stringify(v));
// tipične radnje
await pg.goto(U + "#trening"); await pg.click("[data-skill=sjedi]"); await pg.click("[data-start=sjedi]"); for (let i=0;i<10;i++) await pg.click("#rYes"); await pg.click("#rEnd"); await pg.waitForTimeout(600);
await pg.goto(U + "#trening"); await pg.click("[data-seg=prog]"); await pg.waitForTimeout(300);
await pg.goto(U + "#dnevnik"); await pg.waitForTimeout(300);
console.log("pageerrors", errs); console.log("console", [...new Set(warn)].slice(0,20)); console.log("bad", [...new Set(bad)].slice(0,20));
await browser.close(); srv.close();
