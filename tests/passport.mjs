// EU putovnica (CI): AI je zamijenjen lažnim servisom. Provjerava da aplikacija prepozna nesmislene datume
// (rukom pisano „11” pročitano kao „4”), zatraži drugo čitanje, prikaže datume koje vlasnik može ispraviti,
// spremi ispravljene vrijednosti i da „Ponovno očitaj putovnicu” zamijeni ranije zapise iz putovnice. HR i EN.
// Brojevi, serije, imena i datumi su izmišljeni: u testove nikad ne upisuj podatke iz stvarnih dokumenata ni prijava.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".woff2":"font/woff2" };
const PORT = 8797, U = `http://localhost:${PORT}/`, errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(PORT);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const rec = (o) => Object.assign({vrsta: "vaccine", naziv: "", preparat: "", serija: "", rok_serije: "", datum: "", datum_tekst: "", vrijedi_od: "", vrijedi_do: "", vrijedi_do_tekst: "", vrijeme: "", veterinar: "Ivo Izmišljeni"}, o);
/* prvo čitanje: „11” pročitano kao „4”, drugo: ispravno */
const BAD = {pas: {ime: "Argo", broj_putovnice: "HR000000000000000", cip: "191000000000000"}, zapisi: [
  rec({naziv: "Biocan R", preparat: "Biocan R", serija: "TEST-001", rok_serije: "08/2027", datum: "2026-04-08", datum_tekst: "8.4.2026", vrijedi_od: "2026-11-29", vrijedi_do: "2027-12-28"}),
  rec({vrsta: "deworm", naziv: "Caniverm", preparat: "Caniverm", serija: "TEST-002", rok_serije: "05/2027", datum: "2026-04-08", datum_tekst: "8.4.2026", vrijeme: "09:30"}),
  rec({naziv: "Canigen DHPPi/L", preparat: "Canigen DHPPi/L", serija: "TEST-003", rok_serije: "12/2026", datum: "2026-04-02", datum_tekst: "2.4.2026", vrijedi_do: "2026-04-25"})]};
const GOOD = {pas: BAD.pas, zapisi: [
  rec({naziv: "Biocan R", preparat: "Biocan R", serija: "TEST-001", rok_serije: "08/2027", datum: "2026-11-08", datum_tekst: "8.11.2026", vrijedi_od: "2026-11-29", vrijedi_do: "2027-11-29", vrijedi_do_tekst: "29.11.2027"}),
  rec({vrsta: "deworm", naziv: "Caniverm", preparat: "Caniverm", serija: "TEST-002", rok_serije: "05/2027", datum: "2026-11-08", datum_tekst: "8.11.2026", vrijeme: "09:30"}),
  rec({naziv: "Canigen DHPPi/L", preparat: "Canigen DHPPi/L", serija: "TEST-003", rok_serije: "12/2026", datum: "2026-11-03", datum_tekst: "03.11.2026", vrijedi_do: "2026-11-25", vrijedi_do_tekst: "25.11.2026"})]};
/* i dalje krivo nakon drugog čitanja: datum u budućnosti */
/* bjesnoća i ehinokok „8.4.”, Canigen s brojem retka u prepisu */
const MIX = {pas: BAD.pas, zapisi: [
  rec({naziv: "Biocan R", preparat: "Biocan R", serija: "TEST-001", rok_serije: "08/2027", datum: "2026-04-08", datum_tekst: "8.4.2026", vrijedi_od: "2026-11-29", vrijedi_od_tekst: "2 29.11.2026", vrijedi_do: "2027-11-29", vrijedi_do_tekst: "3 29.11.2027"}),
  rec({vrsta: "deworm", naziv: "Caniverm", preparat: "Caniverm", serija: "TEST-002", rok_serije: "05/2027", datum: "2026-04-08", datum_tekst: "8.4.2026", vrijeme: "09:30"}),
  rec({naziv: "Canigen DHPPi/L", preparat: "Canigen DHPPi/L", serija: "TEST-003", rok_serije: "12/2026", datum: "2026-03-10", datum_tekst: "103.11.2026", vrijedi_do: "2026-04-23", vrijedi_do_tekst: "2 25.11.2026"})]};
const STILL = {pas: BAD.pas, zapisi: [rec({naziv: "Canigen DHPPi/L", preparat: "Canigen DHPPi/L", datum: "2027-11-20", datum_tekst: "20.11.2027", vrijedi_do: "2028-11-20"})]};

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  for (const lang of ["hr", "en"]) {
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.ai", JSON.stringify({provider: "custom", key: "k", model: "m", base: "https://mock-ai.test/v1"})); } catch (e) {} });
    let answers = [], calls = [];
    await ctx.route("https://mock-ai.test/**", async r => { const b = JSON.parse(r.request().postData() || "{}"); calls.push(b); const a = answers.shift() || GOOD;
      await r.fulfill({status: 200, contentType: "application/json", headers: {"access-control-allow-origin": "*"}, body: JSON.stringify({choices: [{message: {content: JSON.stringify(a)}}]})}); });
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(700);
    await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Argo");
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }

    /* 1. krivo pa ispravno: drugo čitanje, bez upozorenja, spremljeni ispravni datumi */
    answers = [BAD, GOOD]; calls = [];
    await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300); await pg.click("#scanPass");
    await pg.setInputFiles("#ppF", {name: "p8.png", mimeType: "image/png", buffer: PNG});
    await pg.waitForSelector("#ppSave", {timeout: 10000});
    const p0 = calls[0] && JSON.stringify(calls[0].messages);
    ok(calls.length === 2 && calls[1].messages.length === 4, `[${lang}] nesmisleni datumi: AI čita drugi put`);
    ok(/DD\.MM\.GGGG/.test(p0) && /„U”/.test(p0) && /vrijedi od, 3 = vrijedi do/.test(p0), `[${lang}] uputa: format datuma, rukom pisano 11, raspored putovnice`);
    ok(await pg.inputValue("#ppD0") === "2026-11-08" && await pg.inputValue("#ppU0") === "2027-11-29" && !(await pg.locator(".ppwarn").count()), `[${lang}] pregled: ispravljeni datumi, bez upozorenja`);
    ok(await pg.locator("#ppPics [data-view]").count() >= 1, `[${lang}] pregled: fotografije stranica za usporedbu`);
    await pg.click("#ppSave"); await pg.waitForTimeout(500);
    let v = await pg.evaluate(() => window.CORE.list("vet").filter(r => r.src === "passport").map(r => [r.title, r.date, r.due, r.notes]).sort());
    ok(v.length === 3 && v.some(r => r[0] === "Biocan R" && r[1] === "2026-11-08" && r[2] === "2027-11-29" && /2026-11-29/.test(r[3])) && v.some(r => r[0] === "Caniverm" && /09:30/.test(r[3])), `[${lang}] spremljeno: ${JSON.stringify(v.map(r => r[1]))}`);

    /* 2. i dalje krivo: upozorenje, vlasnik ispravi datum prije spremanja; „Ponovno očitaj” zamijeni stare zapise */
    answers = [STILL, STILL]; calls = [];
    await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300);
    const doc = await pg.evaluate(() => window.CORE.list("vet").find(r => r.kind === "doc" && r.pp).id);
    await pg.evaluate(id => import("/js/views/care.js").then(m => m.vetSheet(window.CORE.get(id))), doc); await pg.waitForTimeout(300);
    ok(await pg.locator("#vfPP").count() === 1, `[${lang}] dokument putovnice: gumb „Ponovno očitaj”`);
    await pg.click("#vfPP"); await pg.waitForSelector("#ppSave", {timeout: 10000});
    const wt = await pg.locator(".ppwarn").first().innerText().catch(() => "");
    ok(calls.length === 2 && (lang === "en" ? /future/ : /budućnosti/).test(wt), `[${lang}] i dalje nesmisleno: označeno („${wt.trim()}”)`);
    if (process.env.SHOT) await pg.locator("#ppOut").screenshot({path: `/tmp/pp-${lang}.png`});
    if (lang === "en") { const tx = await pg.locator("#ppOut").innerText(); const hr = tx.match(/\b(Zapisi|Datum|Spremi|Podaci|Provjeri|Ime|putovnic\w*|Cijepljenje)\b/g); ok(!hr, "[en] pregled bez hrvatskog teksta" + (hr ? ": " + hr.join(", ") : "")); }
    ok(await pg.locator("#ppRepl").isChecked(), `[${lang}] ponuđena zamjena ${3} ranijih zapisa`);
    await pg.fill("#ppD0", "2026-11-20"); await pg.fill("#ppU0", "2027-11-20"); await pg.click("#ppSave"); await pg.waitForTimeout(500);
    v = await pg.evaluate(() => window.CORE.list("vet").filter(r => r.src === "passport").map(r => [r.title, r.date, r.due]));
    ok(v.length === 1 && v[0][1] === "2026-11-20" && v[0][2] === "2027-11-20", `[${lang}] ispravak vlasnika spremljen, stari zapisi zamijenjeni`);
    ok((await pg.evaluate(() => window.CORE.list("vet").filter(r => r.kind === "doc" && r.pp).length)) === 1, `[${lang}] ponovno čitanje ne udvostručuje dokument`);

    /* 3. objašnjenje + „Postavi” za bjesnoću, pa isti posjet za ehinokok; broj retka u prepisu ne smeta */
    answers = [MIX, MIX]; calls = [];
    await pg.evaluate(id => import("/js/views/care.js").then(m => m.vetSheet(window.CORE.get(id))), doc); await pg.waitForTimeout(300);
    await pg.click("#vfPP"); await pg.waitForSelector("#ppSave", {timeout: 10000});
    ok(await pg.inputValue("#ppD2") === "2026-11-03" && await pg.inputValue("#ppU2") === "2026-11-25", `[${lang}] datum iz prepisa „103.11.2026” → 3. 11. 2026.`);
    if (process.env.SHOT) { await pg.evaluate(() => document.querySelectorAll(".toast").forEach(t => t.remove())); await pg.locator("#ppR0").scrollIntoViewIfNeeded(); await pg.screenshot({path: `/tmp/pp3-${lang}.png`}); }
    const w0 = await pg.locator("#ppW0").innerText();
    ok((lang === "en" ? /21 days/ : /21\. dana/).test(w0) && await pg.locator('#ppW0 [data-ppfix]').count() === 1 && !(await pg.locator("#ppW1 .ppwarn").count()), `[${lang}] bjesnoća: jasno objašnjenje i prijedlog („${w0.split("\n")[0].slice(0, 60)}…”)`);
    await pg.click('#ppW0 [data-ppfix]'); await pg.waitForTimeout(200);
    ok(await pg.inputValue("#ppD0") === "2026-11-08" && !(await pg.locator("#ppW0 .ppwarn").count()) && await pg.locator('#ppW1 [data-ppfix]').count() === 1, `[${lang}] „Postavi” ispravlja datum; ehinokok dobiva prijedlog „isti posjet”`);
    await pg.click('#ppW1 [data-ppfix]'); await pg.waitForTimeout(200);
    ok(await pg.inputValue("#ppD1") === "2026-11-08" && !(await pg.locator(".ppwarn").count()) && !(await pg.locator("#ppSum .alert").count()), `[${lang}] sve provjereno, bez upozorenja`);
    await pg.click("#ppSave"); await pg.waitForTimeout(500);
    v = await pg.evaluate(() => window.CORE.list("vet").filter(r => r.src === "passport").map(r => r.title + " " + r.date + " " + r.due).sort());
    ok(JSON.stringify(v) === JSON.stringify(["Biocan R 2026-11-08 2027-11-29", "Canigen DHPPi/L 2026-11-03 2026-11-25", "Caniverm 2026-11-08 "]), `[${lang}] spremljeno točno kao u putovnici: ${JSON.stringify(v)}`);
    await ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Putovnica: sve provjere prošle"); process.exit(0);
