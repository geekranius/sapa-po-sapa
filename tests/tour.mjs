// Vodič kroz aplikaciju (CI): ponuda na Danas, preskakanje i nastavak, svi koraci (svaki istaknuti element postoji),
// pomoć na „?”, stranica #vodic s ponavljanjem poglavlja, engleski bez hrvatskog teksta.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".woff2":"font/woff2" };
const PORT = 8796, U = `http://localhost:${PORT}/`, errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(PORT);
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
const step = pg => pg.waitForFunction(() => { const t = document.querySelector("#tour"); return t && t.dataset.target !== "" && t.dataset.target != null; }, null, {timeout: 4000});
const info = pg => pg.evaluate(() => ({cnt: (document.querySelector("#tour .tourCard .small") || {}).textContent || "", t: (document.querySelector("#tourT") || {}).textContent || "", target: document.querySelector("#tour").dataset.target, txt: document.querySelector("#tour .tourCard").innerText, hash: location.hash}));
try {
  for (const lang of ["hr", "en"]) {
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(700);
    await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Argo");
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
    await pg.goto(U + "#danas"); await pg.waitForTimeout(400);
    ok(await pg.locator("#tourCard #tourGo").count() === 1, `[${lang}] Danas nudi vodič`);

    /* preskakanje i nastavak gdje je stao */
    await pg.click("#tourGo"); await step(pg);
    await pg.click("#tourNext"); await step(pg); await pg.click("#tourNext"); await step(pg);
    const at = await info(pg);
    if (process.env.SHOT) { await pg.waitForTimeout(500); await pg.screenshot({path: `/tmp/tour-${lang}.png`}); }
    await pg.click("#tourSkip"); await pg.waitForTimeout(200);
    ok(!(await pg.locator("#tour").count()), `[${lang}] „Preskoči vodič” zatvara vodič`);
    await pg.goto(U + "#danas"); await pg.waitForTimeout(400);
    ok(await pg.locator("#tourCard #tourGo").count() === 1, `[${lang}] Danas nudi nastavak`);
    await pg.click("#tourGo"); await step(pg);
    ok((await info(pg)).t === at.t, `[${lang}] nastavlja na istom koraku („${at.t}”)`);
    await pg.keyboard.press("Escape"); await pg.waitForTimeout(200);
    ok(!(await pg.locator("#tour").count()), `[${lang}] Esc zatvara vodič`);

    /* cijeli vodič: svaki korak s istaknutim dijelom mora ga pronaći */
    await pg.evaluate(() => localStorage.setItem("sapa.tour", JSON.stringify({done: [], at: null, seen: true})));
    await pg.goto(U + "#vodic"); await pg.waitForTimeout(400);
    ok(await pg.locator("[data-tourch]").count() >= 10, `[${lang}] #vodic: popis poglavlja`);
    await pg.click("#vdAll"); await step(pg);
    const missing = [], hrIn = []; let n = 0;
    for (let k = 0; k < 60; k++) {
      const s = await info(pg); n++;
      if (s.target === "0" && k > 0 && !/Sesija|session/i.test(s.t)) missing.push(`${s.hash} „${s.t}”`);
      if (lang === "en" && /[čćžšđ]|\b(i|je|za|na|ili)\b/i.test(s.txt.replace(/Argo|Darko/g, ""))) hrIn.push(s.t);
      if (await pg.locator("#tourOk").count()) break;
      await pg.click("#tourNext"); await pg.waitForTimeout(80);
      if (await pg.locator("#tourOk").count()) break;
      await step(pg);
    }
    ok(n >= 25 && await pg.locator("#tourOk").count() === 1, `[${lang}] cijeli vodič do kraja (${n} koraka)`);
    ok(!missing.length, `[${lang}] svi istaknuti dijelovi pronađeni${missing.length ? ": " + missing.join(", ") : ""}`);
    if (lang === "en") ok(!hrIn.length, `[en] vodič bez hrvatskog teksta${hrIn.length ? ": " + hrIn.join(", ") : ""}`);
    await pg.click("#tourOk"); await pg.goto(U + "#danas"); await pg.waitForTimeout(400);
    ok(!(await pg.locator("#tourCard").count()), `[${lang}] nakon cijelog vodiča Danas ga više ne nudi`);

    /* „?” u zaglavlju: vodič za ovu stranicu i prijava problema; ponavljanje jednog poglavlja */
    await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(400);
    await pg.click("#helpBtn"); await pg.waitForTimeout(300);
    await pg.click("#hpHere"); await step(pg);
    let s = await info(pg);
    ok(s.hash === "#zdravlje" && /1\/4/.test(s.cnt) && s.target === "1", `[${lang}] „?” → vodič za ovu stranicu (Zdravlje)`);
    await pg.click("#tourNext"); await step(pg); await pg.click("#tourNext"); await step(pg); await pg.click("#tourNext"); await step(pg);
    ok(/Gotovo|Done/.test(await pg.locator("#tourNext").innerText()), `[${lang}] jedno poglavlje završava gumbom „Gotovo”`);
    await pg.click("#tourNext"); await pg.waitForTimeout(200); await pg.click("#tourOk");
    await pg.goto(U + "#vise"); await pg.waitForTimeout(300);
    ok(await pg.locator('a[href="#vodic"]').count() >= 1, `[${lang}] Više → Vodič kroz aplikaciju`);
    await pg.click("#helpBtn"); await pg.waitForTimeout(300); await pg.click("#helpFb");
    ok(await pg.waitForSelector("#fbText", {timeout: 3000}).then(() => true).catch(() => false), `[${lang}] „?” → prijava problema`);
    await ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Vodič: sve provjere prošle"); process.exit(0);
