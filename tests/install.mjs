// Instalacija aplikacije (CI): kartica na dobrodošlici i na Danas, jedan dodir kad preglednik nudi instalaciju,
// uputa po uređaju kad ne nudi, bez kartice kad je instalirana ili zatvorena. HR i EN.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8799);
const U = "http://localhost:8799/", errs = [], SHOTS = process.env.SHOTS;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
  instagram: "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 Instagram 350.0",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
};
async function open(ua, locale = "hr-HR", { standalone = false, wide = false } = {}) {
  const ctx = await browser.newContext({ locale, userAgent: UA[ua], viewport: wide ? { width: 1200, height: 800 } : { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(sa => { localStorage.setItem("sapa.dog2d", "true");
    if (sa) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode: standalone/.test(q) ? { matches: true, addEventListener() {} } : mm(q); } }, standalone);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${ua}] ${e.message}`));
  await pg.goto(U); await pg.waitForSelector("#welStage form"); return { ctx, pg };
}
const card = pg => pg.locator(".instcard");
const shot = async (pg, n) => { if (SHOTS) await pg.screenshot({ path: join(SHOTS, n + ".png") }); };
/* lažna ponuda preglednika */
const offer = pg => pg.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); window.__asked = 0; e.prompt = async () => { window.__asked++; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); window.dispatchEvent(e); });
const addDog = async pg => { await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.fill("#wName", "Rex"); for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); } };

{ /* jedan dodir (Android, Windows) */
  const { ctx, pg } = await open("android");
  ok(await card(pg).isVisible(), "dobrodošlica: kartica za instalaciju");
  const y = await card(pg).locator("[data-install]").boundingBox(); ok(y && y.y + y.height < 844, "dobrodošlica: gumb vidljiv bez pomicanja");
  await shot(pg, "android-dobrodoslica");
  await pg.fill("#welN", "Ana"); await offer(pg);
  ok(await pg.inputValue("#welN") === "Ana", "ponuda preglednika ne briše upisano ime");
  await card(pg).locator("[data-install]").click();
  ok(await pg.evaluate(() => window.__asked) === 1 && !(await pg.locator("#sheet.open").count()), "jedan dodir otvara upit preglednika, bez uputa");
  await pg.evaluate(() => window.dispatchEvent(new Event("appinstalled"))); ok(!(await card(pg).count()), "nakon instalacije kartica nestaje");
  await pg.reload(); await pg.waitForSelector("#welStage form"); ok(!(await card(pg).count()), "instalirana: ni poslije se ne prikazuje u pregledniku");
  await offer(pg); ok(await card(pg).isVisible(), "uklonjena aplikacija: kartica se vraća");
  await ctx.close();
}
{ /* Danas, Više i zatvaranje */
  const { ctx, pg } = await open("iphone"); await addDog(pg);
  await pg.goto(U + "#danas"); await card(pg).waitFor();
  ok(true, "Danas: kartica za instalaciju"); await card(pg).scrollIntoViewIfNeeded(); await shot(pg, "iphone-danas");
  await card(pg).locator("[data-install]").click(); await pg.waitForTimeout(400);
  const tx = await pg.locator("#sheetBody").innerText();
  ok(/Dijeli/.test(tx) && /Dodaj na početni zaslon/.test(tx) && /Google Drive/.test(tx), "iPhone: uputa i upozorenje da podaci traže Google Drive"); await shot(pg, "iphone-upute");
  await pg.click("[data-instdrive]"); await pg.waitForTimeout(500);
  ok(await pg.evaluate(() => location.hash) === "#ukucani" && !(await pg.locator("#sheet.open").count()), "iPhone: gumb vodi na spajanje Google Drivea");
  await pg.goto(U + "#danas"); await card(pg).locator("[data-insthide]").click();
  ok(!(await card(pg).count()), "X zatvara karticu"); await pg.reload(); await pg.waitForSelector(".quick"); ok(!(await card(pg).count()), "zatvorena ostaje zatvorena");
  await pg.goto(U + "#vise"); ok(await pg.locator("#main [data-install]").isVisible(), "Više: gumb za instalaciju ostaje");
  await ctx.close();
}
for (const [ua, locale, re] of [["android", "en-GB", /Add to Home screen/], ["instagram", "hr-HR", /Otvori u pregledniku/], ["windows", "hr-HR", /adresne trake/], ["firefox", "en-GB", /Chrome or Edge/], ["mac", "hr-HR", /Dodaj u Dock/], ["iphone", "en-GB", /Add to Home Screen/]]) {
  const { ctx, pg } = await open(ua, locale, { wide: /windows|firefox|mac/.test(ua) });
  if (ua === "windows") await shot(pg, "windows-dobrodoslica");
  await card(pg).locator("[data-install]").click(); await pg.waitForTimeout(300);
  ok(re.test(await pg.locator("#sheetBody").innerText()), `upute: ${ua} (${locale})`); await ctx.close();
}
{ const { ctx, pg } = await open("android", "hr-HR", { standalone: true }); ok(!(await card(pg).count()), "u instaliranoj aplikaciji nema kartice"); await ctx.close(); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Instalacija: sve provjere prošle"); process.exit(0);
