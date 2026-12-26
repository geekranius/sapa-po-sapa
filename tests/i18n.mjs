// Provjera dvojezičnosti (CI): 1) baza znanja ima engleski prijevod za svaki tekst (i nije zastario),
// 2) svaki t("…") u kodu ima prijevod, 3) u pregledniku na engleskom nijedan ekran nema hrvatskog teksta.
//   node tests/i18n.mjs            sve provjere
//   node tests/i18n.mjs --static   bez preglednika
import fs from "node:fs"; import path from "node:path"; import { createServer } from "node:http"; import { fileURLToPath } from "node:url";
import { hash } from "../public/js/i18n-core.js";
import { dataStrings } from "../tools/i18n-extract.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const errs = [], warn = [];
const norm = s => s.replace(/\s+/g, " ").trim();

/* 1) baza znanja */
const EN = (await import("../public/js/i18n/en-data.js")).default;
let miss = 0, stale = 0;
for (const [p, s] of dataStrings()) { const e = EN[p]; if (!e) { miss++; if (miss <= 15) errs.push("baza bez prijevoda: " + p + " · " + s.slice(0, 60)); } else if (e[1] !== hash(s)) { stale++; if (stale <= 15) errs.push("zastario prijevod (hrvatski je promijenjen): " + p + " · " + s.slice(0, 60)); } }
if (miss > 15 || stale > 15) errs.push(`… ukupno ${miss} bez prijevoda, ${stale} zastarjelih (node tools/i18n-extract.mjs --missing)`);

/* 2) t("…") ključevi */
const UI = (await import("../public/js/i18n/en-ui.js")); const UIN = {}; for (const [k, v] of Object.entries(UI.default)) UIN[norm(k)] = v;
const pat = s => UI.PATTERNS.some(([re]) => re.test(s));
const walkFiles = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? (e.name === "vendor" || e.name === "i18n" ? [] : walkFiles(path.join(d, e.name))) : e.name.endsWith(".js") ? [path.join(d, e.name)] : []);
for (const f of walkFiles(path.join(root, "public/js"))) {
  if (f.endsWith("i18n.js")) continue;   // primjeri u komentarima
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/\b(?:t|tr)\("((?:[^"\\]|\\.)+)"/g)) { const k = norm(JSON.parse('"' + m[1] + '"')); if (!(k in UIN) && !pat(k)) errs.push(`t() bez prijevoda (${path.relative(root, f)}): ${k.slice(0, 80)}`); }
  for (const m of src.matchAll(/\bL\("((?:[^"\\]|\\.)+)",\s*"((?:[^"\\]|\\.)*)"\)/g)) if (!m[2].trim()) errs.push(`L() bez engleskog (${path.relative(root, f)}): ${m[1].slice(0, 60)}`);
}

/* rječnik hrvatskih riječi: riječi iz izvornih (hrvatskih) tekstova koje se nikad ne pojavljuju u engleskim prijevodima.
   Hvata i riječi bez dijakritika („sesija”, „obrok”, „Prosinac”) koje gornja provjera propušta. */
const words = s => (String(s).toLowerCase().match(/[a-zčćžšđ]{3,}/g) || []);
const HRW = new Set(), ENW = new Set();
for (const [k, v] of Object.entries(UI.default)) { words(k).forEach(w => HRW.add(w)); words(v).forEach(w => ENW.add(w)); }
for (const [hr, en] of Object.entries(UI.BREEDS || {})) { words(hr).forEach(w => HRW.add(w)); words(en).forEach(w => ENW.add(w)); }
for (const [, s] of dataStrings()) words(s).forEach(w => HRW.add(w));
for (const v of Object.values(EN)) words(v[0]).forEach(w => ENW.add(w));
for (const w of ["siječanj", "veljača", "ožujak", "travanj", "svibanj", "lipanj", "srpanj", "kolovoz", "rujan", "listopad", "studeni", "prosinac", "god", "mj", "tj", "zaredom"]) HRW.add(w);
for (const w of ENW) HRW.delete(w);
for (const w of ["roxy", "rex", "test", "ana", "kuća"]) HRW.delete(w);
export const hrWord = s => words(s).find(w => HRW.has(w));

/* 3) preglednik: svi ekrani na engleskom */
if (!process.argv.includes("--static")) {
  const { chromium } = await import("playwright");
  const TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".glb": "model/gltf-binary"};
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
    if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
    fs.readFile(path.join(root, "public", p), (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, {"content-type": TYPES[path.extname(p)] || "application/octet-stream"}); res.end(b); });
  }).listen(8798);
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: "en-GB"});
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  const pg = await ctx.newPage(); const U = "http://localhost:8798/";
  pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  const CRO = /[čćžšđČĆŽŠĐ„]|\b(je|za|na|ili|nije|sa|ti|tvoj|tvoja|psa|kad|što|koji|kako|dana|danas|još|nema|ima|bez|uz|pa|već|vještin\w*|šetnj\w*|ukućan\w*|podsjetni\w*|dodaj|spremi|obriši|odustani|natrag|dalje|trening\w*|razin\w*|poslastic\w*)\b/i;
  const found = new Map();
  async function scan(where, page = pg) {
    const r = await page.evaluate(() => {
      const out = [], skip = n => { for (let e = n; e && e.nodeType === 1; e = e.parentElement) { if (e.getAttribute("translate") === "no" || e.classList.contains("notranslate") || /SCRIPT|STYLE|TEXTAREA/.test(e.tagName)) return true; const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return true; } return false; };
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (t && !skip(n.parentElement)) out.push(t); }
      document.querySelectorAll("[placeholder],[title],[aria-label],[alt]").forEach(e => { if (e.getAttribute("translate") === "no" || skip(e.tagName === "TEXTAREA" ? e.parentElement : e)) return; for (const a of ["placeholder", "title", "aria-label", "alt"]) { const v = e.getAttribute(a); if (v) out.push(v); } });
      return {txt: out, missing: [...(window.__i18nMissing || [])]};
    });
    /* Šapokalipsa je vlastito ime (karta pucnjave) */
    for (const t of r.txt.concat(r.missing).map(x => x.replace(/Šapokalipsa/g, "").trim())) if ((CRO.test(t) || hrWord(t)) && !/^(: )?Haski$|Brodske Šape|Ranč Ramarin/.test(t) && !/^(Rex|Test|Kuća Test)$/.test(t) && !/sapa-po-sapa|Šapa po šapa” folder|“Šapa po šapa”|Šapa po šapa in Google Drive|^Jezik \/ Language$|© 2026 Vedran Papeš/.test(t)) { if (!found.has(t)) found.set(t, where); }
  }
  await pg.goto(U); await pg.waitForTimeout(700); await scan("dobrodošlica");
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await scan("čarobnjak 1");
  await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); await scan("čarobnjak " + (i + 2)); }
  const routes = ["danas", "trening", "setnja", "dnevnik", "vise", "hrana", "zdravlje", "veterinari", "karta", "podsjetnici", "problemi", "znanje", "novosti", "napredak", "trener", "mcp", "admin", "ukucani", "postavke", "dijeljenje", "izvori", "pracenje", "kupnja", "kartice", "kliker", "higijena", "strahovi", "favoriti", "pucnjava", "mjesta", "trazi"];
  for (const r of routes) { await pg.goto(U + "#" + r); await pg.waitForTimeout(350); await scan("#" + r); }
  const sheet = async (where, sel, route) => { try { if (route) { await pg.goto(U + "#" + route); await pg.waitForTimeout(300); } await pg.click(sel, {timeout: 2000}); await pg.waitForTimeout(400); await scan(where); await pg.evaluate(() => window.APP && window.APP.closeAll && window.APP.closeAll()); await pg.keyboard.press("Escape"); await pg.waitForTimeout(150); } catch (e) { warn.push("nije otvoreno: " + where + " (" + sel + ")"); } };
  for (const s of ["marker", "sjedi", "dolazak", "povodac", "mjesto", "ham", "popusti", "dvakraja"]) await sheet("vještina " + s, `[data-skill=${s}] >> nth=0`, "trening");
  for (const sel of ['#tCats [data-cat="Kliker"]', '[data-tf="open"] >> nth=0', '[data-tf="state:done"]', '[data-tf="home"]']) await sheet("trening " + sel, sel, "trening");
  for (const seg of ["prog", "soc", "obog"]) await sheet("trening segment " + seg, `[data-seg=${seg}]`, "trening");
  for (const p of ["povlaci", "reakt", "sep"]) await sheet("problem " + p, `[data-prob=${p}] >> nth=0`, "problemi");
  for (const a of ["metoda", "tijelo", "donosenje", "dvijekopce"]) await sheet("članak " + a, `[data-art=${a}] >> nth=0`, "znanje");
  await sheet("instalacija: upute", "[data-install] >> nth=0", "danas");
  await sheet("izgled psa", "#dogChip", "danas");
  try { await pg.goto(U + "#kupnja"); await pg.waitForTimeout(300); await pg.click("#prOn"); await pg.waitForTimeout(500); await scan("kupnja: uključeno"); } catch (e) { warn.push("kupnja: " + e.message.split("\n")[0]); }
  await sheet("kupnja: proizvod", "#prAdd", "kupnja");
  await sheet("kupnja: trgovina", "#shopAdd", "kupnja");
  try { await pg.goto(U + "#kupnja"); await pg.waitForTimeout(300); await pg.click("#prAdd"); await pg.waitForTimeout(300); await pg.click("[data-pm=b]"); await pg.waitForTimeout(300); await scan("kupnja: barkod"); await pg.keyboard.press("Escape"); } catch (e) { warn.push("kupnja barkod: " + e.message.split("\n")[0]); }
  await sheet("kartice: nova", "#cdAdd", "kartice");
  for (const id of await pg.evaluate(() => window.D.care.map(g => g.id))) await sheet("higijena: " + id, `#hRes [data-care=${id}]`, "higijena");
  for (const id of await pg.evaluate(() => window.D.fears.map(f => f.id))) await sheet("strahovi: " + id, `#fRes [data-fear=${id}]`, "strahovi");
  await sheet("pucnjava: prijava", "#bgHear", "pucnjava");
  await sheet("hrana: obrok", "#mealAdd", "hrana");
  await sheet("hrana: nova hrana", "#foodAdd", "hrana");
  await sheet("hrana: težina", "#wAdd", "hrana");
  await sheet("hrana: plan", "#planAdd", "hrana");
  await sheet("zdravlje: brzo dodaj", "[data-preset] >> nth=0", "zdravlje");
  await sheet("karta: pokaži veterinaru", "#kVet", "karta");
  await sheet("mjesta: novo", "#plAdd", "mjesta");
  await sheet("veterinari: novi", "#vcAdd", "veterinari");
  await sheet("zdravlje: drugo", "[data-vet-new]", "zdravlje");
  await sheet("zdravlje: putovnica", "#scanPass", "zdravlje");
  await sheet("podsjetnik: novi", "#remAdd", "podsjetnici");
  await sheet("šetnja: ručno", "#wManual", "setnja");
  await sheet("dnevnik: dan", "[data-day] >> nth=0", "dnevnik");
  await sheet("postavke: reset", "#resetDog", "postavke");
  await sheet("postavke: brisanje", "#delDog", "postavke");
  await sheet("postavke: profil psa", "#editDog", "postavke");
  await sheet("ukućani: osoba", "#pAdd", "ukucani");
  await sheet("ukućani: naziv", "#hName", "ukucani");
  try { await pg.goto(U + "#trening"); await pg.reload(); await pg.waitForTimeout(600); await pg.click("[data-skill=sjedi] >> nth=0"); await pg.waitForTimeout(300); await pg.click("[data-start=sjedi]"); await pg.waitForTimeout(300); for (let i = 0; i < 10; i++) await pg.click("#rYes", {force: true}); await pg.waitForTimeout(200); await scan("sesija: 10 uspjeha"); await pg.click("#rEnd", {force: true}); await pg.waitForTimeout(400); await scan("sesija: kraj"); } catch (e) { warn.push("sesija: " + e.message.split("\n")[0]); }
  try { await pg.goto(U + "#setnja"); await pg.waitForTimeout(300); await pg.click("#wStart"); await pg.waitForTimeout(500); await scan("šetnja u tijeku"); await pg.click("#wEnd"); await pg.waitForTimeout(400); await scan("šetnja: kraj"); } catch (e) { warn.push("šetnja: " + e.message.split("\n")[0]); }
  for (const q of ["training", "food", "walk", "fear", "vet", "microchip", "yesterday", "xqzwv", "trainnig"]) { await pg.goto(U + "#trazi"); await pg.fill("#gq", q); await pg.waitForTimeout(200); await scan("pretraga: " + q); }
  /* kućanstvo s puno podataka: procjene, rokovi, povijest i stanja kojih u praznoj aplikaciji nema (štene, odrasli, stariji pas) */
  const { richRecs } = await import("./fixtures/rich.mjs");
  await Promise.all([3, 13, 40, 140].map(async months => {
    const c = await browser.newContext({viewport: {width: 390, height: 860}, locale: "en-GB"}), p = await c.newPage(), who = `pas od ${months} mj.: `;
    await c.addInitScript(() => { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); });
    p.on("pageerror", e => errs.push("pageerror: " + who + e.message));
    await p.goto(U); await p.waitForFunction(() => window.CORE && window.APP); await p.evaluate(rs => window.CORE.merge(rs), richRecs(months)); await p.waitForTimeout(300);
    for (const r of [...routes, "igra", "vodic"]) { await p.goto(U + "#" + r); await p.waitForTimeout(200); await scan(who + "#" + r, p); }
    await p.goto(U + "#trazi"); for (const q of ["vaccine", "meal", "walk", "session", "today", "reminder", "weight", "achievement", "mood", "breed", "privacy", "husky"]) { await p.fill("#gq", q); await p.waitForTimeout(160); await p.evaluate(() => document.querySelectorAll("[data-gmore]").forEach(b => b.click())); await scan(who + "pretraga: " + q, p); }
    for (const [r, sel, sub] of [["hrana", "[data-meal]"], ["hrana", "[data-food]"], ["hrana", "[data-foodsw]"], ["hrana", "[data-food=f1]", "#frRate"], ["hrana", "[data-food=f1]", "#frRx"], ["hrana", "[data-food=f1]", "[data-rx]"], ["kartice", "[data-card]"], ["kartice", "[data-card]", "#cdEdit"], ["zdravlje", "[data-vet]"], ["veterinari", "[data-vetc]"], ["veterinari", "[data-vet=v4]"], ["veterinari", "[data-appt]"], ["podsjetnici", "[data-rem]"], ["setnja", "[data-walk]"], ["dnevnik", ".cday.today"], ["problemi", "[data-prob=povlaci]"], ["trening", "[data-skill=lezi]"], ["ukucani", "[data-person=p2]"], ["napredak", "[data-achcard]"]]) {
      await p.goto(U + "#" + r); await p.waitForTimeout(150);
      try { await p.locator(sel).first().click({timeout: 2000}); await p.waitForTimeout(250); if (sub) { await p.locator(sub).first().click({timeout: 2000}); await p.waitForTimeout(250); } await scan(who + r + " " + sel, p); } catch (e) { warn.push("nije otvoreno: " + who + r + " " + sel + (sub || "")); }
      await p.keyboard.press("Escape"); await p.waitForTimeout(80); }
    await c.close();
  }));
  await browser.close(); srv.close();
  for (const [t, w] of found) errs.push(`hrvatski tekst na engleskom (${w}): ${t.slice(0, 120)}`);
}
for (const w of warn) console.log("· " + w);
if (errs.length) { console.error(errs.slice(0, 400).join("\n") + `\n\n${errs.length} problema s prijevodom`); process.exit(1); }
console.log("Dvojezičnost OK");
