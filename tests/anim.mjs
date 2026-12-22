// Animacije vještina (CI): svaka vještina, svaki korak — scena (vlasnik, ruka, predmeti, oblačić) se iscrta bez grešaka,
// ruka u ispravnoj gesti za ključne korake, oblačić „Yes!” na engleskom. 2D pas (bez WebGL-a).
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
}).listen(8795);
const errs = [], okc = [];
const check = (c, m) => (c ? okc : errs).push(m);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const lang of ["hr", "en"]) {
  const ctx = await browser.newContext({ locale: lang === "en" ? "en-GB" : "hr-HR", viewport: { width: 390, height: 860 } });
  await ctx.addInitScript(() => localStorage.setItem("sapa.dog2d", "true"));
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await pg.goto(`http://localhost:8795/?lang=${lang}`); await pg.waitForTimeout(600);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  /* plan koraka za sve vještine (bez preglednika crtanja) */
  const plans = await pg.evaluate(async () => { const m = await import("/js/scene.js"); const D = window.D; return D.skills.filter(s => s.a).map(s => ({id: s.id, steps: m.plan(s, s.a).map(x => ({g: x.g, at: x.at, ball: x.ball, treat: x.treat, person: x.person, say: x.say}))})); });
  const P = Object.fromEntries(plans.map(p => [p.id, p.steps]));
  check(plans.length >= 40, `[${lang}] plan za ${plans.length} vještina`);
  if (lang === "hr") {
    check(P.sjedi[0].g === "lure" && P.sjedi[1].at === "up" && P.sjedi[3].g === "feed" && P.sjedi[3].treat === "feed", "sjedi: mamac, ruka gore, nagrada u usta");
    check(P.lezi[1].at === "floor" && P.lezi[3].treat === "place", "lezi: ruka do poda, nagrada među šape");
    check(P.ostani[0].g === "palm" && P.ostani[1].person === "far", "ostani: dlan, korak unatrag");
    check(P.dodir[0].g === "palm" && P.dodir[1].g === "palm", "dodir: otvoren dlan");
    check(P.ostavi[0].g === "cover" && P.impuls[0].g === "fist", "ostavi i impuls: pokriven dlan, šaka");
    check(P.daj[0].g === "cup" && P.daj[2].ball === "cup" && P.donesi[1].ball === "thrown", "daj i donesi: dlan ispod brade, bacanje");
    check(P.pozdrav[0].person === "guest" && P.sam[1].person === "gone", "pozdrav: gost; sam: vlasnik izlazi");
  }
  /* svaka vještina u pregledniku */
  let drawn = 0;
  for (const {id, steps} of plans) {
    await pg.goto("http://localhost:8795/#trening"); await pg.waitForTimeout(120);
    const opened = await pg.evaluate(id => { const b = document.querySelector(`[data-skill="${id}"]`); if (b) b.click(); return !!b; }, id);
    if (!opened) { await pg.evaluate(id => window.APP && import("/js/views/train.js").then(m => m.openSkill && m.openSkill(id)), id); }
    if (await pg.evaluate(id => !!(window.D.skills.find(s => s.id === id) || {}).viz, id)) {   // ham s dvije kopče: crtež s koracima (harness-viz.js)
      await pg.waitForSelector("#sheet .hviz svg", { timeout: 4000 }).catch(() => {});
      const n = await pg.locator("#sheet .hviz .fdots i").count(), caps = new Set();
      if (!n) { errs.push(`[${lang}] ${id}: nema crteža`); continue; }
      for (let i = 0; i < n; i++) { if (i) await pg.click('#sheet .hviz [data-h="next"]'); caps.add(await pg.locator("#sheet .hviz .cap p").innerText());
        const html = await pg.locator("#sheet .hviz .hstage").innerHTML(); if (/NaN|undefined/.test(html) || html.length < 1500) errs.push(`[${lang}] ${id} korak ${i + 1}: neispravan crtež`); else drawn++; }
      if (caps.size !== n) errs.push(`[${lang}] ${id}: koraci crteža nemaju različite opise`);
      await pg.click("#sheetBack").catch(() => {}); continue;
    }
    await pg.waitForSelector("#sheet .anim svg.sfront", { timeout: 4000 }).catch(() => {});
    if (!await pg.locator("#sheet .anim").count()) { errs.push(`[${lang}] ${id}: nema animacije`); continue; }
    await pg.click('#sheet .anim [data-a="play"]').catch(() => {});
    for (let i = 0; i < steps.length; i++) {
      if (i) await pg.click('#sheet .anim [data-a="next"]');
      await pg.waitForTimeout(260);
      const html = await pg.evaluate(() => document.querySelector("#sheet .anim svg.sfront").innerHTML);
      if (html.length < 400 && steps[i].person !== "gone") errs.push(`[${lang}] ${id} korak ${i + 1}: prazna scena`); else drawn++;
      if (steps[i].say && !html.includes(">" + steps[i].say.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>")) errs.push(`[${lang}] ${id} korak ${i + 1}: nema oblačića „${steps[i].say}”`);
      if (/NaN|undefined/.test(html)) errs.push(`[${lang}] ${id} korak ${i + 1}: NaN u crtežu`);
    }
    await pg.click("#sheetBack").catch(() => {});
  }
  check(drawn > 150, `[${lang}] iscrtano ${drawn} koraka`);
  if (lang === "en") check(plans.find(p => p.id === "sjedi").steps[2].say === "Yes!", "EN: marker „Yes!”");
  await ctx.close();
}
await browser.close(); srv.close();
okc.forEach(x => console.log("✓", x));
if (errs.length) { console.error(errs.slice(0, 40).map(x => "✗ " + x).join("\n")); process.exit(1); }
console.log("Animacije OK");
