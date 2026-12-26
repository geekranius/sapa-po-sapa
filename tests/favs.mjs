// Favoriti i gumb „AI”: srce na svim vrstama sadržaja, stranica #favoriti, trajnost i odvojenost po osobi, pitanje za AI, na oba jezika.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const errs = []; let n = 0; const ok = (c, m) => { n++; c ? console.log("✓", m) : (console.log("✗", m), errs.push(m)); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(8826), U = "http://localhost:8826/";
const br = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const lang of ["hr", "en"]) {
  const T = (hr, en) => lang === "en" ? en : hr;
  const ctx = await br.newContext({ locale: lang === "en" ? "en-GB" : "hr-HR", viewport: { width: 360, height: 780 }, serviceWorkers: "block" }), pg = await ctx.newPage(); pg.setDefaultTimeout(10000);
  await ctx.addInitScript(() => { if (!window.name) localStorage.setItem("sapa.dog2d", "true"); });
  pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`)); await ctx.route(/ytimg|youtube|google|claude\.ai|chatgpt/, r => r.abort());
  await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(500);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  const go = async h => { await pg.evaluate(h => { const t = document.querySelector("#tour"); t && t.remove(); location.hash = h; }, h); await pg.waitForTimeout(250); };
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), keys = () => pg.$$eval("#favRes [data-fav]", a => a.map(b => b.dataset.fav));
  await go("#favoriti"); ok(await pg.locator("#favEmpty").isVisible() && await wide(), `[${lang}] prazna stranica s uputom`);
  ok(await pg.locator('#nav a[href="#favoriti"][aria-current]').innerText() === T("Favoriti", "Favourites") && await pg.evaluate(() => [...document.querySelectorAll("#nav span")].every(s => s.getBoundingClientRect().width <= s.parentElement.clientWidth)), `[${lang}] kartica u izborniku stane`);
  /* srce na popisu ne otvara vježbu i ne pomiče stranicu */
  await go("#trening"); const card = pg.locator('#tRes [data-fav="skill:sjedi"]').first(); await card.scrollIntoViewIfNeeded(); const y = await pg.evaluate(() => scrollY); await card.click(); await pg.waitForTimeout(150);
  ok(await card.getAttribute("aria-pressed") === "true" && !await pg.locator("#sheet.open").count() && Math.abs(await pg.evaluate(() => scrollY) - y) < 2, `[${lang}] srce na kartici vježbe`);
  ok(await pg.evaluate(() => document.querySelectorAll("button button, button a").length) === 0, `[${lang}] nema gumba u gumbu`);
  await pg.click("[data-seg=prog]"); await pg.locator("#main [data-fav^='prog:']").first().click();
  /* srce u zaglavlju otvorenog vodiča */
  for (const [h, sel, key] of [["#strahovi", '#fRes [data-fear="fpetarde"]', "fear:fpetarde"], ["#higijena", '#hRes [data-care="hnokti"]', "care:hnokti"], ["#problemi", '[data-prob="povlaci"]', "prob:povlaci"], ["#znanje", '[data-art="metoda"]', "art:metoda"]]) {
    await go(h); await pg.locator(sel).first().click(); await pg.waitForSelector("#sheet.open"); await pg.click("#sheetFav"); ok(await pg.getAttribute("#sheetFav", "data-fav") === key && await pg.getAttribute("#sheetFav", "aria-pressed") === "true", `[${lang}] srce u vodiču ${key}`); await pg.click("#sheetBack"); await pg.waitForTimeout(150); }
  await go("#trening"); await pg.evaluate(() => document.querySelector("#dogChip").click()); await pg.waitForTimeout(150); ok(await pg.locator("#sheetFav").isHidden() && await pg.locator("#sheetAsk").isHidden(), `[${lang}] ostali prozori nemaju srce ni AI`); await pg.click("#sheetBack"); await pg.waitForTimeout(150);
  await go("#favoriti"); ok((await keys()).length === 6 && await pg.locator(".favg").count() === 6 && await wide(), `[${lang}] stranica: svih 6 vrsta`);
  await pg.click('[data-favk="fear"]'); ok((await keys()).join() === "fear:fpetarde", `[${lang}] odabir vrste`); await pg.click('[data-favk="*"]');
  await pg.locator("#favRes [data-tprog]").click(); await pg.waitForTimeout(400); ok(await pg.evaluate(() => location.hash) === "#trening" && await pg.locator("#main [id^='prog-']").count() > 0, `[${lang}] program se otvara iz favorita`); await pg.evaluate(() => document.querySelector("[data-seg=vjestine]").click());
  /* trajno, i samo za ovu osobu */
  await pg.waitForTimeout(200); await pg.goto(U + "#favoriti"); await pg.reload(); await pg.waitForSelector("#favRes"); ok((await keys()).length === 6, `[${lang}] favoriti ostaju nakon ponovnog otvaranja`);
  const me = await pg.evaluate(() => CORE.S.me); await pg.evaluate(() => { CORE.save({ id: "p-2", c: "person", name: "Ana", created: Date.now() }); CORE.setMe("p-2"); }); await pg.waitForTimeout(200); ok(await pg.locator("#favEmpty").count() === 1, `[${lang}] drugi ukućan ima svoje favorite`);
  await pg.evaluate(async () => (await import("/js/favs.js")).toggleFav("skill:sjedi")); await pg.evaluate(me => CORE.mergePeople("p-2", me), me); await pg.waitForTimeout(200); ok((await keys()).filter(k => k === "skill:sjedi").length === 1, `[${lang}] spajanje profila ne udvostručuje`);
  await pg.click('#favRes [data-fav="skill:sjedi"]'); await go("#danas"); await go("#favoriti"); ok(!(await keys()).includes("skill:sjedi") && (await keys()).length === 5, `[${lang}] ponovni dodir miče`);
  /* pretraga kad ih je više */
  await pg.evaluate(async () => { const f = await import("/js/favs.js"); for (const k of ["skill:sjedi", "skill:lezi", "skill:dolazak"]) f.toggleFav(k); APP.render(); }); await pg.fill("#fvq", T("petarde", "fireworks")); await pg.waitForTimeout(150); ok((await keys()).includes("fear:fpetarde") && !(await keys()).includes("skill:lezi"), `[${lang}] pretraga favorita`); await pg.fill("#fvq", "");
  /* gumb AI */
  await pg.locator('#favRes [data-ask="skill:lezi"]').click(); await pg.waitForSelector(".askbox"); const href = () => pg.getAttribute(".askbox [data-aiopen]", "href"), q = async () => new URL(await href()).searchParams.get("q"), pickAi = id => pg.click(`.askbox [data-ait="${id}"]`);
  let t = await q(); ok((await href()).startsWith("https://claude.ai/new?q=") && t.includes("Rex") && t.includes(await pg.evaluate(() => CORE.SK.lezi.name)) && !t.includes("get_dog_data") && t.length <= 1500, `[${lang}] AI: gotovo pitanje bez MCP-a`);
  await pickAi("chatgpt"); ok((await href()).startsWith("https://chatgpt.com/?q=") && await q() === t, `[${lang}] AI: ChatGPT dobiva isto pitanje`);
  await pg.evaluate(() => { navigator.clipboard.writeText = x => { window.clip = x; return Promise.resolve(); }; document.querySelector(".askbox [data-aiopen]").addEventListener("click", e => e.preventDefault()); });
  await pickAi("gemini"); ok(await href() === "https://gemini.google.com/app", `[${lang}] AI: Gemini bez pitanja u adresi`); await pg.click(".askbox [data-aiopen]"); await pg.waitForTimeout(80); ok(await pg.evaluate(() => window.clip) === t, `[${lang}] AI: za Gemini se pitanje kopira`);
  await pg.click(".askbox [data-x]"); await pg.waitForTimeout(150); await pg.locator('#favRes [data-ask="skill:lezi"]').click(); await pg.waitForSelector(".askbox"); ok(await pg.getAttribute('.askbox [data-ait="gemini"]', "aria-pressed") === "true", `[${lang}] AI: pamti odabrani alat`); await pickAi("claude");
  if (lang === "en") ok(!/[čćžšđ„]/i.test(t), "[en] pitanje je na engleskom");
  await pg.fill("#askQ", "Moje & pitanje?"); t = await q(); ok(t.startsWith("Moje & pitanje?") && await pg.locator("#askAll").textContent() === t, `[${lang}] AI: vlastito pitanje, a prikaz je jednak poslanom`);
  ok(await pg.evaluate(() => document.querySelector(".askbox").scrollWidth <= innerWidth), `[${lang}] AI prozor nije širi od zaslona`);
  await pg.click('.askbox [data-leave="mcp"]'); await pg.waitForTimeout(500); ok(await pg.evaluate(() => location.hash) === "#mcp" && !await pg.locator(".askbox").count(), `[${lang}] AI: vodi na spajanje MCP-a`);
  /* iz otvorenog vodiča, uz uključen MCP: zatvaranje ostavlja vodič otvorenim */
  await pg.evaluate(() => CORE.save({ id: "mcp_cfg", c: "mcp", sid: "x".repeat(24), key: "A".repeat(43) })); await go("#strahovi"); await pg.locator('#fRes [data-fear="fpetarde"]').click(); await pg.click("#sheetAsk"); await pg.waitForSelector(".askbox"); t = await q();
  ok(t.includes("get_dog_data") && /1\/7/.test(t), `[${lang}] AI: uz MCP traži podatke o psu i zna razinu`); await pickAi("pi"); ok(!(await pg.locator("#askAll").textContent()).includes("get_dog_data"), `[${lang}] AI: alat bez MCP-a ne dobiva uputu za MCP`); await pg.click(".askbox [data-x]"); await pg.waitForTimeout(200); ok(await pg.locator("#sheet.open").count() === 1, `[${lang}] vodič ostaje otvoren`);
  await pg.click("#sheetAsk"); await pg.waitForSelector(".askbox"); await pg.evaluate(() => history.back()); await pg.waitForTimeout(250); ok(!await pg.locator(".askbox").count() && await pg.locator("#sheet.open").count() === 1, `[${lang}] Natrag zatvara samo AI prozor`);
  const bad = await pg.evaluate(async () => { const a = await import("/js/askai.js"), d = window.D, out = []; for (const [k, l] of [["skill", d.skills], ["prog", d.programs], ["care", d.care], ["fear", d.fears], ["prob", d.problems], ["art", d.articles]]) for (const x of l) { const t = a.askText(k + ":" + x.id, "?", true); if (/undefined|NaN|\[object/.test(t) || t.length >= 1500) out.push(k + ":" + x.id); } return out; });
  ok(!bad.length, `[${lang}] pitanje radi za svaku stavku ${bad}`);
  await ctx.close();
}
await br.close(); srv.close();
if (errs.length) { console.error("✗ " + errs.join("\n✗ ")); process.exit(1); }
console.log(`OK: ${n} provjera`);
