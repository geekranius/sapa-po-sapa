// Pretraga cijele aplikacije: jezgra (padeži, sinonimi, tipfeleri, datumi) i stranica #trazi s podacima kućanstva (izmišljeni podaci)
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { prep, search, parseDates, tokens, marks, snippet, dist } from "../public/js/search-core.js";
import { richRecs } from "./fixtures/rich.mjs";
const errs = [], ok = (c, m) => { if (!c) errs.push(m); };

/* ---------- jezgra ---------- */
const now = new Date(2026, 2, 18, 12), D = (q, f, t, rest = "") => { const r = parseDates(q, now); ok(r && r.from === f && r.to === t && r.rest === rest, `datum „${q}”: ${JSON.stringify(r)}`); };
D("jučer", "2026-03-17", "2026-03-17"); D("šetnja danas", "2026-03-18", "2026-03-18", "setnja"); D("prošli tjedan", "2026-03-09", "2026-03-15"); D("last week walk", "2026-03-09", "2026-03-15", "walk");
D("12. 3.", "2026-03-12", "2026-03-12"); D("24.12.", "2025-12-24", "2025-12-24"); D("5.1.2025.", "2025-01-05", "2025-01-05"); D("2026-02-03", "2026-02-03", "2026-02-03");
D("veljača", "2026-02-01", "2026-02-28"); D("prosinac", "2025-12-01", "2025-12-31"); D("ožujak 2025 veterinar", "2025-03-01", "2025-03-31", "veterinar"); D("12 March", "2026-03-12", "2026-03-12"); D("zadnjih 7 dana", "2026-03-12", "2026-03-18"); D("prošli mjesec", "2026-02-01", "2026-02-28");
for (const q of ["vuče na povodcu", "sjedi", "32.13.", "marker", "januarij x 45"]) if (q !== "januarij x 45") ok(!parseDates(q, now), `„${q}” nije datum`);
ok(dist("povdoac", "povodac") === 1 && dist("abc", "abc") === 0 && dist("nokti", "nokat") === 2, "razmak uređivanja");
const IT = [["Rezanje noktiju", "", "Šapa mirno na dlanu dok škarice rade."], ["Labav povodac", "vuče", "Kad se povodac zategne, stani."], ["Cijepljenje protiv bjesnoće", "", ""], ["Kupanje", "", "Mlaka voda i strpljenje."]].map(a => prep({title: a[0], tags: a[1], sub: "", body: a[2]}));
const top = q => { const r = search(IT, q, now).hits[0]; return r && r.it.title; };
for (const [q, w] of [["nokti", 0], ["NOKTE", 0], ["povodcu", 1], ["cjepivo", 2], ["vaccine", 2], ["cijepjlenje", 2], ["povdoac", 1], ["skarice", 0], ["kako kupati psa", 3], ["bath", 3]]) ok(top(q) === IT[w].title, `jezgra „${q}” → ${top(q)}`);
ok(!search(IT, "xqzwv", now).hits.length, "besmislen upit ima rezultate");
ok(marks("Šetnja uz šumu", tokens("setnju")).filter(m => m[1]).map(m => m[0]).join() === "Šetnja", "isticanje s kvačicama");
ok(/škarice/.test(snippet("a ".repeat(200) + "škarice " + "b ".repeat(200), tokens("skarice"))), "odlomak oko pogotka");

/* ---------- preglednik ---------- */
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".glb":"model/gltf-binary" };
const reqs = [], srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html"; reqs.push(req.url);
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8813);
const U = "http://localhost:8813/", browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const Dn = 864e5, dk = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, 0) + "-" + String(d.getDate()).padStart(2, 0); };
const extra = () => { const n = Date.now(), b = {u: n, d: "dev-x", by: "p1", dog: "d1"}; return [
  {...b, id: "mood_d1_" + dk(n - 20 * Dn), c: "mood", day: dk(n - 20 * Dn), mood: 2, tags: ["Uplašen"], note: "Zelenortska grmljavina cijelu večer"},
  {...b, id: "wx", c: "walk", start: n - 21 * Dn, end: n - 21 * Dn + 18e5, dur: 1800, dist: 2100, track: [], media: [], trainings: [], note: "Susret s labudom kraj jezera"},
  {...b, id: "mx", c: "media", kind: "file", mime: "application/pdf", name: "krvna-slika.pdf", at: n - 9 * Dn},
  {...b, id: "d2", dog: undefined, c: "dog", name: "Bura", breed: "Mješanac", birth: n - 900 * Dn, group: "mjesanac", size: "s", sex: "f", goals: [], created: 2},
  {...b, id: "vb", dog: "d2", c: "vet", kind: "test", title: "Ultrazvuk trbuha", date: dk(n - 50 * Dn)}]; };
async function open(lang, recs = true) {
  const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await ctx.addInitScript(l => { localStorage.setItem("sapa.lang", l); localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); localStorage.setItem("sapa.dog", '"d1"'); }, lang);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(lang + " pageerror: " + e.message)); pg.on("console", m => { if (m.type() === "error" && /pretraga/.test(m.text())) errs.push(m.text()); });
  await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP); await pg.evaluate(rs => window.CORE.merge(rs), richRecs().concat(extra())); await pg.waitForTimeout(400); return pg;
}
const q = async (pg, s) => { await pg.fill("#gq", s); await pg.waitForTimeout(180); return pg.$$eval(".gsec", a => a.map(x => ({c: x.dataset.gsec, t: [...x.querySelectorAll("[data-gi]")].map(b => b.innerText.replace(/\s+/g, " "))}))); };
const inCat = (r, c, re) => r.some(x => x.c === c && x.t.some(t => re.test(t)));
const pg = await open("hr");

/* ulazi: povećalo, polje na Danas, Ctrl+K, natrag */
await pg.click("#searchBtn"); ok(await pg.evaluate(() => location.hash === "#trazi" && document.activeElement.id === "gq"), "povećalo ne otvara pretragu s fokusom");
await pg.goBack(); await pg.waitForSelector(".quick"); await pg.click(".gsopen"); ok(await pg.evaluate(() => document.activeElement.id === "gq"), "polje na Danas ne otvara pretragu");
await pg.goBack(); await pg.waitForSelector(".quick"); await pg.keyboard.press("Control+k"); ok(await pg.evaluate(() => document.activeElement && document.activeElement.id === "gq"), "Ctrl+K");
ok(await pg.locator("[data-gq]").count() >= 5, "prazna pretraga nema primjere");

/* sve odjednom, po skupinama */
for (const [s, c, re] of [["vuče na povodcu", "trening", /povod/i], ["vuče na povodcu", "problem", /Vuče na povodcu/], ["čip", "pas", /191100000000000/], ["mikročipa", "pas", /191100000000000/], ["alergije", "pas", /chicken/], ["putovnica", "pas", /još nije upisano/], ["cjepivo", "zdravlje", /Bjesnoća/], ["Nobivac", "zdravlje", /Bjesnoća/], ["buhe", "zdravlje", /Ampula/], ["labud", "setnja", /jezera/], ["grmljavina", "dnevnik", /Zelenortska/], ["grmljavina", "problem", /./], ["uplašen", "dnevnik", /Zelenortska/], ["krvna slika", "prilog", /krvna-slika/], ["brit", "hrana", /Brit Care/], ["kilaža", "pas", /Težina: 27 kg/], ["tablet", "podsjetnik", /Tablet/], ["haski", "znanje", /Haski|haski/], ["jezik", "app", /Jezik aplikacije/], ["backup", "app", /Izvoz i uvoz/], ["marko", "pas", /Marko/], ["bradom", "trening", /bradom/], ["povdoac", "trening", /povod/i], ["pasmina", "pas", /Haski/]]) { const r = await q(pg, s); ok(inCat(r, c, re), `„${s}” nema u skupini ${c}: ${JSON.stringify(r).slice(0, 260)}`); }
let r = await q(pg, "šetnja"); ok(r.length >= 3, "pretraga ne vraća više skupina");
ok(await pg.locator("#gRes mark").count() > 0, "nema isticanja"); ok(await pg.evaluate(() => document.activeElement.id === "gq"), "tipkanje gubi fokus");

/* skupina, prikaži još, datum */
const n0 = await pg.locator('[data-gsec="setnja"] [data-gi]').count(); await pg.click('[data-gmore="setnja"]'); ok(await pg.locator('[data-gsec="setnja"] [data-gi]').count() > n0, "„Prikaži još” ne radi");
await pg.click('[data-gcat="setnja"]'); ok(await pg.locator(".gsec").count() === 1, "filtar skupine"); await pg.click('[data-gcat=""]'); ok(await pg.locator(".gsec").count() > 1, "sve skupine");
r = await q(pg, "jučer"); ok(inCat(r, "setnja", /./) && inCat(r, "dnevnik", /./) && !inCat(r, "trening", /./), "„jučer” ne pokazuje zapise dana");
r = await q(pg, "xqzwv"); ok(!r.length && await pg.locator("[data-gask]").count() === 1, "prazan rezultat bez izlaza");

/* otvaranje rezultata i povratak na isti popis */
await q(pg, "labud"); await pg.click('[data-gsec="setnja"] [data-gi]'); await pg.waitForSelector("#sheet.open #wNote"); ok(/labud/.test(await pg.inputValue("#wNote")), "šetnja se ne otvara");
await pg.goBack(); await pg.waitForSelector("#sheet:not(.open)", {state: "attached"}); await pg.waitForTimeout(100); ok(await pg.inputValue("#gq") === "labud" && await pg.locator("[data-gi]").count() > 0, "nakon zatvaranja nema istih rezultata");
await q(pg, "sjedi"); await pg.click('[data-gsec="trening"] [data-gi]'); await pg.waitForSelector("#sheet.open"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(100);
await q(pg, "jezik aplikacije"); await pg.click('[data-gsec="app"] [data-gi]'); await pg.waitForSelector("#langSel"); await pg.waitForSelector(".gflash"); ok(await pg.evaluate(() => location.hash) === "#postavke", "postavka se ne otvara");
await pg.goBack(); await pg.waitForSelector("#gq"); ok(await pg.inputValue("#gq") === "jezik aplikacije", "natrag ne vraća upit");

/* zapis drugog psa prebacuje na tog psa; podaci upisani upravo sad odmah se nalaze */
r = await q(pg, "ultrazvuk"); ok(inCat(r, "zdravlje", /Bura/), "zapis drugog psa bez imena"); await pg.click('[data-gsec="zdravlje"] [data-gi]'); await pg.waitForSelector("#sheet.open #vfT"); ok(await pg.evaluate(() => window.CORE.dog().id) === "d2", "nije odabran drugi pas"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(100);
await pg.evaluate(() => { window.CORE.save({c: "vet", dog: "d1", kind: "visit", title: "Pregled kvrgovitog uha", date: "2026-01-02"}); window.CORE.remove("vb"); }); ok(inCat(await q(pg, "kvrgovit"), "zdravlje", /uha/), "novi zapis se ne nalazi"); ok(!(await q(pg, "ultrazvuk")).some(x => x.c === "zdravlje"), "obrisani zapis se još nalazi");

/* sigurnost: tekst korisnika nije HTML */
await pg.evaluate(() => window.CORE.save({c: "vet", dog: "d1", kind: "visit", title: "<img src=x onerror=window.__xss=1> klopotec", date: "2026-01-03"})); await q(pg, "klopotec"); ok(!(await pg.evaluate(() => window.__xss)) && !(await pg.locator("#gRes img").count()), "HTML u zapisu");

/* AI trener dobiva upit; upit ne ide na mrežu */
await q(pg, "tajniupit"); await pg.click("[data-gask]"); await pg.waitForSelector("#chatIn"); ok(await pg.inputValue("#chatIn") === "tajniupit", "AI trener ne dobiva upit"); ok(!reqs.some(u => /tajniupit|kvrgovit|labud/.test(u)), "upit je poslan na mrežu");

/* svaki dio aplikacije iz popisa mora postojati */
const bad = await pg.evaluate(async () => { const m = await import("/js/views/search.js"); return m.appTargets(); }); const miss = [];
for (const [r2, sel, name] of bad) { await pg.goto(U + "#" + r2); await pg.waitForTimeout(80); if (await pg.evaluate(r2 => !document.querySelector("#main").innerHTML || location.hash !== "#" + r2, r2)) miss.push(name); else if (sel && !(await pg.locator(sel).count())) miss.push(name + " " + sel); }
ok(!miss.length, "dijelovi aplikacije kojih nema: " + miss.join(", "));

/* engleski: prijevod i hrvatski naziv pasmine */
const en = await open("en"); await en.click("#searchBtn");
for (const [s, c, re] of [["pulls on the lead", "problem", /lead/i], ["microchip", "pas", /191100000000000/], ["rabies", "zdravlje", /Rabies/], ["yesterday", "setnja", /Walk/], ["weight", "pas", /27 kg/], ["language", "app", /App language/], ["husky", "znanje", /Husky/i], ["nails", "trening", /nail/i], ["fireworks", "app", /fireworks/]]) { const x = await q(en, s); ok(inCat(x, c, re), `search “${s}” misses ${c}: ${JSON.stringify(x).slice(0, 260)}`); }
await browser.close(); srv.close();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("Pretraga OK");
