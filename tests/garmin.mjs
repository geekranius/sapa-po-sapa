// Garmin i uvoz sa sata (CI): lažni Garmin Personal API iza /api/proxy, vlastito generirane FIT/ZIP/GPX datoteke.
// Provjerava ručni uvoz više datoteka (FIT s komprimiranim vremenima, razvojnim poljima i big-endian definicijom,
// ZIP s deflateom, GPX), povezivanje ključem, automatski uvoz samo željenih vrsta (bez duplikata), šetnju bez trase
// kad FIT nije dostupan, poruku za istekao ključ i engleski prikaz.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { deflateRawSync } from "node:zlib";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".woff2":"font/woff2" };
const PORT = 8798, U = `http://localhost:${PORT}/`, errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(PORT);

/* ---------- mali FIT pisač (samo za test) ---------- */
const FIT_EPOCH = 631065600, SEMI = 2 ** 31 / 180;
function fit(start, n, lat0 = 45.815, lon0 = 15.982) {
  const b = []; const u8 = x => b.push(x & 255), u16 = (x, be) => be ? b.push((x >> 8) & 255, x & 255) : b.push(x & 255, (x >> 8) & 255);
  const u32 = (x, be) => { const a = [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255]; b.push(...(be ? a.reverse() : a)); };
  const i32 = (x, be) => u32(x >>> 0, be);
  const def = (local, gm, fields, be, dev) => { u8(0x40 | (dev ? 0x20 : 0) | local); u8(0); u8(be ? 1 : 0); u16(gm, be); u8(fields.length); fields.forEach(f => b.push(...f)); if (dev) { u8(1); b.push(0, 2, 0); } };
  def(0, 0, [[0, 1, 0x00]]); u8(0); u8(4);                                      // file_id: type = activity
  def(1, 20, [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [3, 1, 0x02]], false, true);   // record s vremenom + razvojno polje
  def(2, 20, [[0, 4, 0x85], [1, 4, 0x85], [3, 1, 0x02]], false, true);              // record bez vremena (komprimirano zaglavlje)
  const t0 = Math.round(start / 1000) - FIT_EPOCH;
  for (let i = 0; i < n; i++) {
    const lat = Math.round((lat0 + i * 0.0001) * SEMI), lon = Math.round((lon0 + i * 0.00005) * SEMI), ts = t0 + i * 2;
    if (i % 10 === 0) { u8(1); u32(ts); i32(lat); i32(lon); u8(100); u16(7); }
    else { u8(0x80 | (2 << 5) | (ts & 0x1F)); i32(lat); i32(lon); u8(100); u16(7); }
  }
  def(3, 18, [[2, 4, 0x86], [7, 4, 0x86], [9, 4, 0x86], [5, 1, 0x00]], true);         // session, big-endian
  u8(3); u32(t0, true); u32((n - 1) * 2 * 1000, true); u32(123456, true); u8(11);
  const data = Buffer.from(b), h = Buffer.alloc(14);
  h[0] = 14; h[1] = 0x20; h.writeUInt16LE(2132, 2); h.writeUInt32LE(data.length, 4); h.write(".FIT", 8, "ascii");
  return Buffer.concat([h, data, Buffer.alloc(2)]);
}
function zip(name, data) {   // jedna datoteka, deflate; CRC nije potreban dekoderu
  const c = deflateRawSync(data), nm = Buffer.from(name), lh = Buffer.alloc(30), cd = Buffer.alloc(46), e = Buffer.alloc(22);
  lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(c.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
  cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(c.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nm.length, 28); cd.writeUInt32LE(0, 42);
  const cdOff = 30 + nm.length + c.length;
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + nm.length, 12); e.writeUInt32LE(cdOff, 16);
  return Buffer.concat([lh, nm, c, cd, nm, e]);
}
const gpx = start => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${[0, 1, 2, 3, 4].map(i => `<trkpt lat="${45.8 + i * 0.001}" lon="${15.97 + i * 0.001}"><time>${new Date(start + i * 60e3).toISOString()}</time></trkpt>`).join("")}</trkseg></trk></gpx>`;

const NOW = Date.now(), D = 86400e3, T1 = Math.floor((NOW - 2 * D) / 1000) * 1000, T2 = Math.floor((NOW - 3 * D) / 1000) * 1000;
const ACTS = [
  {activityId: 111, activityName: "Jutarnja šetnja", activityType: {typeKey: "walking"}, beginTimestamp: T1, duration: 1198, distance: 1234.56},
  {activityId: 222, activityName: "Sljeme", activityType: {typeKey: "hiking"}, beginTimestamp: T2, duration: 5400, distance: 8000},
  {activityId: 333, activityType: {typeKey: "running"}, beginTimestamp: NOW - D, duration: 1800, distance: 5000},
  {activityId: 444, activityType: {typeKey: "indoor_walking"}, beginTimestamp: NOW - D, duration: 600, distance: 0},
  {activityId: 555, activityType: {typeKey: "walking"}, beginTimestamp: NOW - 30 * D, duration: 900, distance: 1000}];

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  for (const lang of ["hr", "en"]) {
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
    let keyOk = true; const seen = [];
    await ctx.route(u => new URL(u).pathname === "/api/proxy", async r => {
      const target = new URL(new URL(r.request().url()).searchParams.get("url")), auth = r.request().headers()["authorization"] || "";
      seen.push(target.pathname + " " + auth.split(" ")[0]);
      if (target.hostname !== "personal.connectapi.garmin.com") return r.fulfill({status: 403, body: ""});
      if (target.pathname.endsWith("/personal-api-key/token")) return keyOk && auth === "ApiKey test-key-1234567890abcd" ? r.fulfill({status: 200, contentType: "text/plain", body: "eyJ.jwt.token"}) : r.fulfill({status: 401, body: ""});
      if (auth !== "Bearer eyJ.jwt.token") return r.fulfill({status: 401, body: ""});
      if (target.pathname === "/activitylist-service/activities/search/activities") return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify(ACTS)});
      if (target.pathname === "/download-service/files/activity/111") return r.fulfill({status: 200, contentType: "application/zip", body: zip("111_ACTIVITY.fit", fit(T1, 600))});
      /* koraci po 15 min za danas: hodanje 10:00–11:00 (4 × 1000), ostalo malo */
      if (target.pathname === "/userprofile-service/socialProfile") return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({displayName: "darko-dn"})});
      if (target.pathname === "/wellness-service/wellness/dailySummaryChart/darko-dn") {
        const day = target.searchParams.get("date"), d0 = new Date(day + "T00:00:00").getTime();
        const rows = Array.from({length: 96}, (_, i) => { const t = d0 + i * 15 * 60e3, h = new Date(t).getHours(); const iso = x => new Date(x).toISOString().replace("Z", "").replace(/\.\d+$/, ".0");
          return {startGMT: iso(t), endGMT: iso(t + 15 * 60e3), steps: h === 10 ? 1000 : (h >= 8 && h < 20 ? 40 : 0), primaryActivityLevel: h === 10 ? "active" : "sedentary"}; });
        return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify(rows)});
      }
      if (target.pathname === "/usersummary-service/usersummary/daily/darko-dn") return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({totalSteps: 4480, totalDistanceMeters: 3360})});
      return r.fulfill({status: 404, body: ""});
    });
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(700);
    await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Argo");
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
    const walks = () => pg.evaluate(() => window.CORE.list("walk").map(w => ({s: w.source, gid: w.gid, start: w.start, dur: w.dur, dist: w.dist, n: (w.track || []).length})).sort((a, b) => a.start - b.start));

    /* 1. ručni uvoz: FIT + ZIP + GPX odjednom, ponovni uvoz bez duplikata */
    await pg.goto(U + "#setnja"); await pg.waitForTimeout(400);
    const M1 = NOW - 10 * D, M2 = NOW - 11 * D, M3 = NOW - 12 * D;
    const files = [{name: "a.fit", mimeType: "application/octet-stream", buffer: fit(M1, 120)}, {name: "b.zip", mimeType: "application/zip", buffer: zip("b.fit", fit(M2, 40))}, {name: "c.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(M3))}];
    await pg.setInputFiles("#wImport", files); await pg.waitForTimeout(900);
    let w = await walks();
    const f1 = w.find(x => Math.abs(x.start - Math.floor(M1 / 1000) * 1000) < 1500);
    ok(w.length === 3 && f1 && f1.s === "fit" && f1.dur === 238 && Math.abs(f1.dist - 1234.56) < 1 && f1.n > 50, `[${lang}] ručni uvoz FIT/ZIP/GPX: ${JSON.stringify(w.map(x => [x.s, x.dur, Math.round(x.dist), x.n]))}`);
    await pg.setInputFiles("#wImport", files); await pg.waitForTimeout(700);
    ok((await walks()).length === 3, `[${lang}] ponovni uvoz istih datoteka ne stvara duplikate`);

    /* 2. povezivanje Garmina i automatski uvoz */
    const card = await pg.locator("#gmCard").innerText();
    if (lang === "en") ok(!/Poveži|šetnje|Drugi satovi/.test(card), "[en] Garmin kartica na engleskom");
    await pg.click("#gmOpen"); await pg.waitForTimeout(300);
    ok(await pg.locator(`a[href="https://connect.garmin.com/app/settings/personalApiToken"]`).count() === 1, `[${lang}] upute vode na Garminovu stranicu za ključ`);
    await pg.fill("#gmKey", "kratko"); await pg.click("#gmSave"); await pg.waitForTimeout(300);
    ok(await pg.locator("#gmMsg").innerText().then(t => t.length > 10), `[${lang}] neispravan ključ: poruka`);
    await pg.fill("#gmKey", "test-key-1234567890abcd"); await pg.click("#gmSave"); await pg.waitForTimeout(1800);
    w = await walks(); const g = w.filter(x => x.s === "garmin");
    const gw = g.find(x => x.gid === "111"), gh = g.find(x => x.gid === "222");
    ok(g.length === 2 && gw && gw.n > 50 && Math.abs(gw.start - T1) < 1500 && gh && gh.n === 0 && gh.dur === 5400 && gh.dist === 8000, `[${lang}] Garmin: šetnja s trasom i planinarenje bez FIT-a; trčanje, šetnja u zatvorenom i stare preskočene (${JSON.stringify(g)})`);
    ok(seen.some(s => /token ApiKey/.test(s)) && seen.some(s => /activities Bearer/.test(s)), `[${lang}] ključ → token → popis aktivnosti`);
    ok(await pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.garmin")).key) === "test-key-1234567890abcd", `[${lang}] ključ spremljen samo lokalno`);
    await pg.goto(U + "#setnja"); await pg.waitForTimeout(400);
    ok(await pg.locator("#gmNow").count() === 1 && (await pg.locator("main").innerText()).includes("Garmin"), `[${lang}] kartica: povezano, oznaka Garmin u povijesti`);
    await pg.click("#gmNow"); await pg.waitForTimeout(1200);
    ok((await walks()).filter(x => x.s === "garmin").length === 2, `[${lang}] ponovni uvoz bez duplikata`);
    { const tt = await pg.locator("#toasts").innerText(); ok(/Garmin/.test(tt) && tt.length > 40 && !/Nema novih šetnji na Garminu\.|No new walks on Garmin\./.test(tt), `[${lang}] bez novih šetnji: objašnjenje zašto (${tt.slice(0, 120)})`); }

    /* 3. istekao ključ */
    keyOk = false; await pg.evaluate(() => { const c = JSON.parse(localStorage.getItem("sapa.garmin")); c.tok = ""; localStorage.setItem("sapa.garmin", JSON.stringify(c)); });
    await pg.click("#gmNow"); await pg.waitForTimeout(1200);
    ok(await pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.garmin")).err) === "key" && (await pg.locator("#gmCard").innerText()).match(lang === "en" ? /expired/ : /istekao/), `[${lang}] istekao ključ: jasna poruka na kartici`);
    await ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Garmin i uvoz sa sata: sve provjere prošle"); process.exit(0);
