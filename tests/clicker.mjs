// Kliker: zvukovi, plutajući gumb (klik na pritisak, povlačenje, veličina, pamćenje), veliki kliker, zaključan mobitel (Media Session), vježbe.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { WATCHES } from "../public/js/garmin-watches.js";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(8821);
const U = "http://localhost:8821/", errs = []; let n = 0; const ok = (c, m) => { n++; c ? console.log("✓", m) : errs.push(m); };
execFileSync("node", ["tools/clicker-sounds.mjs", "--check"]); ok(true, "zvukovi u Android aplikaciji isti su kao u web aplikaciji");
const shots = process.env.SHOTS, br = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const lang of ["hr", "en"]) {
  const ctx = await br.newContext({ locale: lang === "en" ? "en-GB" : "hr-HR", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: shots ? 2 : 1 }), pg = await ctx.newPage();
  pg.setDefaultTimeout(10000); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await ctx.addInitScript(() => {
    localStorage.setItem("sapa.dog2d", "true"); window.played = 0;
    const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.played++; return st.apply(this, a); };
    const co = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (this instanceof AudioBufferSourceNode && d instanceof GainNode) { const x = this.buffer.getChannelData(0); let h = 0; for (const v of x) h = (h * 31 + Math.round(v * 1e6)) | 0; (window.heard ||= []).push(h + "@" + d.gain.value.toFixed(4)); } return co.call(this, d, ...a); };
    window.ms = {}; const ma = MediaSession.prototype, sh = ma.setActionHandler; ma.setActionHandler = function (k, f) { window.ms[k] = f; return sh.call(this, k, f); };
  });
  await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(500);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  const snap = async k => shots && pg.screenshot({ path: `${shots}/${lang}-${k}.png` });
  const cfg = () => pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.clk") || "{}")), played = () => pg.evaluate(() => window.played), box = s => pg.locator(s).boundingBox();
  await pg.evaluate(() => { const t = document.querySelector("#tour"); t && t.remove(); });
  await pg.goto(U + "?lang=" + lang + "#trening"); await pg.waitForTimeout(400); ok(!await pg.locator("#clk").count(), `[${lang}] kliker se ne prikazuje dok ga korisnik ne uključi`);
  await pg.click("#clkOpen"); await pg.waitForSelector("#ckTest"); await pg.waitForTimeout(300);
  await pg.click("#ckTest"); await pg.waitForTimeout(150); ok(await played() === 1, `[${lang}] prvi klik se čuje, i to jednom`);
  await pg.click("[data-cksnd=wood]"); await pg.waitForTimeout(80); ok((await cfg()).snd === "wood" && await played() === 2, `[${lang}] odabir zvuka odmah ga odsvira`);
  await pg.locator("#ckVol").fill("40"); ok((await cfg()).vol === .4, `[${lang}] glasnoća`);
  await pg.check("#ckOn"); await pg.waitForSelector("#clk .clkd"); await snap("kliker");
  /* iznad svega: na drugoj stranici i preko otvorene vježbe */
  await pg.goto(U + "?lang=" + lang + "#trening"); await pg.waitForSelector("#clk"); await pg.waitForTimeout(300);
  await pg.evaluate(() => document.querySelector("[data-skill=klupoznaj]").click()); await pg.waitForTimeout(700);
  let b = await box("#clk .clkd"); ok(await pg.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest("#clk"), [b.x + b.width / 2, b.y + b.height / 2]), `[${lang}] ostaje iznad otvorene vježbe`); await snap("vjezba");
  /* klik na pritisak, prije otpuštanja */
  const p0 = await played(); await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await pg.mouse.down(); await pg.waitForTimeout(150); ok(await played() === p0 + 1, `[${lang}] klik se čuje već na pritisak`);
  await pg.mouse.up(); await pg.waitForTimeout(80); ok(await played() === p0 + 1, `[${lang}] otpuštanje ne klikne još jednom`);
  /* povlačenje ručicom: pomak bez klika */
  const h = await box("#clk .clkh"); await pg.mouse.move(h.x + 22, h.y + 22); await pg.mouse.down(); await pg.mouse.move(h.x - 120, h.y - 200, { steps: 6 }); await pg.mouse.up();
  const b2 = await box("#clk .clkd"); ok(Math.abs(b2.x - (b.x - 142)) < 4 && Math.abs(b2.y - (b.y - 222)) < 4 && await played() === p0 + 1, `[${lang}] ručica pomiče kliker bez klika`);
  ok(await pg.locator(".clkm").isHidden(), `[${lang}] povlačenje ne otvara izbornik`);
  await pg.click("#clk .clkh"); await pg.waitForSelector("#cmPlus"); const s0 = (await cfg()).size; await pg.click("#cmPlus"); await pg.click("#cmPlus"); ok((await cfg()).size === s0 + 32, `[${lang}] povećavanje`); await pg.click("#cmMinus"); ok((await cfg()).size === s0 + 16, `[${lang}] smanjivanje`); await snap("izbornik");
  await pg.selectOption("#cmSnd", "pen"); ok((await cfg()).snd === "pen", `[${lang}] zvuk iz izbornika`);
  const m = await box(".clkm"); ok(m.x >= 0 && m.y >= 0 && m.x + m.width <= 390 && m.y + m.height <= 844, `[${lang}] izbornik je cijeli na zaslonu`); await pg.keyboard.press("Escape"); ok(await pg.locator(".clkm").isHidden() && await pg.locator("#sheet.open").count() === 1, `[${lang}] Escape zatvara samo izbornik`);
  await pg.focus("#clk .clkh"); const x0 = (await cfg()).x; await pg.keyboard.press("ArrowLeft"); ok((await cfg()).x < x0, `[${lang}] strelice pomiču kliker`);
  const before = await cfg(); await pg.reload(); await pg.waitForSelector("#clk"); ok(JSON.stringify(await cfg()) === JSON.stringify(before), `[${lang}] sve se pamti`);
  await pg.setViewportSize({ width: 844, height: 390 }); await pg.waitForTimeout(150); b = await box("#clk"); ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 844 && b.y + b.height <= 390, `[${lang}] nakon okretanja ostaje na zaslonu`); await pg.setViewportSize({ width: 390, height: 844 });
  /* veliki kliker */
  await pg.goto(U + "?lang=" + lang + "#kliker"); await pg.waitForSelector("#ckFull"); await pg.waitForTimeout(300); await pg.click("#ckFull"); await pg.waitForSelector(".clkarea"); await pg.waitForTimeout(200); const p1 = await played();
  await pg.mouse.click(60, 120); await pg.mouse.click(300, 600); ok(await played() === p1 + 2 && await pg.locator(".clkn").innerText() === "2", `[${lang}] cijeli zaslon je tipka`); await snap("veliki");
  await pg.click(".clkx"); await pg.waitForTimeout(100); ok(await pg.locator(".clkfull").count() === 1, `[${lang}] kratak dodir ne zatvara veliki kliker`);
  const q = await box(".clkx"); await pg.mouse.move(q.x + 20, q.y + 20); await pg.mouse.down(); await pg.waitForTimeout(750); await pg.mouse.up(); await pg.waitForTimeout(200); ok(!await pg.locator(".clkfull").count() && await pg.locator("#clk").isVisible() && pg.url().endsWith("#kliker"), `[${lang}] držanje zatvara veliki kliker`);
  /* zaključan mobitel */
  await pg.click("#ckLock"); await pg.waitForSelector("#ckLockOff"); const p2 = await played();
  for (const k of ["play", "pause", "nexttrack", "previoustrack"]) await pg.evaluate(k => window.ms[k]({ action: k }), k); await pg.waitForTimeout(100);
  ok(await played() === p2 + 4 && await pg.evaluate(() => navigator.mediaSession.playbackState) === "playing", `[${lang}] tipke medija klikaju, a mobitel ostaje spreman`); await pg.locator("#clkLock").scrollIntoViewIfNeeded(); await snap("zakljucan");
  /* svaki način klikanja: isti uzorci i ista glasnoća, i kad se klika brzo */
  await pg.evaluate(() => { window.heard = []; for (const k of ["play", "nexttrack"]) window.ms[k]({ action: k }); }); await pg.locator("#ckTest").scrollIntoViewIfNeeded(); await pg.click("#ckTest"); await pg.click("#clk .clkd"); await pg.click("#clk .clkd"); await pg.waitForTimeout(100);
  await pg.evaluate(() => document.querySelector("#ckFull").click()); await pg.waitForSelector(".clkarea"); await pg.mouse.click(60, 120); await pg.waitForTimeout(100); const all = await pg.evaluate(() => window.heard);
  ok(all.length === 6 && new Set(all).size === 1 && all[0].endsWith("@0.4000"), `[${lang}] svaki klik je potpuno isti, istog zvuka i glasnoće`);
  const q2 = await box(".clkx"); await pg.mouse.move(q2.x + 20, q2.y + 20); await pg.mouse.down(); await pg.waitForTimeout(750); await pg.mouse.up(); await pg.waitForTimeout(200);
  await pg.click("#ckLockOff"); await pg.waitForSelector("#ckLock"); ok(await pg.evaluate(() => window.ms.play === null && navigator.mediaSession.playbackState === "none"), `[${lang}] isključivanje vraća tipke`);
  /* dva klikera: DA i NE */
  await pg.check("#ckNo"); await pg.waitForSelector("#clk2 .clkd"); const inside = r => r.x >= 0 && r.y >= 0 && r.x + r.width <= 390 && r.y + r.height <= 844, apart = (r, s) => r.x + r.width <= s.x || s.x + s.width <= r.x || r.y + r.height <= s.y || s.y + s.height <= r.y;
  const y1 = await box("#clk"), n1 = await box("#clk2"); ok(inside(y1) && inside(n1) && apart(y1, n1), `[${lang}] DA i NE su dva odvojena gumba na zaslonu`);
  ok(await pg.locator("#ckNoBox").isVisible() && await pg.locator("[data-cknsnd=pen]").isDisabled() && await pg.locator("[data-cksnd=nope]").isDisabled(), `[${lang}] DA i NE ne mogu imati isti zvuk`);
  await pg.evaluate(() => { window.heard = []; }); for (const s of ["#clk", "#clk2", "#clk", "#clk2"]) { await pg.click(s + " .clkd"); await pg.waitForTimeout(60); }
  let hd = await pg.evaluate(() => window.heard); ok(hd.length === 4 && hd[0] === hd[2] && hd[1] === hd[3] && hd[0] !== hd[1] && hd[1].endsWith("@0.5000"), `[${lang}] DA i NE: dva zvuka, svaki uvijek isti`);
  /* svaki se gumb pomiče i mijenja veličinu zasebno */
  const pull = async (s, dx, dy) => { const r = await box(s + " .clkh"); await pg.mouse.move(r.x + 22, r.y + 22); await pg.mouse.down(); await pg.mouse.move(r.x + 22 + dx, r.y + 22 + dy, { steps: 5 }); await pg.mouse.up(); };
  await pg.evaluate(() => { window.heard = []; }); await pull("#clk", 40, -160); const y2 = await box("#clk"), n2 = await box("#clk2"); ok(Math.abs(y2.y - y1.y + 160) < 3 && Math.abs(n2.x - n1.x) < 2 && Math.abs(n2.y - n1.y) < 2, `[${lang}] pomicanje DA ne miče NE`);
  await pull("#clk2", 30, 120); const y3 = await box("#clk"), n3 = await box("#clk2"); ok(Math.abs(n3.x - n2.x - 30) < 3 && Math.abs(n3.y - n2.y - 120) < 3 && Math.abs(y3.x - y2.x) < 1 && Math.abs(y3.y - y2.y) < 1 && !await pg.evaluate(() => window.heard.length), `[${lang}] pomicanje NE ne miče DA i ne klikne`); await snap("dva-gumba");
  const c0 = await cfg(); await pg.click("#clk2 .clkh"); await pg.waitForSelector("#cnPlus"); await pg.click("#cnPlus"); let c1 = await cfg(); ok(c1.nsize === c0.nsize + 16 && c1.size === c0.size, `[${lang}] veličina NE ne mijenja DA`);
  ok(await pg.evaluate(() => document.querySelector("#cnSnd option[value=pen]").disabled) && inside(await box("#clk2 .clkm")), `[${lang}] izbornik za NE: zvuk za DA se ne može odabrati`); await snap("izbornik-ne");
  await pg.evaluate(() => document.querySelector("#clk .clkh").click()); await pg.waitForSelector("#cmPlus"); ok(await pg.locator("#clk2 .clkm").isHidden(), `[${lang}] otvoren je samo jedan izbornik`); await pg.keyboard.press("Escape");
  await pg.reload(); await pg.waitForSelector("#clk2 .clkd"); const n4 = await box("#clk2"); ok(Math.abs(n4.x + n4.width / 2 - n3.x - n3.width / 2) < 12 && n4.width === n3.width + 16, `[${lang}] mjesto i veličina gumba NE se pamte`);
  await pg.click("#clk2 .clkh"); await pg.click("#cnOff"); ok(await pg.locator("#clk2").isHidden() && await pg.locator("#clk").isVisible() && !await pg.locator("#ckNo").isChecked(), `[${lang}] uklanjanje gumba NE`); await pg.check("#ckNo");
  await pg.click("[data-cknsnd=hum]"); await pg.waitForTimeout(60); ok((await cfg()).nsnd === "hum" && (await cfg()).snd === "pen" && await pg.locator("[data-cknsnd=hum]").getAttribute("aria-checked") === "true", `[${lang}] zvuk za NE`);
  await pg.locator("#ckNVol").fill("30"); ok((await cfg()).nvol === .3 && (await cfg()).vol === .4, `[${lang}] glasnoća za NE ne mijenja DA`); await pg.locator("#clkNo").scrollIntoViewIfNeeded(); await snap("da-ne");
  await pg.click("#ckLock"); await pg.waitForSelector("#ckLockOff"); await pg.evaluate(() => { window.heard = []; for (const k of ["play", "previoustrack"]) window.ms[k]({ action: k }); }); await pg.waitForTimeout(80); hd = await pg.evaluate(() => window.heard); ok(hd[0].endsWith("@0.4000") && hd[1].endsWith("@0.3000"), `[${lang}] zaključan mobitel: ▶ je DA, ⏮ je NE`);
  await pg.selectOption("#ck_kplay", "no"); await pg.selectOption("#ck_knext", "off"); await pg.selectOption("#ck_kprev", "yes"); await pg.evaluate(() => { window.heard = []; for (const k of ["play", "nexttrack", "previoustrack"]) window.ms[k]({ action: k }); }); await pg.waitForTimeout(80); hd = await pg.evaluate(() => window.heard); ok(hd.length === 2 && hd[0].endsWith("@0.3000") && hd[1].endsWith("@0.4000"), `[${lang}] korisnik bira koja tipka okida koji kliker`); await pg.click("#ckLockOff");
  await pg.evaluate(() => document.querySelector("#ckFull").click()); await pg.waitForSelector(".clkarea.no"); await pg.waitForTimeout(200); await pg.evaluate(() => { window.heard = []; }); await pg.mouse.click(60, 300); await pg.mouse.click(60, 780); await pg.waitForTimeout(80); hd = await pg.evaluate(() => window.heard); ok(hd.length === 2 && hd[0].endsWith("@0.4000") && hd[1].endsWith("@0.3000") && await pg.locator(".clkn").innerText() === "1", `[${lang}] preko zaslona: gore DA, dolje NE, broje se samo DA`); await snap("veliki-da-ne");
  const q3 = await box(".clkx"); await pg.mouse.move(q3.x + 20, q3.y + 20); await pg.mouse.down(); await pg.waitForTimeout(750); await pg.mouse.up(); await pg.waitForTimeout(200);
  /* Garmin sat */
  ok(await pg.locator("#ckWatchDl").getAttribute("href") === "https://github.com/geekranius/sapa-po-sapa/releases/download/garmin-latest/PawKliker-instinct2.prg", `[${lang}] Garmin sat: poveznica za Instinct 2`);
  ok(await pg.locator("#ckFav li").count() === 3, `[${lang}] Garmin sat: upute za favorite`);
  await pg.selectOption("#ckWatch", "fenix7"); ok((await pg.locator("#ckWatchDl").getAttribute("href")).endsWith("/PawKliker-fenix7.prg"), `[${lang}] Garmin sat: poveznica prati odabrani sat`); await pg.locator("#clkWatch").scrollIntoViewIfNeeded(); await snap("garmin");
  /* vježbe i programi */
  ok(await pg.locator("#main [data-skill]").count() === 23, `[${lang}] 22 vježbe s klikerom i prečac na vježbu za NE`);
  await pg.locator("[data-ckprog=klikzivot]").click(); await pg.waitForSelector("#prog-klikzivot"); ok(true, `[${lang}] program se otvara`);
  await pg.click("#clk .clkh"); await pg.click("#cmHide"); ok(await pg.locator("#clk").isHidden() && (await cfg()).on === false, `[${lang}] sakrivanje`);
  await ctx.close();
}
const inManifest = [...(await readFile("garmin/manifest.xml", "utf8")).matchAll(/product id="([^"]+)"/g)].map(m => m[1]);
ok(inManifest.join() === WATCHES.map(w => w[0]).join(), "popis Garmin satova isti je u aplikaciji i u garmin/manifest.xml");
await br.close(); srv.close(); console.log(`${n - errs.length} / ${n}`); if (errs.length) { console.error("GREŠKE:\n" + errs.join("\n")); process.exit(1); }
