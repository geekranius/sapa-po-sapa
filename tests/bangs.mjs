// Pucnjava (#pucnjava): poveznica na kartu Šapokalipse, ugrađena karta tek na dodir, bilješke samo u aplikaciji.
// Šapokalipsa je lažna: test nikad ne šalje zahtjev na sapokalipsa.com.
import { chromium } from "playwright";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { deflateRawSync } from "node:zlib";
import * as C from "../public/js/bang-core.js";
const errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const ZG = [45.813, 15.977];
ok(C.coarse(45.81349) === 45.81 && C.coarse(15.97712) === 15.98, "lokacija se zaokruži na oko 1 km");

/* ---------- aplikacija ---------- */
const root = new URL("../public/", import.meta.url).pathname, T = {".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/json"};
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  fs.readFile(path.join(root, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, {"content-type": T[path.extname(p)] || "application/octet-stream"}); r.end(d); }); }).listen(8786);
const U = "http://localhost:8786/", enc = o => deflateRawSync(Buffer.from(JSON.stringify(o))).toString("base64url");
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
const shots = process.env.SHOTS;
async function app(lang) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, deviceScaleFactor: shots ? 2 : 1, locale: lang === "en" ? "en-GB" : "hr-HR", geolocation: {latitude: ZG[0], longitude: ZG[1]}, permissions: ["geolocation"], serviceWorkers: "block"});
  const site = [], api = [];
  await ctx.addInitScript(() => { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); });
  await ctx.route("**/api/**", r => { api.push(new URL(r.request().url()).pathname); return r.fulfill({json: {}}); });
  await ctx.route("https://sapokalipsa.com/**", r => { site.push(r.request().url()); return r.fulfill({contentType: "text/html; charset=utf-8", body: "<!doctype html><title>Lažna karta</title><p>Lažna karta za test"}); });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await pg.goto(U + "?lang=" + lang); await pg.waitForFunction(() => window.CORE && window.APP);
  await pg.evaluate(() => window.CORE.merge([{id: "p1", c: "person", name: "Darko", u: 1, created: 1}, {id: "d1", c: "dog", name: "Argo", breed: "Mješanac", size: "m", group: "mjesanac", birth: Date.now() - 9e10, u: 1, created: 1}]));
  await pg.waitForTimeout(200); await pg.goto(U + "?lang=" + lang + "#pucnjava"); await pg.waitForSelector("#bgHear"); await pg.waitForTimeout(300);
  return {ctx, pg, site, api, bangs: () => pg.evaluate(() => window.CORE.list("bang"))};
}
const shot = (pg, n) => shots && pg.screenshot({path: `${shots}/${n}.png`});
try {
  for (const lang of ["hr", "en"]) {
    const X = (hr, en) => lang === "en" ? en : hr, a = await app(lang), pg = a.pg;
    ok(await pg.locator("#bgSite a[href='https://sapokalipsa.com/karta']").count() === 1 && await pg.locator("#bgSite a[href='https://sapokalipsa.com']").innerText() === "Šapokalipsa", `[${lang}] poveznica na kartu i izvor`);
    const txt = await pg.locator("#app, main, body").first().innerText();
    ok(!/dogovor|uključit će|once we agree|will be turned on|Upozori me|Alert me/i.test(txt), `[${lang}] ništa se ne najavljuje`);
    await shot(pg, `page-${lang}`);
    await pg.click("#bgHear"); await pg.waitForSelector("#bfSave");
    ok(await pg.locator("#sheet a[href='https://sapokalipsa.com/karta'], .sheet a[href='https://sapokalipsa.com/karta']").count() >= 1, `[${lang}] za dojavu vodi na njihovu kartu`);
    await pg.click("[data-bf=loud][data-v=near]"); await shot(pg, `sheet-${lang}`); await pg.click("#bfSave"); await pg.waitForTimeout(400);
    let b = await a.bangs(); ok(b.length === 1 && b[0].loud === "near" && b[0].lat === 45.81, `[${lang}] bilješka spremljena lokalno, zaokružena`);
    const S0 = Date.now() - 20 * 60e3, B1 = {v: 1, id: "bang-test-1", start: S0, end: S0 + 15 * 60e3, n: 6, near: 2, lat: 45.81, lon: 15.98};
    await pg.goto(U + "?lang=" + lang + "#pucnjava&bang=" + enc(B1)); await pg.waitForSelector("#bfDel");
    ok(await pg.evaluate(() => location.hash) === "#pucnjava", `[${lang}] ono što je mobitel čuo otvara bilješku`);
    await shot(pg, `mic-${lang}`); await pg.click("#bfSave"); await pg.waitForTimeout(400);
    await pg.goto(U + "?lang=" + lang + "#setnja&bang=" + enc({...B1, n: 8})); await pg.waitForTimeout(500); b = (await a.bangs()).filter(x => x.aid);
    ok(b.length === 1 && b[0].n === 8 && b[0].freq === "few", `[${lang}] ista epizoda se dopuni, bez duplikata`);
    ok(!a.site.length && !a.api.some(p => p.includes("bangs")), `[${lang}] dosad nijedan zahtjev prema Šapokalipsi ni našem poslužitelju`);
    await pg.goto(U + "?lang=" + lang + "#pucnjava"); await pg.waitForSelector("#bgShow"); await pg.click("#bgShow"); await pg.waitForTimeout(500);
    ok(a.site.length === 1 && a.site[0] === "https://sapokalipsa.com/embed" && await pg.locator("#bgEmbed iframe").isVisible(), `[${lang}] ugrađena karta tek na dodir`);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth) <= 390, `[${lang}] bez vodoravnog pomicanja`);
    await a.ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.stack); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Pucnjava OK");
