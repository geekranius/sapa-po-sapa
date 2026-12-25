// Smoke test u pregledniku (pokreće se u GitHub Actions): novi korisnik, pas, obrok, šetnja, trening, sve rute
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8799);
const errs = [];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 860 }, geolocation: { latitude: 45.815, longitude: 15.98 }, permissions: ["geolocation"] });
const pg = await ctx.newPage();
pg.on("pageerror", e => errs.push("pageerror: " + e.message));
const U = "http://localhost:8799/";
await pg.goto(U); await pg.waitForTimeout(600);
await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200);
await pg.fill("#wName", "Rex");
for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
/* beta: poziv na prijave na Danas, zatvara se i ostaje zatvoren */
await pg.goto(U + "#danas"); await pg.waitForTimeout(300);
if (!(await pg.locator("#betaCard #betaFb").count())) errs.push("Danas: nema poziva na prijave (beta)");
else { await pg.click("#betaFb"); await pg.waitForSelector("#fbText", {timeout: 5000}).catch(() => errs.push("Danas: gumb ne otvara obrazac za prijave")); await pg.click("#sheetBack"); await pg.waitForTimeout(300);
  await pg.click("#betaOff"); await pg.reload(); await pg.waitForTimeout(500); if (await pg.locator("#betaCard").count()) errs.push("Danas: zatvoreni poziv na prijave se vraća"); }
/* zapis dnevnika bez raspoloženja (fotografija s početnog ekrana, bilješka iz AI-ja/MCP-a) ne smije srušiti Dnevnik */
await pg.evaluate(() => { const C = window.CORE, d = C.dog(), k = C.dkey(Date.now()); C.save({id: `mood_${d.id}_${k}`, c: "mood", dog: d.id, day: k, mood: 0, tags: [], note: "bilješka"}); });
await pg.goto(U + "#trening"); await pg.waitForTimeout(150); await pg.goto(U + "#dnevnik"); await pg.waitForTimeout(300);
if (!(await pg.locator("#main .calg").count())) errs.push("Dnevnik se ne prikazuje kad današnji zapis nema raspoloženje");
for (const r of ["danas","trening","setnja","dnevnik","vise","hrana","zdravlje","higijena","strahovi","karta","podsjetnici","problemi","znanje","novosti","napredak","trener","mcp","ukucani","postavke","dijeljenje","izvori"]) {
  await pg.goto(U + "#" + r); await pg.waitForTimeout(200);
  const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 390) errs.push(`horizontalni scroll na #${r}: ${w}px`);
  if (await pg.locator("#errReport").count()) errs.push(`#${r} se ne može prikazati (greška u stranici)`);
}
/* izvori: svaki zapis ima naslov, opis i poveznicu (zarez koji nedostaje u popisu tiho briše zapise) */
{ const R = await pg.evaluate(() => import("/js/views/learn.js").then(m => m.REFS.map(r => Array.isArray(r) && r.length === 3 && /^https:\/\//.test(r[2]))));
  if (!R.length || R.some(x => !x)) errs.push("Izvori: neispravan zapis u popisu REFS"); }
/* ham s dvije kopče: članak i vještine imaju crtež s koracima, videe i povezane treninge */
const openVia = (attr, v) => pg.evaluate(([a, x]) => { const b = document.createElement("button"); b.setAttribute(a, x); document.body.appendChild(b); b.click(); b.remove(); }, [attr, v]);
await pg.goto(U + "#znanje"); await pg.waitForTimeout(200); await openVia("data-art", "dvijekopce"); await pg.waitForTimeout(400);
if ((await pg.locator("#sheet.open .hviz svg").count()) < 3) errs.push("članak Ham i dvije kopče: nema crteža");
if (!(await pg.locator('#sheet.open [data-skill="dvakraja"]').count()) || !(await pg.locator("#sheet.open .vid[data-yt]").count())) errs.push("članak Ham i dvije kopče: nema treninga ili videa");
{ const c0 = await pg.locator("#sheet .hviz .cap p").first().innerText(); await pg.locator('#sheet .hviz [data-h="next"]').first().click(); const c1 = await pg.locator("#sheet .hviz .cap p").first().innerText(); if (c0 === c1) errs.push("crtež: sljedeći korak ne mijenja opis"); }
await pg.click('#sheet [data-skill="dvakraja"]'); await pg.waitForTimeout(400);
if (!(await pg.locator("#sheet.open .hviz svg").count()) || !(await pg.locator("#sheet.open [data-start=dvakraja]").count())) errs.push("vještina Hodanje na dvije kopče: nema crteža ili gumba za sesiju");
await pg.click("#sheetBack"); await pg.waitForTimeout(300);
await pg.goto(U + "#setnja"); await pg.click("#wStart"); await pg.waitForTimeout(400); await pg.click("#wEnd"); await pg.waitForTimeout(300); await pg.click("#sheetBack");
/* Natrag: gumb u prozoru, gesta/tipka Natrag, prozor preko prozora */
const st = () => pg.evaluate(() => ({ sheet: document.getElementById("sheet").classList.contains("open"), lb: document.querySelectorAll(".lightbox").length, hash: location.hash }));
const expect = async (want, what) => { await pg.waitForTimeout(250); const g = await st(); for (const k in want) if (g[k] !== want[k]) errs.push(`${what}: ${k}=${g[k]}, očekivano ${want[k]}`); };
const ytBox = () => pg.evaluate(() => { const b = document.createElement("button"); b.dataset.yt = "aaaaaaaaaaa"; document.body.appendChild(b); b.click(); b.remove(); });
await pg.goto(U + "#trening"); await pg.waitForTimeout(200);
await pg.click("[data-skill=sjedi]"); await expect({sheet: true}, "otvaranje vještine");
await pg.click("#sheetBack"); await expect({sheet: false, hash: "#trening"}, "gumb Natrag u prozoru");
await pg.click("[data-skill=sjedi]"); await pg.waitForTimeout(150); await pg.goBack(); await expect({sheet: false, hash: "#trening"}, "Natrag zatvara prozor");
await pg.click("[data-skill=sjedi]"); await pg.waitForTimeout(150); await ytBox(); await expect({sheet: true, lb: 1}, "video preko prozora");
await pg.goBack(); await expect({sheet: true, lb: 0}, "Natrag zatvara video, prozor ostaje");
await ytBox(); await pg.waitForTimeout(150); await pg.click(".lightbox .lbx"); await expect({sheet: true, lb: 0}, "X zatvara video, prozor ostaje");
await pg.goBack(); await expect({sheet: false, hash: "#trening"}, "Natrag nakon X zatvara prozor");
await pg.goto(U + "#trening"); await pg.click("[data-skill=sjedi]"); await pg.click("[data-start=sjedi]");
for (let i = 0; i < 10; i++) await pg.click("#rYes");
await pg.click("#rEnd"); await pg.waitForTimeout(200);
const n = await pg.evaluate(() => [...window.CORE.S.recs.values()].filter(r => r.c === "ses" || r.c === "walk").length);
if (n < 2) errs.push("sesija ili šetnja nije spremljena");
/* Programi: donošenje korak po korak */
await pg.goto(U + "#trening"); await pg.waitForTimeout(200); await pg.click("[data-seg=prog]"); await pg.waitForTimeout(200);
if (!(await pg.locator("text=Donošenje korak po korak").count())) errs.push("segment Programi ne prikazuje program donošenja");
await pg.click("[data-skill=drzi] >> nth=0"); await pg.waitForTimeout(250);
if (!(await pg.locator("#sheet.open").count())) errs.push("vještina Drži se ne otvara iz programa");
await pg.goto(U + "#znanje"); await pg.waitForTimeout(200); await pg.click("[data-art=knjige]"); await pg.waitForTimeout(250);
if (!(await pg.locator("#sheet.open >> text=Fetch It!").count())) errs.push("članak Preporučene knjige");
/* kućanstvo: naziv, dvostruki profil, spajanje i uklanjanje osobe */
await pg.goto(U + "#ukucani"); await pg.waitForTimeout(300);
await pg.click("#hName"); await pg.fill("#hnN", "Kuća Test"); await pg.click(".lightbox button[type=submit]"); await pg.waitForTimeout(300);
if (!(await pg.textContent("#main")).includes("Kućanstvo: Kuća Test")) errs.push("naziv kućanstva se ne prikazuje");
const oldMe = await pg.evaluate(() => window.CORE.S.me);
await pg.click("#pAdd"); await pg.fill("#pfN", "Test"); await pg.click("#pf button[type=submit]"); await pg.waitForTimeout(300);
if (!await pg.$(".fb.show.down")) errs.push("upozorenje o dvostrukom profilu nije prikazano");
const dupId = await pg.evaluate(o => window.CORE.people().find(p => p.id !== o).id, oldMe);
await pg.click(`[data-person="${dupId}"]`); await pg.click("#pfMe"); await pg.waitForTimeout(300);
await pg.click(`[data-person="${oldMe}"]`); await pg.click("#pfMerge"); await pg.click(".lightbox [data-ok]"); await pg.waitForTimeout(400);
const m = await pg.evaluate(([o, n]) => { const C = window.CORE, all = [...C.S.recs.values()].filter(r => !r.x);
  return { people: C.people().length, me: C.S.me, left: all.filter(r => r.by === o || r.person === o).length, sk: C.list("sk", r => r.person === n).length, ses: C.list("ses", r => r.person === n).length }; }, [oldMe, dupId]);
if (m.people !== 1 || m.me !== dupId || m.left || !m.sk || !m.ses) errs.push("spajanje profila: " + JSON.stringify(m));
if (await pg.$(".fb.show.down")) errs.push("upozorenje o dvostrukom profilu ostalo nakon spajanja");
await pg.click("#pAdd"); await pg.fill("#pfN", "Gost"); await pg.click("#pf button[type=submit]"); await pg.waitForTimeout(300);
const gId = await pg.evaluate(() => window.CORE.people().find(p => p.name === "Gost").id);
await pg.click(`[data-person="${gId}"]`); await pg.click("#pfDel"); await pg.click(".lightbox [data-ok]"); await pg.waitForTimeout(300);
if (await pg.evaluate(() => window.CORE.people().length) !== 1) errs.push("uklanjanje osobe ne radi");
if ((await st()).sheet) errs.push("prozor osobe ostao otvoren nakon uklanjanja");
/* reset napretka i brisanje psa (upozorenje + upis imena) */
{ const before = await pg.evaluate(() => { const C = window.CORE, d = C.dog(); return {id: d.id, name: d.name, ses: C.list("ses", r => r.dog === d.id).length}; });
  await pg.goto(U + "#postavke"); await pg.waitForTimeout(250); await pg.click("#resetDog"); await pg.waitForTimeout(200);
  if (!(await pg.isDisabled("#pgGo"))) errs.push("reset: gumb aktivan bez upisa imena");
  await pg.fill("#pgName", before.name); if (await pg.isDisabled("#pgGo")) errs.push("reset: gumb neaktivan nakon upisa imena");
  await pg.click("#pgGo"); await pg.click(".lightbox [data-ok]"); await pg.waitForTimeout(300);
  const after = await pg.evaluate(id => { const C = window.CORE; return {dog: !!C.get(id), ses: C.list("ses", r => r.dog === id).length, sk: C.list("sk", r => r.dog === id).length, tomb: [...C.S.recs.values()].filter(r => r.x && r.dog === id && r.c === "ses").length}; }, before.id);
  if (!after.dog || after.ses || after.sk || (before.ses && !after.tomb)) errs.push("reset napretka: " + JSON.stringify({before, after}));
  await pg.goto(U + "#postavke"); await pg.waitForTimeout(250); await pg.click("#delDog"); await pg.waitForTimeout(200);
  await pg.fill("#pgName", before.name.toUpperCase()); await pg.click("#pgGo"); await pg.click(".lightbox [data-ok]"); await pg.waitForTimeout(400);
  const gone = await pg.evaluate(id => { const C = window.CORE; return {dog: !!C.get(id), left: [...C.S.recs.values()].filter(r => !r.x && r.dog === id).length}; }, before.id);
  if (gone.dog || gone.left) errs.push("brisanje psa: " + JSON.stringify(gone));
}
await browser.close(); srv.close();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("Smoke test OK");
