// Meshtastic od početka do kraja u pregledniku, s lažnim Bluetooth uređajima (tests/lib/fake-mesh.js), na hrvatskom i engleskom:
// nov uređaj → ogrlica → provjera → uživo → prekid i samostalno spajanje → potraga i natrag → bez interneta → drugi pas → ukućanin.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import * as conf from "../public/mesh/mesh-config.js";
const TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2"};
const PORT = 8799, U = `http://localhost:${PORT}/`, errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html"; if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(join("public", p)); res.writeHead(200, {"content-type": TYPES[extname(p)] || "application/octet-stream"}); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(PORT);

/* čista logika */
ok(conf.crc32(new TextEncoder().encode("123456789")) === 0xCBF43926, "CRC-32 kao u firmwareu");
ok(conf.nodeAliases(5, conf.b64(new Uint8Array(32).fill(1))).length === 2 && conf.nodeAliases(5, "").length === 1, "broj čvora iz ključa (nadogradnja na 2.8)");
const lng = conf.makePlan({role: "tracker", dog: "Đurđica Šćućurena Velika"}).longName; ok(new TextEncoder().encode(lng).length <= 24 && lng.endsWith("(pas)"), "ime ogrlice stane u 24 bajta: " + lng);

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
async function run(lang) {
  const at = {f: null}; try { return await flow(lang, at); }
  catch (e) { let t = ""; try { t = await at.f.locator("#app").innerText(); t += "\n" + await at.f.locator("#mLog").textContent({timeout: 500}); } catch (x) {} throw new Error(e.stack + "\nEkran konektora: " + t); }
}
async function flow(lang, at) {
  const T = (hr, en) => lang === "en" ? en : hr, say = (c, m) => ok(c, `[${lang}] ${m}`);
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR", timezoneId: "Europe/Zagreb", serviceWorkers: "block"});
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  await ctx.addInitScript({path: "tests/lib/fake-mesh.js"});
  await ctx.route("https://tile.openstreetmap.org/**", r => r.abort());
  let sent = [], offline = false, n = 0;
  await ctx.route("**/api/**", r => { const u = new URL(r.request().url()), J = o => r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify(o)});
    if (u.pathname === "/api/track/new") return J({id: "t" + ++n, key: "k", ingest: "ing" + n});
    if (u.pathname === "/api/track/ingest") { if (offline) return r.abort(); sent.push(...r.request().postDataJSON().fixes); return J({stored: 1}); }
    if (/^\/api\/track\/t\d+\/pos/.test(u.pathname)) return J({pos: []});
    if (/^\/api\/track\/t\d+$/.test(u.pathname)) return J({alerts: [], settings: {}, last: null});
    return r.fulfill({status: 404, contentType: "application/json", body: "{}"}); });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(700);
  await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
  await pg.goto(U + "#pracenje"); await pg.click("[data-addkind=mesh]"); await pg.click("#meshStart");
  const frame = async sel => at.f = await (await pg.waitForSelector(sel + " iframe.meshframe")).contentFrame();
  const shot = async (k) => { if (process.env.SHOT) await pg.screenshot({path: `${process.env.SHOT}/mesh-${lang}-${k}.png`}); };
  const R = fn => pg.evaluate(fn), mesh = i => pg.evaluate(i => window.CORE.list("tracker").filter(r => r.kind === "mesh").sort((a, b) => a.created - b.created)[i].mesh, i);
  let f = await frame("#meshBox"); await f.waitForSelector("[data-for=owner]");
  await f.evaluate(() => Promise.all([parent.__R.make("OWNR"), parent.__R.make("DOG1", {buzzer: true}), parent.__R.make("DOG2", {region: 3}), parent.__R.make("HOME", {region: 3, extra: "Planinari", user: {longName: "Ana baza", shortName: "ANA", hwModel: 9}})]));
  if (process.env.DEBUG) pg.on("console", x => console.log("   ", x.text().slice(0, 300)));
  const text = () => f.locator("#app").innerText();
  say(await f.locator("[data-for=owner]").count() === 1 && !(await f.locator("#mReg").isVisible()), "početak: jedan gumb, napredno skriveno");
  await shot("1");
  await f.click("[data-for=owner]"); await f.waitForFunction(() => !document.querySelector("[data-for=owner]").disabled);
  say(!/⚠/.test(await text()), "zatvoren prozor za odabir nije greška");
  await R(() => { __R.pick = "OWNR"; __R.devs.OWNR.on = false; }); await f.click("[data-for=owner]"); await f.waitForSelector("#mSay.warn");
  say(/Meshtastic/.test(await f.textContent("#mSay")) && !/GATT|attempt/.test(await f.textContent("#mSay")), "greška pri spajanju kaže što napraviti");
  await shot("err");
  await R(() => __R.devs.OWNR.on = true); await f.click("[data-for=owner]");
  await f.waitForSelector("[data-for=dog]", {timeout: 40000}); await shot("2");
  const own = await R(() => { const d = __R.devs.OWNR; return {region: d.cfg.lora.region, gpio: d.cfg.position.rxGpio, adc: d.cfg.power.adcMultiplierOverride, ch: d.chans[0].settings.name, name: d.user.longName, picks: __R.picks}; });
  say(own.region === 3 && own.ch === "PasRex" && own.gpio === 33 && own.adc === 1.5, "nov uređaj: regija, ključ i kanal jednim dodirom, postavke ploče ostaju " + JSON.stringify(own));
  await pg.waitForTimeout(2000); await f.click("[data-for=dog]"); await f.waitForSelector("#mSay.warn"); say(T(/uređaj koji nosiš/, /device you carry/).test(await f.textContent("#mSay")), "isti uređaj kao ogrlica: jasna poruka");
  await R(() => __R.pick = "DOG1"); await f.click("[data-for=dog]"); await f.waitForSelector("#mLive", {timeout: 40000});
  const m = await mesh(0), dog = await R(() => { const d = __R.devs.DOG1; return {num: d.num, role: d.cfg.device.role, tel: d.mod.telemetry.$unknown?.some(u => u.no === 14), log: __R.log, picks: __R.picks}; });
  say(m && m.dogNum === dog.num && dog.role === 5 && m.canRing && m.ownerPin === m.pin, "ogrlica: spremljen konačan broj čvora, uloga tragača, PIN oba uređaja");
  say(dog.tel && !dog.log.some(x => /ključ/.test(x)), "ogrlica šalje stanje baterije, ključ ostaje isti");
  await f.waitForSelector("#mSay.ok", {timeout: 60000}); await shot("3");
  say((await R(() => __R.picks)) === dog.picks && T(/poslala lokaciju/, /sent its location/).test(await text()), "provjera veze bez novog odabira uređaja");

  /* uživo */
  await f.click("#mLive"); f = await frame(".meshdock"); await R(() => __R.pick = "OWNR"); await f.click("[data-for=live]"); await f.waitForSelector("[data-req]");
  await pg.waitForFunction(() => /77 %/.test(document.querySelector("#trkCards").textContent)); say(true, "uživo: lokacija i baterija na kartici"); await pg.waitForTimeout(500); await shot("live");
  const picks = await R(() => __R.picks);
  await f.evaluate(() => parent.__R.drop("OWNR")); await f.waitForSelector(".tag.off"); await f.waitForSelector(".tag:not(.off)", {timeout: 20000});
  say(await R(() => __R.picks) === picks, "prekid Bluetootha: samo se ponovno spoji");
  await pg.goto(U + "#danas"); await pg.waitForTimeout(1000); say(await f.locator(".tag:not(.off)").count() === 1, "veza ostaje otvorena izvan Praćenja"); await pg.goto(U + "#pracenje"); await pg.waitForTimeout(500);
  await f.click("[data-lost]"); await f.waitForFunction(t => document.querySelector("[data-lost]").textContent === t, T("Završi potragu", "End search"));
  say(await R(() => __R.devs.DOG1.cfg.position.positionBroadcastSecs) === 60 && (await mesh(0)).lost === true, "potraga: svake minute");
  await f.click("[data-lost]"); await f.waitForFunction(t => document.querySelector("[data-lost]").textContent === t, T("Potraga: svake minute", "Search: every minute"));
  say(await R(() => { const p = __R.devs.DOG1.cfg.position; return p.positionBroadcastSecs === 300 && p.rxGpio === 33; }) && (await mesh(0)).lost === false, "kraj potrage vraća uobičajeni profil");
  await f.click("[data-ring]"); await pg.waitForTimeout(500); say(await R(() => __R.rings) >= 1, "zvono poslano");
  /* bez interneta: lokacija čeka i pošalje se sa sljedećom */
  await pg.waitForTimeout(1500); offline = true; sent = []; await f.evaluate(() => parent.__R.position("DOG1", 45.81, 15.98)); await pg.waitForTimeout(1500); offline = false;
  await f.evaluate(() => parent.__R.position("DOG1", 45.82, 15.99)); await pg.waitForTimeout(800);
  say(sent.some(x => x.lat === 45.81) && sent.filter(x => x.lat === 45.82).length === 1, "lokacije bez interneta stignu naknadno, bez duplikata");
  /* nadogradnja ogrlice na 2.8: nov broj čvora izveden iz ključa */
  await pg.evaluate(() => { const C = window.CORE, r = C.list("tracker")[0]; C.save(Object.assign({}, r, {mesh: Object.assign({}, r.mesh, {dogNum: 4242})})); });
  await pg.click("#mdClose"); await pg.waitForTimeout(900); say(await pg.locator(".meshdock").count() === 0, "veza se zatvara");
  await pg.click("[data-ttab=live]"); await pg.click("#meshLiveOpen"); f = await frame(".meshdock"); await f.click("[data-for=live]"); await f.waitForSelector("[data-req]");
  await pg.waitForFunction(() => window.CORE.list("tracker")[0].mesh.dogNum !== 4242); say((await mesh(0)).dogNum === dog.num, "ogrlica s novim brojem čvora i dalje se prepoznaje");
  await pg.click("#mdClose"); await pg.waitForTimeout(900);

  /* drugi pas na istom uređaju vlasnika */
  await pg.evaluate(() => { const C = window.CORE, a = C.dog(), b = C.save(Object.assign({}, a, {id: "dog_two", name: "Luna", created: Date.now()})); C.save({id: "trk_two", c: "tracker", dog: "dog_two", kind: "mesh", name: "Meshtastic", srv: {id: "t9", key: "k", ingest: "i9"}, fences: [], created: Date.now() + 5}); window.__first = a.id; });
  await pg.evaluate(() => window.CORE.setDog("dog_two")); await pg.waitForTimeout(500);
  const before = await R(() => ({picks: __R.picks, saves: __R.log.filter(x => /OWNR: sprem/.test(x)).length}));
  await pg.click("#trkCards [data-trk=trk_two]"); await pg.click("#meshStart"); f = await frame("#meshBox"); await f.waitForSelector("[data-for=owner]");
  say(/Rex/.test(await f.locator("#app").innerText()), "drugi pas: isti privatni kanal kao Rex");
  await f.click("[data-for=owner]"); await f.waitForSelector("[data-for=dog]", {timeout: 20000});
  await R(() => __R.pick = "DOG2"); await f.click("[data-for=dog]"); await f.waitForSelector("#mSay.ok", {timeout: 60000});
  const m2 = await mesh(1);
  say(m2.psk === m.psk && m2.dogNum !== m.dogNum && m2.canRing === false && await R(() => __R.log.filter(x => /OWNR: sprem/.test(x)).length) === before.saves, "drugi pas: vlasnikov uređaj se ne dira, Rexova ogrlica i dalje radi");
  await f.click("#mEnd"); await pg.waitForSelector("#meshJoin"); await shot("sum");
  /* uređaj ukućanina: isti kanal, vlastito ime i kanali ostaju */
  await pg.click("#meshJoin"); f = await frame("#meshBox"); await f.waitForSelector("[data-for=join]"); await R(() => __R.pick = "HOME"); await f.click("[data-for=join]"); await f.waitForSelector("p.ok", {timeout: 30000});
  const home = await R(() => { const d = __R.devs.HOME; return {name: d.user.longName, ch: d.chans.filter(c => c && c.role).map(c => c.settings.name)}; });
  say(home.name === "Ana baza" && home.ch.join() === "PasRex,,Planinari", "uređaj ukućanina: kanal psa dodan, ime i ostali kanali ostaju " + JSON.stringify(home));
  await pg.click("#sheetBack"); await pg.waitForTimeout(400);
  /* oba psa odjednom */
  await pg.click("[data-ttab=live]"); await pg.click("#meshLiveOpen"); f = await frame(".meshdock"); await R(() => __R.pick = "OWNR"); await f.click("[data-for=live]"); await f.waitForSelector("[data-req]"); await pg.waitForTimeout(900);
  say(await f.locator(".dog").count() === 2 && /Rex/.test(await f.locator("#app").innerText()) && /Luna/.test(await f.locator("#app").innerText()), "uživo prati oba psa jednim uređajem"); await shot("two");
  if (lang === "en") { const t = await f.locator("#app").innerText() + await pg.innerText("#main") + await pg.innerText(".meshdock"); const hr = t.split("\n").filter(l => /[čćžšđ„]/i.test(l)); ok(!hr.length, "[en] bez hrvatskog teksta " + hr.slice(0, 3).join(" | ")); }
  /* pas se izgubio → izravno na vezu */
  await pg.click("#mdClose"); await pg.waitForTimeout(800); await pg.click("#lostBtn"); await pg.click("#lMesh"); await pg.waitForSelector(".meshdock iframe"); say(true, "„Pas se izgubio” otvara vezu s ogrlicom");
  await ctx.close();
}
try { await Promise.all((process.env.LANGS || "hr,en").split(",").map(l => run(l).catch(e => { errs.push(`[${l}] ` + (e.stack || e)); }))); } catch (e) { errs.push(String(e.stack || e)); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("\nMeshtastic u pregledniku OK"); process.exit(0);
