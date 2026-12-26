// Kućanstvo s puno podataka (CI): datumi u vremenskoj zoni zapadno od Greenwicha, rok koji prati datum zapisa, podsjetnik bez dana,
// najviše jedna obavijest za više postignuća, ništa ne viri iz zaslona širine 320 px.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { richRecs } from "./fixtures/rich.mjs";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8806);
const U = "http://localhost:8806/", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ locale: "en-US", timezoneId: "America/Los_Angeles", viewport: { width: 320, height: 800 } });
await ctx.addInitScript(() => { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); });
const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP);
await pg.evaluate(rs => window.CORE.merge(rs), richRecs()); await pg.waitForSelector(".toast");
ok(await pg.locator(".toast").count() === 1 && /New achievements: \d+/.test(await pg.locator(".toast").innerText()), "više postignuća odjednom: jedna obavijest");

ok(await pg.evaluate(() => window.CORE.dHR("2026-03-05")) === "5 Mar 2026", "datum bez sata isti je i u Los Angelesu");
await pg.goto(U + "#zdravlje"); await pg.locator("[data-preset]").first().click();
await pg.fill("#vfD", "2026-03-05"); await pg.dispatchEvent("#vfD", "change");
ok(await pg.inputValue("#vfDue") === "2027-03-05", "rok prati datum cijepljenja");
await pg.fill("#vfDue", "2029-03-05"); await pg.fill("#vfD", "2026-03-06"); await pg.dispatchEvent("#vfD", "change");
ok(await pg.inputValue("#vfDue") === "2029-03-05", "rok koji je korisnik upisao ostaje");
await pg.click("#vf button[type=submit]");
ok(await pg.evaluate(() => window.CORE.list("rem", r => r.kind === "vet" && r.title === "Bjesnoća (rok)" && r.date === "2029-03-02").length) === 1, "podsjetnik je točno 3 dana prije roka");

await pg.goto(U + "#podsjetnici"); await pg.click("#remAdd");
for (let i = 0; i < 7; i++) await pg.click(`#rf [data-day="${i}"]`);
const n = () => pg.evaluate(() => window.CORE.list("rem").length), before = await n();
await pg.click("#rf button[type=submit]"); ok(await n() === before, "podsjetnik bez ijednog dana i datuma ne sprema se kao „svaki dan”");
await pg.keyboard.press("Escape");

const wide = [];
for (const r of ["danas", "trening", "setnja", "dnevnik", "vise", "hrana", "zdravlje", "veterinari", "karta", "podsjetnici", "problemi", "znanje", "novosti", "napredak", "trener", "mcp", "ukucani", "postavke", "dijeljenje", "izvori", "kupnja", "kartice", "kliker", "pucnjava", "mjesta", "igra", "vodic", "trazi"]) {
  await pg.goto(U + "#" + r); await pg.waitForTimeout(120); if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(r); }
ok(!wide.length, "320 px: ništa ne viri iz zaslona" + (wide.length ? ": " + wide.join(", ") : ""));

console.log(errs.length ? "\nGREŠKE:\n" + errs.join("\n") : "\nPrikaz s puno podataka OK");
await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
