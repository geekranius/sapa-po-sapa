// Uvid za veterinara preko QR koda (CI): lokalni Worker + D1 (wrangler dev) + Playwright. Izmišljeni podaci.
// Vlasnik bira što dijeli → šifrirano na poslužitelju → veterinar otvara bez prijave → prekid, istek i brisanje.
import { spawn, execFileSync } from "node:child_process"; import { chromium } from "playwright"; import fs from "node:fs";
const PORT = 8799, U = `http://localhost:${PORT}/`, DIR = "tmp-vetview", errs = [], SHOTS = process.env.SHOTS;
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); }, wait = ms => new Promise(r => setTimeout(r, ms));
if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true}); fs.rmSync(DIR, {recursive: true, force: true});
const WR = fs.existsSync("node_modules/.bin/wrangler") ? "node_modules/.bin/wrangler" : "npx", wargs = a => WR === "npx" ? ["wrangler", ...a] : a, env = Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"});
const wr = spawn(WR, wargs(["dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", DIR, "--test-scheduled"]), {stdio: ["ignore", "pipe", "pipe"], env, detached: true});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { const r = await fetch(U + "api/config"); if (r.ok) break; } catch (e) {} await wait(1000); }
const sql = cmd => execFileSync(WR, wargs(["d1", "execute", "sapa-test", "--local", "--persist-to", DIR, "-c", "tests/wrangler.test.toml", "--json", "--command", cmd]), {encoding: "utf8", env}), rows = cmd => JSON.parse(sql(cmd))[0].results;
const D = 864e5, now = Date.now(), T = n => { const d = new Date(now + n * D); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, 0) + "-" + String(d.getDate()).padStart(2, 0); };
const b = {u: now - 1e6, d: "dev-x", by: "p1"}, X = `<img src=x onerror="window.__x=1">`, recs = [{...b, id: "p1", c: "person", name: "Ana", created: 1},
  {...b, id: "d1", c: "dog", name: "Argo", breed: "Haski", birth: now - 900 * D, group: "spic", size: "l", sex: "m", goals: [], created: 1, vetId: "vc", chip: "000111222333444", allergies: "Piletina " + X, owner: "Vlasnica Probna 000 555", conditions: ""},
  {...b, id: "vc", c: "vetc", name: "Ambulanta Proba", email: "proba@ambulanta.test"},
  {...b, id: "v1", c: "vet", dog: "d1", kind: "vaccine", title: "Bjesnoća", date: T(-400), due: T(-35)}, {...b, id: "v2", c: "vet", dog: "d1", kind: "visit", title: "Pregled", date: T(-5), vetId: "vc", why: "Šepa", done: "Rendgen", dx: "Istegnuće", advice: "Mirovanje", cost: 45.5},
  {...b, id: "v3", c: "vet", dog: "d1", kind: "med", title: "Lijek Proba", date: T(-5), due: T(5)}, {...b, id: "w1", c: "weight", dog: "d1", at: now - 60 * D, kg: 26}, {...b, id: "w2", c: "weight", dog: "d1", at: now - D, kg: 27.4},
  {...b, id: "m1", c: "mood", dog: "d1", day: T(-1), mood: 3, tags: [], note: "Privatna bilješka"}];
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, locale: "hr-HR", serviceWorkers: "block", deviceScaleFactor: 2});
  await ctx.addInitScript(() => { localStorage.setItem("sapa.lang", "hr"); localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); localStorage.setItem("sapa.dog", '"d1"'); localStorage.setItem("sapa.tour", '{"seen":true}'); });
  const pg = await ctx.newPage(), sent = []; pg.on("pageerror", e => errs.push("pageerror: " + e.message)); pg.on("request", r => sent.push(r.url() + " " + (r.postData() || "")));
  await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP); await pg.evaluate(rs => window.CORE.merge(rs), recs); await pg.waitForTimeout(300);
  /* prilozi: slika nalaza, račun i prevelik PDF */
  await pg.evaluate(async () => { const ui = await import("/js/ui.js"), C = window.CORE, c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#357"; g.fillRect(0, 0, 300, 200); const img = await new Promise(r => c.toBlob(r, "image/jpeg"));
    const a = await ui.addMedia(new File([img], "a.jpg", {type: "image/jpeg"})), p = await ui.addMedia(new File(["%PDF-1.4\n%%EOF"], "r.pdf", {type: "application/pdf"})), big = await ui.addMedia(new File([new Uint8Array(1600000)], "b.pdf", {type: "application/pdf"})); C.save(Object.assign({}, C.get("v2"), {media: [a.id, p.id, big.id], inv: [p.id]})); });
  const share = async () => { await pg.goto(U + "#karta"); await pg.waitForTimeout(250); await pg.click("#kVet"); await pg.waitForSelector("#vsGo"); }, mail = () => pg.getAttribute("[data-vsmail]", "href"), urlOf = async () => decodeURIComponent(await mail()).match(/https?:\/\/\S+\/vet#\S+/)[0];
  const make = async () => { await pg.click("#vsGo"); await pg.waitForSelector("#vsQr svg", {timeout: 15000}); return urlOf(); };
  await share(); ok(!(await pg.isChecked('[data-vsp="owner"]')) && !(await pg.isChecked('[data-vsp="mood"]')) && await pg.isChecked('[data-vsp="visits"]') && await pg.locator("[data-vsf]").count() === 3 && !(await pg.locator("[data-vsf]:checked").count()), "vlasnik, dnevnik i prilozi nisu unaprijed označeni");
  ok(await pg.locator("[data-vsf]:disabled").count() === 1 && /Račun/.test(await pg.innerText("label:has([data-vsf]) >> nth=2")), "prevelik prilog se ne može odabrati, račun je označen i zadnji");
  if (SHOTS) await pg.screenshot({path: SHOTS + "/uvid-odabir.png"});
  await pg.locator("[data-vsf]").first().check(); await pg.locator("[data-vsf]").nth(2).check(); sent.length = 0; const url = await make(), key = url.split(".").pop(), id = url.match(/#([^.]+)/)[1];
  ok(/#[\w-]{24}\.[\w-]{43}$/.test(url) && /mailto:proba@ambulanta\.test/.test(await mail()), "poveznica s ključem iza #, e-mail veterinaru");
  /* PURE_BARCODE: ZXing (JS) na oko 7 % ispravnih kodova ne nađe položaj koda na slici, a ovdje se provjerava sadržaj */
  const png = (await pg.locator("#vsQr").screenshot()).toString("base64"), qr = await pg.evaluate(async x => { const Z = window.ZXing, im = await createImageBitmap(await (await fetch("data:image/png;base64," + x)).blob()), c = Object.assign(document.createElement("canvas"), {width: im.width, height: im.height}); c.getContext("2d").drawImage(im, 0, 0);
    try { return new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c))), new Map([[Z.DecodeHintType.PURE_BARCODE, true]])).getText(); } catch (e) { return "" + e; } }, png); ok(qr === url, "QR kod se očita i vodi na istu adresu");
  if (SHOTS) { await pg.evaluate(() => { document.querySelector("#toasts").innerHTML = ""; }); await pg.screenshot({path: SHOTS + "/uvid-qr.png"}); }
  ok(!sent.some(x => x.includes(key) || /Piletina|Istegnu|Argo/.test(x)), "ni ključ ni sadržaj ne idu poslužitelju");
  const db = rows("SELECT id, n, oh, exp, opened, hex(data) h FROM vetview ORDER BY n"), raw = Buffer.concat(db.map(r => Buffer.from(r.h, "hex"))).toString("latin1"); ok(db.length === 3 && !/Argo|Piletina|%PDF|JFIF/.test(raw) && db.every(r => Math.abs(r.exp - now - D) < 3 * 60000 && r.exp === db[0].exp), "baza: samo šifrirani dijelovi, rok 24 sata");

  /* veterinar: drugi preglednik, bez prijave */
  const vc = await browser.newContext({viewport: {width: 1200, height: 900}, locale: "hr-HR"}), v = await vc.newPage(), vreq = []; v.on("pageerror", e => errs.push("veterinar: " + e.message)); v.on("console", m => m.type() === "error" && !/status of 404/.test(m.text()) && errs.push("veterinar konzola: " + m.text())); v.on("request", r => vreq.push(r.url() + " " + (r.headers().referer || "")));
  await v.goto(url); await v.waitForSelector(".files img"); await v.waitForSelector('a.pdf[href^="blob:"]'); const tx = await v.innerText("body");
  ok(/Argo/.test(tx) && /Piletina/.test(tx) && /Istekao rok: Bjesnoća/.test(tx) && /Nalaz\s+Istegnuće/.test(tx) && /Lijek Proba/.test(tx) && /27,4 kg/.test(tx) && /000111222333444/.test(tx), "veterinar vidi upozorenja, posjet, lijek, težinu i čip");
  ok(!/Vlasnica|Privatna|45[.,]5/.test(tx), "neodabrano (vlasnik, dnevnik) i iznos računa nisu na karti"); ok(!(await v.evaluate(() => window.__x)) && /<img src=x/.test(tx), "upisani HTML je samo tekst");
  ok(!vreq.some(x => x.includes(key)) && !(await v.evaluate(() => localStorage.length)), "ključ ne ide na mrežu, ništa se ne sprema"); if (SHOTS) await v.screenshot({path: SHOTS + "/uvid-veterinar.png", fullPage: true});
  await v.click('[data-l="en"]'); ok(/Findings\s+Istegnuće/.test(await v.innerText("body")) && /Overdue/.test(await v.innerText("body")), "engleski jednim dodirom");
  await v.setViewportSize({width: 360, height: 740}); ok(await v.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobitel: ništa ne izlazi izvan zaslona");
  await pg.waitForFunction(() => /otvorena u/.test((document.querySelector("#vsSt") || {}).textContent || ""), null, {timeout: 9000}); ok(true, "vlasnik vidi da je karta otvorena");

  /* tuđi ključ, prepisivanje, krivi zahtjevi */
  const A = U + "api/vetview/" + id, bad = {authorization: "Bearer " + "a".repeat(43)};
  ok((await fetch(A, {method: "DELETE", headers: bad})).status === 401 && (await fetch(A + "/0", {method: "PUT", headers: bad, body: new Uint8Array(40)})).status === 401 && (await fetch(A, {method: "DELETE"})).status === 401, "s poveznicom se karta ne može obrisati ni zamijeniti");
  ok((await fetch(A + "/9")).status === 400 && (await fetch(U + "api/vetview/kratko/0")).status === 400 && (await fetch(U + "api/vetview/" + "b".repeat(24) + "/0", {method: "PUT", headers: bad, body: new Uint8Array(1500001)})).status === 413, "krivi i preveliki zahtjevi odbijeni");
  const h = await fetch(U + "vet"); ok(h.ok && /no-referrer/.test(h.headers.get("referrer-policy") || "") && /noindex/.test(h.headers.get("x-robots-tag") || ""), "stranica nije za tražilice i ne šalje adresu dalje");

  /* prekid */
  await pg.click("#vsEnd"); await pg.click("[data-ok]"); await pg.waitForTimeout(500); ok(!rows("SELECT id FROM vetview").length, "prekid odmah briše sve dijelove"); await v.reload(); await v.waitForTimeout(500); ok(/Pristup je završio/.test(await v.innerText("body")), "poveznica nakon prekida ne radi");
  await v.goto(U + "vet"); await v.waitForTimeout(300); ok(/nije potpuna/.test(await v.innerText("body")), "nepotpuna poveznica: jasna poruka");

  /* istek i čišćenje */
  await share(); await pg.uncheck('[data-vsp="warn"]'); const u2 = await make(); await v.goto("about:blank"); await v.goto(u2); await v.waitForSelector("h1"); ok(!/Piletina/.test(await v.innerText("body")), "isključeni dio nije na karti");
  sql(`UPDATE vetview SET exp = ${Date.now() - 1000}`); ok((await fetch(U + "api/vetview/" + u2.match(/#([^.]+)/)[1] + "/0")).status === 404, "istekla karta se ne može pročitati"); await fetch(U + "__scheduled?cron=*"); await wait(500); ok(!rows("SELECT id FROM vetview").length, "istekla karta se briše");
} catch (e) { errs.push("iznimka: " + e.message.slice(0, 600)); console.error(log.slice(-1500)); }
await browser.close(); try { process.kill(-wr.pid); } catch (e) {} fs.rmSync(DIR, {recursive: true, force: true});
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Uvid za veterinara OK"); process.exit(0);
