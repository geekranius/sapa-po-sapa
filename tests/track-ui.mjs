// Test sučelja praćenja (CI): lokalni Worker + D1 (wrangler dev) + Playwright, na hrvatskom i engleskom.
// Dodaj uređaj (Traccar/OsmAnd) → pošalji lokacije → kartica i karta → zona → izlazak iz zone (obavijest) → povijest → poveznica za potragu (p.html).
import { spawn } from "node:child_process"; import { chromium } from "playwright"; import fs from "node:fs";
const PORT = 8792, U = `http://localhost:${PORT}/`, errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.rmSync("tmp-ui", {recursive: true, force: true});
const wr = spawn("npx", ["wrangler", "dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", "tmp-ui"], {stdio: ["ignore", "pipe", "pipe"], env: Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"})});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { const r = await fetch(U + "api/track/vapid"); if (r.ok) break; } catch (e) {} await wait(1000); }
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  for (const lang of ["hr", "en"]) {
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
    // karta: OSM pločice se u testu ne dohvaćaju (bez interneta), vrati prazan PNG
    await ctx.route("https://tile.openstreetmap.org/**", r => r.fulfill({status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64")}));
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    const T = (hr, en) => lang === "en" ? en : hr;
    await pg.goto(U); await pg.waitForTimeout(800);
    await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Rex");
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
    await pg.goto(U + "#pracenje"); await pg.waitForTimeout(600);
    ok(await pg.locator("[data-addkind=traccar]").count() === 1, `[${lang}] prazno stanje nudi uređaje`);
    await pg.click("[data-addkind=traccar]"); await pg.waitForTimeout(1500);
    const url = await pg.inputValue("#dUrl").catch(() => "");
    ok(/\/api\/track\/osmand\?id=/.test(url), `[${lang}] uređaj dodan, URL za slanje: ${url.slice(0, 60)}…`);
    await pg.click("#sheetBack"); await pg.waitForTimeout(400);
    // zona (krug oko doma) preko API-ja zapisa (crtanje na karti testira se ručno), zatim slanje lokacija
    const id = new URL(url).searchParams.get("id"), now = Date.now();
    const send = (lat, lon, t, batt) => fetch(`${U}api/track/osmand?id=${id}&lat=${lat}&lon=${lon}&timestamp=${Math.round(t / 1000)}&accuracy=8&batt=${batt}`, {method: "POST"});
    await pg.click("[data-ttab=zones]"); await pg.waitForTimeout(500);
    await pg.click("#zCircle"); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const m = document.querySelector("#trkMap"); const b = m.getBoundingClientRect(); m.dispatchEvent(new MouseEvent("click", {bubbles: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2})); });
    await pg.fill("#zName", T("Dom", "Home")); await pg.fill("#zR", "200"); await pg.dispatchEvent("#zR", "input");
    await pg.click("#zSave"); await pg.waitForTimeout(1200);
    const fence = await pg.evaluate(() => window.CORE.list("tracker")[0].fences[0]);
    ok(fence && fence.kind === "circle" && fence.r === 200, `[${lang}] zona spremljena (${fence && fence.name}, ${fence && fence.r} m)`);
    // lokacije: unutra, pa daleko vani (izlazak iz zone → obavijest)
    const c = {lat: fence.lat, lon: fence.lon};
    for (let i = 0; i < 4; i++) await send(c.lat + i * 0.0002, c.lon, now - 600000 + i * 60000, 80);
    await send(c.lat + 0.01, c.lon + 0.01, now - 30000, 79);
    await pg.click("[data-ttab=live]"); await pg.waitForTimeout(300); await pg.click("#tRefresh"); await pg.waitForTimeout(1500);
    const card = await pg.textContent("#trkCards");
    ok(/79 %/.test(card) && (lang === "en" ? /ago|just now/.test(card) : /prije|upravo/.test(card)), `[${lang}] kartica uređaja: ${card.replace(/\s+/g, " ").trim().slice(0, 80)}`);
    const live = await pg.textContent("#trkLive");
    ok(lang === "en" ? /left the zone/.test(live) : /izašao iz zone/.test(live), `[${lang}] obavijest o izlasku iz zone na jeziku uređaja`);
    ok(await pg.locator(".leaflet-marker-icon").count() >= 1, `[${lang}] pas na karti`);
    // povijest
    await pg.click("[data-ttab=hist]"); await pg.waitForTimeout(1500);
    const hist = await pg.textContent("#hOut");
    ok(lang === "en" ? /travelled/.test(hist) : /prijeđeno/.test(hist), `[${lang}] povijest dana sa statistikom`);
    // pravila i obavijesti
    await pg.click("[data-ttab=alerts]"); await pg.waitForTimeout(500); await pg.click("#aSave"); await pg.waitForTimeout(600);
    // pas se izgubio: poveznica za pomagače
    await pg.click("#lostBtn"); await pg.waitForTimeout(400); await pg.click("#lMake"); await pg.waitForTimeout(1200);
    const share = await pg.inputValue("#lUrl").catch(() => "");
    ok(/\/p\.html#/.test(share), `[${lang}] poveznica za potragu`);
    const p2 = await ctx.newPage(); await p2.goto(share); await p2.waitForTimeout(1500);
    const bar = await p2.textContent("#bar");
    ok(/Rex/.test(bar) && (lang === "en" ? /LOST DOG/.test(bar) : /IZGUBLJEN PAS/.test(bar)), `[${lang}] javna stranica za pomagače`);
    await p2.close();
    // Google Find Hub: bez javnog API-ja; poveznica „Podijeli lokaciju predmeta” za ukućane i pomagače
    await pg.click("#sheetBack"); await pg.waitForTimeout(300);
    await pg.click("[data-ttab=dev]"); await pg.waitForTimeout(400); await pg.click("#trkPane [data-addkind=findhub]"); await pg.waitForTimeout(1500);
    const fh = await pg.evaluate(() => window.CORE.list("tracker").find(r => r.kind === "findhub"));
    ok(fh && await pg.locator(`#sheet a[href*="android/find"]`).count() >= 1 && await pg.locator(`#fhLink_${fh.id}`).count() === 1, `[${lang}] Find Hub: gumb „Otvori Find Hub” i polje za poveznicu`);
    ok(await pg.locator("#sheet details #dUrl").count() === 1, `[${lang}] Find Hub: prosljeđivanje (FindHub Guard) samo kao napredna mogućnost`);
    await pg.fill(`#fhLink_${fh.id}`, "https://example.com/lazno"); await pg.click("#sheet [data-fhsave]"); await pg.waitForTimeout(300);
    ok(!(await pg.evaluate(id => window.CORE.get(id).fhLink, fh.id)), `[${lang}] Find Hub: tuđa poveznica se ne sprema`);
    const FH = "https://www.google.com/android/find/shared/test-abc";
    await pg.fill(`#fhLink_${fh.id}`, FH); await pg.click("#sheet [data-fhsave]"); await pg.waitForTimeout(400);
    ok((await pg.evaluate(id => window.CORE.get(id).fhLink, fh.id)) === FH && await pg.locator(`#sheet a[href="${FH}"]`).count() === 1, `[${lang}] Find Hub: poveznica spremljena (vrijedi 7 dana)`);
    // cijela poruka „Share ownership” s nove adrese findhub.app.google: poveznica se izvuče, prepozna se suvlasništvo (24 h)
    await pg.click("#sheet [data-fhclear]"); await pg.waitForTimeout(300);
    await pg.fill(`#fhLink_${fh.id}`, "I want to share Argo with you in Find Hub  Argo 📍  https://findhub.app.google/primjer123"); await pg.click("#sheet [data-fhsave]"); await pg.waitForTimeout(400);
    const own = await pg.evaluate(id => window.CORE.get(id), fh.id);
    ok(own.fhLink === "https://findhub.app.google/primjer123" && own.fhKind === "own" && /24 h/.test(await pg.locator("#sheet .fhbox").innerText()), `[${lang}] Find Hub: poruka „Share ownership” (findhub.app.google) → pozivnica za suvlasništvo, 24 h`);
    await pg.click("#sheet [data-fhclear]"); await pg.waitForTimeout(300);
    await pg.fill(`#fhLink_${fh.id}`, FH); await pg.click("#sheet [data-fhsave]"); await pg.waitForTimeout(400);
    await pg.click("#sheetBack"); await pg.waitForTimeout(400);
    ok((await pg.textContent("#trkCards")).includes(T("poveznica dijeljena", "link shared")), `[${lang}] Find Hub: kartica pokazuje dijeljenu poveznicu`);
    await pg.click("#lostBtn"); await pg.waitForTimeout(400);
    ok(await pg.locator(`#sheet a[href="${FH}"]`).count() === 1, `[${lang}] Find Hub: poveznica u „Pas se izgubio”`);
    ok(await pg.locator("#lMake").count() === 1 && await pg.locator("#sheet .fhbox [data-lost]").count() + await pg.locator("#sheet .fhbox[data-lost]").count() === 1, `[${lang}] Find Hub: potraga nudi i poveznicu uživo i Find Hub`);
    await pg.click("#sheetBack"); await pg.waitForTimeout(300);
    // „Zalijepi iz Find Huba”: jedan dodir; gola poveznica pita što je podijeljeno
    const openFh = async () => { await pg.click("[data-ttab=dev]"); await pg.waitForTimeout(300); await pg.click(`#trkPane [data-trk="${fh.id}"]`); await pg.waitForTimeout(300); };
    const clip = v => pg.evaluate(v => { Object.defineProperty(navigator, "clipboard", {configurable: true, value: {readText: async () => v, writeText: async () => {}}}); }, v);
    const rec = () => pg.evaluate(id => window.CORE.get(id), fh.id);
    await openFh(); await pg.click("#sheet [data-fhclear]"); await pg.waitForTimeout(200);
    await clip("https://findhub.app.google/gola"); await pg.click("#sheet [data-fhpaste]"); await pg.waitForTimeout(200);
    ok(!(await rec()).fhLink && await pg.locator("#sheet [data-fhkinds]").isVisible(), `[${lang}] Find Hub: gola poveznica pita vrstu`);
    await clip("I want to share Rex with you in Find Hub https://findhub.app.google/poziv"); await pg.click("#sheet [data-fhpaste]"); await pg.waitForTimeout(300);
    ok((await rec()).fhKind === "own", `[${lang}] Find Hub: lijepljenje jednim dodirom sprema pozivnicu`);
    await pg.click("#sheetBack"); await pg.waitForTimeout(300); await pg.click("#lostBtn"); await pg.waitForTimeout(300);
    ok(await pg.locator("#sheet [data-lost] [data-fhpaste]").count() === 1, `[${lang}] Find Hub: pozivnica ne zauzima mjesto karte u potrazi`);
    await pg.click("#sheetBack"); await pg.waitForTimeout(300);
    // Find Hub → Podijeli → Paw to Paw (share_target)
    await pg.goto(U + "?text=" + encodeURIComponent("Item location for Rex https://findhub.app.google/karta") + "#danas"); await pg.waitForSelector("#fhrSave");
    ok(await pg.inputValue("#fhrTo").then(v => v.endsWith("|" + fh.id)) && await pg.locator('input[name="fhrK"][value="loc"]').isChecked() && !/text=/.test(pg.url()), `[${lang}] Find Hub: dijeljenje u aplikaciju prepozna oznaku i vrstu`);
    await pg.click("#fhrSave"); await pg.waitForTimeout(500);
    ok((await rec()).fhLink === "https://findhub.app.google/karta" && (await rec()).fhKind === "loc" && await pg.evaluate(() => window.CORE.list("tracker").filter(r => r.kind === "findhub").length) === 1, `[${lang}] Find Hub: podijeljena poveznica spremljena na postojeću oznaku`);
    // FindHub Guard: kod → uparivanje → odabir se sam otvori, pas predložen po imenu, ručna oznaka se preuzme → odspajanje
    await pg.goto(U + "#pracenje"); await pg.waitForTimeout(800); await pg.click("[data-ttab=dev]"); await pg.waitForTimeout(300);
    await pg.click("#trkPane #fhConnect"); await pg.waitForSelector("#fhCode");
    const post = (path, body, tok) => fetch(`${U}api/track/findhub/${path}`, {method: "POST", headers: Object.assign({"content-type": "application/json"}, tok ? {authorization: "Bearer " + tok} : {}), body: JSON.stringify(body)}).then(r => r.json());
    const btok = (await post("pair", {code: (await pg.textContent("#fhCode")).trim(), name: "Test"})).token;
    await post("devices", {tags: [{id: "t-" + lang, name: "Rex tag"}, {id: "k-" + lang, name: "Bike"}]}, btok);
    await pg.waitForSelector("#fhTagList", {timeout: 20000});
    ok(await pg.locator("#fhTagList [data-fhsel]:checked").count() === 1 && await pg.locator(`[data-tag="t-${lang}"] [data-fhsel]`).isChecked(), `[${lang}] FindHub Guard: odabir se sam otvori, tag psa predložen`);
    await pg.click("#fhTagSave"); await pg.waitForTimeout(1500);
    const br = await rec();
    ok(br && br.bridge && br.bridge.tag === "t-" + lang && await pg.evaluate(() => window.CORE.list("tracker").filter(r => r.kind === "findhub").length) === 1, `[${lang}] FindHub Guard: ručno dodana oznaka preuzeta, bez duplog uređaja`);
    const st = await fetch(`${U}api/track/findhub/ingest`, {method: "POST", headers: {"content-type": "application/json", authorization: "Bearer " + btok}, body: JSON.stringify({fixes: [{tag: "t-" + lang, lat: 45.8, lon: 15.97, t: Date.now() - 5000, acc: 20}]})}).then(r => r.json());
    ok(st.stored === 1, `[${lang}] FindHub Guard: lokacija stiže na uređaj psa`);
    await pg.click("#fhOff"); await pg.click(".lightbox [data-ok]"); await pg.waitForTimeout(900);
    ok(await pg.evaluate(() => !window.CORE.get("fh_bridge")) && !!(await rec()), `[${lang}] FindHub Guard: odspojen, uređaj ostaje`);
    // Meshtastic: zaseban program (/mesh/, GPL) u iframeu, s aplikacijom razgovara porukama
    await pg.click("[data-ttab=dev]"); await pg.waitForTimeout(400); await pg.click("#trkPane [data-addkind=mesh]"); await pg.waitForTimeout(1500);
    await pg.click("#meshStart"); await pg.waitForSelector("#meshBox iframe.meshframe");
    const mf = pg.frameLocator("#meshBox iframe.meshframe");
    await pg.waitForTimeout(1200);
    const mtxt = await mf.locator("#app").innerText();
    ok(lang === "en" ? /Your device|Bluetooth or a USB/.test(mtxt) : /Tvoj uređaj|Bluetootha ili USB/.test(mtxt), `[${lang}] Meshtastic konektor u iframeu na jeziku aplikacije`);
    ok(!(await pg.evaluate(() => [...document.scripts].some(s => /vendor\/meshtastic|mesh\.js/.test(s.src)))) && !(await pg.evaluate(() => performance.getEntriesByType("resource").some(e => /\/mesh\/(mesh|vendor)/.test(e.name) && e.initiatorType !== "script"))), `[${lang}] GPL kod se ne učitava u aplikaciju`);
    const mid = await pg.evaluate(() => window.CORE.list("tracker").find(r => r.kind === "mesh").id);
    // rezultat postavljanja iz konektora (bez pravog uređaja): aplikacija sprema samo poznata polja
    const frm = await (await pg.$("#meshBox iframe.meshframe")).contentFrame();
    await frm.evaluate(() => parent.postMessage({src: "paw-mesh", type: "saved", mesh: {region: "EU_868", preset: "LONG_FAST", profile: "balanced", chName: "PasRex", psk: "AAAA", pin: "123456", canRing: true, dogNum: 1234567, ownerNum: 7654321, url: "https://meshtastic.org/e/#x", evil: "<img>"}}, location.origin));
    await pg.waitForTimeout(400);
    const mesh = await pg.evaluate(id => window.CORE.get(id).mesh, mid);
    ok(mesh && mesh.dogNum === 1234567 && mesh.canRing === true && !("evil" in mesh) && await pg.locator("#meshBox iframe").count() === 1, `[${lang}] Meshtastic: rezultat postavljanja spremljen`);
    await frm.evaluate(() => parent.postMessage({src: "paw-mesh", type: "done", live: false}, location.origin)); await pg.waitForTimeout(300);
    ok((await pg.textContent("#meshBox")).includes("PasRex"), `[${lang}] Meshtastic: sažetak nakon postavljanja`);
    await pg.click("#sheetBack"); await pg.waitForTimeout(300); await pg.click("[data-ttab=live]"); await pg.waitForTimeout(500);
    await pg.click("#meshLiveOpen");
    const df = await (await pg.waitForSelector(".meshdock iframe.meshframe")).contentFrame();
    await df.waitForSelector("#app button, #app .warn", {timeout: 10000}).catch(() => {});
    await df.evaluate(() => { parent.postMessage({src: "paw-mesh", type: "battery", b: 64}, location.origin); parent.postMessage({src: "paw-mesh", type: "fix", fix: {lat: 45.8001, lon: 15.9701, t: Date.now(), acc: 6}}, location.origin); });
    await pg.waitForTimeout(1500);
    const cards = await pg.textContent("#trkCards");
    ok(await pg.locator(".meshdock").count() === 1 && /64 %/.test(cards), `[${lang}] Meshtastic uživo: traka na dnu, lokacija i baterija stižu porukom` + (/64 %/.test(cards) ? "" : ": " + cards.replace(/\s+/g, " ").slice(0, 200)));
    await pg.goto(U + "#danas"); await pg.waitForTimeout(1000);
    ok(await pg.locator(".meshdock").count() === 1, `[${lang}] traka ostaje otvorena izvan Praćenja`);
    await pg.click("#mdClose"); await pg.waitForTimeout(900);
    ok(await pg.locator(".meshdock").count() === 0, `[${lang}] traka se zatvara`);
    await pg.goto(U + "#pracenje"); await pg.waitForTimeout(800);
    // engleski: nijedan hrvatski tekst na ekranu praćenja
    if (lang === "en") {
      await pg.goto(U + "#pracenje"); await pg.waitForTimeout(1200);
      const miss = await pg.evaluate(() => [...(window.__i18nMissing || [])]);
      for (const tab of ["live", "hist", "zones", "alerts", "dev"]) { await pg.click(`[data-ttab=${tab}]`); await pg.waitForTimeout(700); }
      const txt = await pg.evaluate(() => document.querySelector("#main").innerText);
      const hr = (txt.match(/[^\n]*[čćžšđ„][^\n]*/gi) || []).filter(l => !/Šapa po šapa|Rex/.test(l));
      ok(!hr.length && !miss.length, "[en] praćenje bez hrvatskog teksta" + (hr.length ? ": " + hr.slice(0, 3).join(" | ") : "") + (miss.length ? " · " + miss.slice(0, 3).join(" | ") : ""));
    }
    await ctx.close();
  }
} catch (e) { errs.push(String(e.stack || e)); }
await browser.close(); wr.kill("SIGTERM"); fs.rmSync("tmp-ui", {recursive: true, force: true});
if (errs.length) { console.error("\n" + errs.join("\n")); if (/error/i.test(log)) console.error(log.split("\n").filter(l => /error/i.test(l)).slice(-10).join("\n")); process.exit(1); }
console.log("\nSučelje praćenja OK"); process.exit(0);
