// Mjesta za pse (CI): lokalni Worker + D1 (wrangler dev) + Playwright. Izmišljena mjesta, bez stvarnih sličica karte.
import { spawn, execFileSync } from "node:child_process"; import { chromium } from "playwright"; import fs from "node:fs";
import { filter, levelOf, isFenced, checkNew, countryAt, slotOf, fromRow, meters } from "../public/js/places-core.js";
const PORT = 8803, U = `http://localhost:${PORT}/`, DIR = "tmp-places", errs = [], SHOTS = process.env.SHOTS;
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); }, wait = ms => new Promise(r => setTimeout(r, ms));

/* pravila */
ok([0, 1, 1.4, 2.6, 5].map(a => levelOf({a, n: a ? 1 : 0})).join() === "0,1,1,3,5" && !levelOf(null), "prosjek → razina 1–5, bez ocjena 0");
ok(slotOf(8) === "m" && slotOf(11) === "d" && slotOf(18) === "e" && slotOf(2) === "e", "doba dana");
ok(isFenced({fenced: null}) === null && isFenced({fenced: null}, {f: [1, 0]}) === 1 && isFenced({fenced: 1}, {f: [0, 1]}) === 1 && isFenced({fenced: 1}, {f: [0, 2]}) === 0, "ograda: izvor, a korisnici je mogu ispraviti");
ok(countryAt(45.8, 16) === "hr" && !countryAt(48.2, 16.4) && Math.abs(meters(45, 16, 45.001, 16) - 111) < 2, "zemlja i udaljenost");
const good = {type: "park", name: "Park Proba", city: "Probograd", lat: 45.5, lon: 16.5, fenced: 1};
ok(checkNew(good).ok && ["type", "name", "city", "where"].every((k, i) => checkNew([{...good, type: "x"}, {...good, name: "a"}, {...good, city: ""}, {...good, lat: null}][i]).error === k) && ["zovi 000 111 2222", "a@b.test", "https://x.test"].every(note => checkNew({...good, note}).error === "private"), "provjera novog mjesta, bez osobnih podataka");

/* stvarni popis */
{ const j = JSON.parse(fs.readFileSync("public/data/places-hr.json", "utf8")), l = j.list.map(fromRow), ids = new Set(l.map(p => p.id));
  ok(l.filter(p => p.type === "park").length >= 100 && l.filter(p => p.type === "vet").length >= 100 && l.filter(p => p.type === "walk").length >= 15, `popis: ${l.length} mjesta`);
  ok(ids.size === l.length && l.every(p => /^[a-tv-z][a-z0-9-]{1,31}$/.test(p.id) && p.name && p.city && countryAt(p.lat, p.lon) === "hr" && [0, 1, null].includes(p.fenced) && !p.hr === !p.en), "popis: jedinstveni id-evi, točke u Hrvatskoj, opisi na oba jezika"); }

if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true}); fs.rmSync(DIR, {recursive: true, force: true});
const WR = "node_modules/.bin/wrangler", env = Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"});
const wr = spawn(WR, ["dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", DIR], {stdio: ["ignore", "pipe", "pipe"], env, detached: true}); let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { if ((await fetch(U + "api/config")).ok) break; } catch (e) {} await wait(1000); }
const rows = cmd => JSON.parse(execFileSync(WR, ["d1", "execute", "sapa-test", "--local", "--persist-to", DIR, "-c", "tests/wrangler.test.toml", "--json", "--command", cmd], {encoding: "utf8", env}))[0].results;
const K = c => c.repeat(40), call = async (m, p, k, body, h = {}) => { const r = await fetch(U + "api/places" + p, {method: m, headers: {...(k ? {"x-place-key": k} : {}), ...h}, body: body ? JSON.stringify(body) : undefined}); return {s: r.status, j: await r.json().catch(() => null)}; };
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  /* poslužitelj */
  ok((await call("POST", "", "", good)).s === 401 && (await call("POST", "", K("a"), {...good, note: "a@b.test"})).s === 400, "bez ključa i s osobnim podacima ne može");
  const a = await call("POST", "", K("a"), good), id = a.j.id; ok(a.s === 200 && /^u[0-9a-f]{12}$/.test(id), "novo mjesto");
  ok((await call("POST", "", K("b"), {...good, name: "Isti park", lat: 45.5001})).s === 409, "isto mjesto se ne dodaje dvaput");
  for (const [k, slot, level] of [["a", "m", 1], ["b", "m", 2], ["a", "e", 5], ["a", "e", 4]]) await call("PUT", `/${id}/vote`, K(k), {slot, level});
  let g = (await call("GET", "?cc=hr")).j; ok(g.places.length === 1 && g.stat[id].n === 3 && g.stat[id].a === 2.33 && g.stat[id].s.m[0] === 1.5 && g.stat[id].s.e[0] === 4, "prosjek, po dobu dana; ponovna ocjena mijenja staru");
  ok(!/who|aaaa/.test(JSON.stringify(g)) && !JSON.stringify(rows("SELECT who FROM place_vote")).includes("aaaa"), "ključ uređaja se ne vidi i ne sprema");
  ok((await call("PUT", `/${id}/vote`, K("a"), {slot: "m", level: 9})).s === 400 && (await call("PUT", "/u000000000000/vote", K("a"), {slot: "m", level: 2})).s === 404 && (await call("DELETE", "/" + id, K("b"))).s === 403, "krive ocjene i tuđe brisanje odbijeni");
  for (const k of "bcd") await call("PUT", `/${id}/gone`, K(k), {v: true}); ok(!(await call("GET", "?cc=hr")).j.places.length, "tri prijave skrivaju mjesto");
  ok((await call("GET", "/admin")).s === 401 && (await call("PUT", "/admin/" + id, "", null, {authorization: "Bearer adm_test"})).s === 200 && (await call("GET", "?cc=hr")).j.places.length === 1, "administrator ga vraća");
  await call("POST", "/forget", K("a")); ok((await call("GET", "?cc=hr")).j.stat[id].n === 1 && (await call("DELETE", "/" + id, K("a"))).s === 403, "brisanje vlastitih ocjena");
  ok((await call("DELETE", "/admin/" + id, "", null, {authorization: "Bearer adm_test"})).s === 200 && !rows("SELECT pid FROM place_vote").length, "administrator briše sve o mjestu");

  /* slike: EXIF se briše, javne tek nakon odobrenja */
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 12]), Buffer.from("Exif\0\0TAJN"), Buffer.from([0xff, 0xdb, 0, 67]), Buffer.alloc(65, 1), Buffer.from([0xff, 0xda, 0, 3, 1]), Buffer.alloc(80, 7), Buffer.from([0xff, 0xd9])]), up = (b, k = K("a")) => fetch(U + "api/places/w1/photo", {method: "POST", headers: {"x-place-key": k, "content-type": "image/jpeg"}, body: b}), P = id => fetch(U + "api/places/photo/" + id, {}), ADM = {authorization: "Bearer adm_test"};
  const u1 = await (await up(jpg)).json(); ok(u1.ok && (await P(u1.id)).status === 404 && !((await call("GET", "?cc=hr")).j.stat.w1 || {}).ph, "slika čeka odobrenje i nije javna");
  ok((await up(Buffer.from("<html>".repeat(40)))).status === 400 && (await up(Buffer.alloc(400001))).status === 413, "samo ispravan JPEG do granice veličine");
  await call("PUT", "/admin/photo/" + u1.id, "", null, ADM); const pub = await P(u1.id), bin = Buffer.from(await pub.arrayBuffer()).toString("latin1"); ok(pub.status === 200 && pub.headers.get("content-type") === "image/jpeg" && !/TAJN|Exif/.test(bin) && (await call("GET", "?cc=hr")).j.stat.w1.ph[0] === u1.id, "odobrena slika je javna, bez skrivenih podataka");
  await call("DELETE", "/admin/photo/" + u1.id, "", null, ADM); ok((await P(u1.id)).status === 404, "administrator briše sliku");
  /* javna stranica za tražilice */
  const html = async p => { const r = await fetch(U + p); return {s: r.status, t: await r.text()}; }, evil = (await call("POST", "", K("e"), {...good, type: "shop", name: "Trgovina Zeta", city: "Zetagrad", note: "Opis \" & 'x'", web: "zeta.test", phone: "000 111 222"})).j.id;
  const real = JSON.parse(fs.readFileSync("public/data/places-hr.json", "utf8")).list[0], home = await html("mjesta"), one = await html("places/m/" + (real || [])[0]), nu = await html("mjesta/m/" + evil);
  ok(home.s === 200 && /<title>Karta mjesta za pse/.test(home.t) && !/Zetagrad/.test(home.t) && /hreflang="en"/.test(home.t) && one.s === 200 && /application\/ld\+json/.test(one.t) && /<html lang="en"/.test(one.t), "naslov, sadržaj i podaci za tražilice");
  ok(nu.s === 200 && /noindex/.test(nu.t) && /Opis &quot; &amp;/.test(nu.t) && (await html("mjesta/nema-ga")).s === 404, "nepotvrđeno mjesto nije za tražilice, tekst je siguran");
  await call("PUT", "/admin/" + evil, "", null, ADM); ok(!/noindex/.test((await html("mjesta/m/" + evil)).t) && /Zetagrad/.test((await html("mjesta/zetagrad")).t) && (await html("mjesta-sitemap.xml")).t.includes("/places/m/" + evil), "nakon potvrde ulazi u grad i sitemap"); await call("DELETE", "/admin/" + evil, "", null, ADM);

  /* aplikacija */
  const LIST = {cc: "hr", date: "2026-12-26", list: [["w1", "park", "Park Alfa", "Probograd", 45.8, 16, 1, "osm", "", "", ""], ["w2", "park", "Park Beta", "Đurđin Grad", 45.9, 16.2, null, "osm", "", "", ""], ["c-x", "walk", "Šuma Gama", "Probograd", 45.7, 15.9, null, "osm", "https://pravila.test/", "Pas na povodcu.", "Dogs on a lead."], ["w3", "beach", "Plaža Delta", "Izmišljeno", 44.1, 15.2, null, "osm", "", "", ""]]};
  const open = async lang => { const ctx = await browser.newContext({viewport: {width: 390, height: 844}, locale: lang === "en" ? "en-GB" : "hr-HR", serviceWorkers: "block", deviceScaleFactor: SHOTS ? 2 : 1, geolocation: {latitude: 44.1, longitude: 15.21}, permissions: ["geolocation"]});
    await ctx.addInitScript(l => { localStorage.setItem("sapa.lang", l); localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); localStorage.setItem("sapa.dog", '"d1"'); localStorage.setItem("sapa.tour", '{"seen":true}'); }, lang);
    const pg = await ctx.newPage(); pg.sent = []; pg.on("pageerror", e => errs.push("pageerror: " + e.message)); pg.on("request", r => pg.sent.push(r.method() + " " + r.url() + " " + (r.postData() || "")));
    await pg.route("https://tile.openstreetmap.org/**", r => r.fulfill({contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e8efe0" stroke="#cdd8c0"/></svg>'})); await pg.route("**/data/places-hr.json", r => r.fulfill({json: LIST}));
    await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP); await pg.evaluate(() => { const b = {u: 1e12, d: "dev-x", by: "p1"}; window.CORE.merge([{...b, id: "p1", c: "person", name: "Ana", created: 1}, {...b, id: "d1", c: "dog", name: "Argo", breed: "Haski", birth: Date.now() - 9e10, group: "spic", size: "l", sex: "m", goals: [], created: 1}]); }); await wait(300);
    await pg.goto(U + "#mjesta"); await pg.waitForSelector("[data-place]"); await pg.waitForSelector("#plMap path.leaflet-interactive"); return pg; };
  const pg = await open("hr"), names = () => pg.locator("#plOut [data-place] [translate=no]:first-child").evaluateAll(e => e.map(x => x.textContent).filter(x => /Park|Šuma|Plaža/.test(x))), shot = async n => { if (SHOTS) { await pg.evaluate(() => { document.querySelector("#toasts").innerHTML = ""; }); await wait(400); await pg.screenshot({path: `${SHOTS}/${n}.png`}); } };
  for (const w of [320, 390]) { await pg.setViewportSize({width: w, height: 844}); ok(await pg.locator('#nav a[href="#mjesta"][aria-current]').innerText() === "Mapa" && await pg.evaluate(() => [...document.querySelectorAll("#nav span")].every(s => s.getBoundingClientRect().width <= s.parentElement.getBoundingClientRect().width) && document.documentElement.scrollWidth <= innerWidth), `tab „Mapa” u donjoj traci stane na ${w} px`); }
  ok((await names()).length === 4 && await pg.locator("#plMap path.leaflet-interactive").count() === 4 && /OpenStreetMap/.test(await pg.innerText("#plMap")), "popis i karta s izvorom"); await shot("mjesta");
  await pg.click('[data-plt="park"]'); ok((await names()).join() === "Park Beta,Park Alfa" || (await names()).join() === "Park Alfa,Park Beta", "samo parkovi"); await pg.click("[data-plf]"); ok((await names()).join() === "Park Alfa", "samo ograđeno: neprovjereno se ne računa"); await pg.click("[data-plf]"); await pg.click('[data-plt=""]');
  await pg.fill("#plQ", "durdin"); await wait(350); ok((await names()).join() === "Park Beta", "traženje bez kvačica"); await pg.fill("#plQ", ""); await wait(350);
  await pg.click("#plMe"); await wait(500); ok((await names())[0] === "Plaža Delta" && !pg.sent.some(x => /44\.1|15\.21/.test(x)), "blizu mene: po udaljenosti, lokacija se ne šalje");
  /* ocjena i filtar gužve */
  await pg.click('[data-place="w1"]'); ok(/Još nije ocijenjeno/.test(await pg.innerText("#sheet")), "bez ocjene to i piše"); await pg.click('[data-plv="4"]'); await pg.waitForFunction(() => /1 ocjena/.test(document.querySelector("#sheet").innerText)); ok(await pg.locator("#sheet .card .plb .g").first().isVisible() && await pg.locator("#sheet .card .row .plb i.g").count() === 2 && await pg.locator("#sheet .card .row .plb i.o").count() === 2 && !(await pg.locator("#sheet .card .row .plb i.r").count()), "4. razina: dvije zelene i dvije narančaste crtice"); await shot("ocjena");
  await pg.keyboard.press("Escape"); await wait(300); await pg.click('[data-pll="4"]'); ok((await names()).join() === "Park Alfa", "filtar: dosta gužve"); await pg.click('[data-pll="4"]'); await pg.click('[data-pll="1"]'); ok(!(await names()).length && /Nema mjesta/.test(await pg.innerText("#plOut")), "filtar bez rezultata objašnjava zašto"); await pg.click('[data-pll="0"]'); ok((await names()).length === 3, "više razina odjednom"); await pg.click('[data-pll="0"]'); await pg.click('[data-pll="1"]');
  /* novo mjesto */
  await pg.click("#plAdd"); await pg.waitForSelector("#plPick .leaflet-control-zoom"); await pg.fill("#plNa", "Park <b>Omega</b>"); await pg.fill("#plCi", "Novigrad Probni"); await pg.click("#plSend"); await wait(200); ok(!pg.sent.some(x => /^POST.*api\/places /.test(x)), "bez označene točke se ne šalje");
  await pg.locator("#plPick").scrollIntoViewIfNeeded(); await pg.click("#plHere"); await pg.waitForFunction(() => /označena/.test(document.querySelector("#plAt").textContent)); await pg.click('[data-plnf="1"]'); await pg.click('[data-plnl="2"]'); await shot("novo"); await pg.click("#plSend"); await pg.waitForFunction(() => !document.querySelector("#sheet").classList.contains("open")); await wait(400);
  ok(/Omega/.test(await pg.innerText("#plOut")) && /dodao korisnik/.test(await pg.innerText("#plOut")) && rows("SELECT * FROM place").length === 1 && rows("SELECT * FROM place_vote").length === 2, "mjesto dodano, vidljivo, s ocjenom i oznakom");
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobitel: ništa ne izlazi izvan zaslona");
  const nid = rows("SELECT id FROM place")[0].id; await pg.click(`[data-place="${nid}"]`); await pg.click("#plDel"); await pg.click("[data-ok]"); await wait(700); ok(!rows("SELECT id FROM place").length && !/Omega/.test(await pg.innerText("#plOut")), "vlasnik briše svoje mjesto");
  await pg.click("#plForget"); await pg.click("[data-ok]"); await wait(500); ok(!rows("SELECT pid FROM place_vote").length && !(await pg.isVisible("#plForget")), "brisanje mojih ocjena s poslužitelja");
  { const c = await browser.newContext({viewport: {width: 390, height: 844}, locale: "hr-HR", serviceWorkers: "block"}), v = await c.newPage(); v.on("pageerror", e => errs.push("javno: " + e.message)); await v.route("https://tile.openstreetmap.org/**", r => r.abort()); await v.route("**/data/places-hr.json", r => r.fulfill({json: LIST}));
    await v.goto(U + "places/m/w1"); await v.waitForFunction(() => /Park Alfa/.test(document.querySelector("#sheetTitle").textContent)); ok(/Dog park/.test(await v.innerText("#sheet")) && !(await v.isVisible("#nav")), "javna karta bez profila, na engleskom, otvara mjesto iz adrese");
    await v.goto(U + "mjesta/probograd"); await v.waitForSelector("[data-place]"); ok(await v.inputValue("#plQ") === "Probograd" && await v.locator("[data-place]").count() === 2 && /Pokreće|pokreće/.test(await v.innerText("#main")), "adresa grada odmah filtrira kartu"); await v.click('[data-place="w1"]'); await v.setInputFiles("#plPh", "public/icons/icon-192.png"); await v.waitForFunction(() => /nakon pregleda/.test(document.querySelector("#toasts").innerText), null, {timeout: 9000}); ok(rows("SELECT pid, ok FROM place_photo").length === 1, "slika poslana s javne karte"); await c.close(); }
  const en = await open("en"); await en.click('[data-place="c-x"]'); const tx = await en.innerText("#sheet"); ok(/Dog places/.test(await en.innerText("#main h1")) && /Dogs on a lead/.test(tx) && !/Pas na povodcu/.test(tx), "engleski");
} catch (e) { errs.push(e.stack); } finally { await browser.close(); try { process.kill(-wr.pid); } catch (e) {} fs.rmSync(DIR, {recursive: true, force: true}); }
if (errs.length) { console.error("\n" + errs.join("\n") + "\n" + log.slice(-1500)); process.exit(1); } console.log("Mjesta za pse: sve u redu"); process.exit(0);
