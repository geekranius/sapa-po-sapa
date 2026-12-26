// AI pratitelj: hitni znakovi, namjere, redoslijed odgovora, izgled, pomicanje, vlastiti AI i Nomi (lažni poslužitelji).
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { urgentOf, intentOf, keyQuery, nomiText, normCfg, engineOf, wants, CHARS, HATS, NOMI_MAX } from "../public/js/companion-core.js";
import { charSVG } from "../public/js/companion-art.js";
const errs = []; let n = 0; const ok = (c, m) => { n++; c ? console.log("✓", m) : (errs.push(m), console.log("✗", m)); };

for (const [q, k] of [["Pojeo je čokoladu!", "poison"], ["my dog ate grapes", "poison"], ["ne može disati", "vet"], ["He can't breathe", "vet"], ["udario ga auto", "vet"], ["ima napuhan trbuh", "vet"], ["having a seizure", "vet"], ["povraća od jutra", "sick"], ["ne želi jesti", "sick"], ["he won’t eat", "sick"], ["kako naučiti sjedi", ""], ["pas u panici od petardi", ""], ["voli grickalice", ""]]) ok(urgentOf(q) === k, `hitno: ${q} → ${k || "ne"}`);
for (const [q, k] of [["Što danas?", "today"], ["What’s on today?", "today"], ["bok", "hello"], ["hvala ti", "thanks"], ["tko si ti", "who"], ["što danas jesti ne smije", "today"], ["kako vježbati opoziv", ""]]) ok(intentOf(q) === k, `namjera: ${q} → ${k || "pitanje"}`);
ok(keyQuery("Kako da prestane vući") === "Kako da vući" && keyQuery("pomoć") === "pomoć", "iz pitanja ostaju važne riječi");
ok(wants("gdje je kliker") === "app" && wants("kad je bio cijepljen") === "mine" && wants("boji se vode") === "", "što pitanje traži");
const long = "a".repeat(395); ok(nomiText("Kako sjedi?", "Pas: Rex", "Humano").startsWith("[Pas: Rex. Humano] ") && nomiText(long, "Pas: Rex", "Humano") === long && nomiText("b".repeat(900), "x", "y").length === NOMI_MAX, "poruka za Nomi stane u 400 znakova");
{ const c = normCfg({who: "zmaj", hat: "x", c1: "red", size: 999, x: -4, engine: "?", name: " " + "i".repeat(60)}); ok(c.who === "pup" && c.hat === "" && c.c1 === "#c98b4e" && c.size === 112 && c.x === 0 && c.engine === "" && c.name.length === 24, "neispravne postavke se poprave"); }
ok(engineOf({engine: ""}, false) === "app" && engineOf({engine: ""}, true) === "ai" && engineOf({engine: "app"}, true) === "app" && engineOf({engine: "nomi"}, false) === "app" && engineOf({engine: "nomi", nomi: {key: "k", id: "i"}}, true) === "nomi", "tko odgovara");
ok(engineOf({engine: "cf"}, false) === "app" && engineOf(normCfg({engine: "cf", cfOk: "da"}), false) === "app" && engineOf({engine: "cf", cfOk: true}, true) === "cf", "besplatni AI nikad bez pristanka");
ok(CHARS.every(who => HATS.every(hat => { const s = charSVG({who, hat, c1: "#8d99ae", c2: "#ff6a47"}); return s.startsWith("<svg") && !/NaN|undefined/.test(s); })), "svi likovi sa svim dodacima");

const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(8829);
const U = "http://localhost:8829/", shots = process.env.SHOTS, br = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function run(lang) {
  const hr = lang === "hr", ctx = await br.newContext({ locale: hr ? "hr-HR" : "en-GB", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: shots ? 2 : 1 }), pg = await ctx.newPage(), T = (c, m) => ok(c, `[${lang}] ${m}`);
  pg.setDefaultTimeout(10000); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await ctx.addInitScript(() => localStorage.setItem("sapa.dog2d", "true"));
  const sent = []; let nomiFail = "";
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await ctx.route("https://api.groq.com/**", r => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); sent.push(["groq", r.request().headers(), r.request().postDataJSON()]); return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "Odgovor <img src=x onerror=alert(1)> **AI**" } }] }) }); });
  await ctx.route("https://api.nomi.ai/**", r => { const q = r.request(); if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); sent.push(["nomi", q.headers(), q.method() === "POST" ? q.postDataJSON() : q.url()]);
    if (nomiFail && q.method() === "POST") return r.fulfill({ status: 400, headers: cors, contentType: "application/json", body: JSON.stringify({ error: { type: nomiFail } }) });
    return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(q.method() === "POST" ? { replyMessage: { text: "Nomi kaže bok" } } : { nomis: [1, 2].map(i => ({ uuid: `0000000${i}-0000-4000-8000-000000000000`, name: "Lik" + i })) }) }); });
  let cf = [200, { text: "Besplatni <img src=y> **odgovor**" }];
  let freeAi = false; await ctx.route("**/api/config", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ freeAi }) }));
  await ctx.route("**/api/companion/ask", r => { sent.push(["cf", {}, r.request().postDataJSON()]); return r.fulfill({ status: cf[0], contentType: "application/json", body: JSON.stringify(cf[1]) }); });
  await ctx.route(/chatgpt\.com|gemini\.google\.com/, r => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(500); T(!await pg.locator("#cmp").count(), "nema ga prije ulaska u aplikaciju");
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  await pg.evaluate(() => { const t = document.querySelector("#tour"); t && t.remove(); });
  const cfg = () => pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.comp") || "{}")), box = s => pg.locator(s).boundingBox(), snap = k => shots && pg.screenshot({ path: `${shots}/${lang}-${k}.png` });
  const to = async h => { await pg.goto(U + "?lang=" + lang + "#" + h); await pg.waitForTimeout(350); }, last = () => pg.locator("#cpLog .msg").last();
  const say = async q => { await pg.fill("#cpIn", q); await pg.click("#cpF button"); await pg.waitForFunction(() => !document.querySelector(".cpwait")); await pg.waitForTimeout(150); return last().innerText(); };

  /* na svakoj stranici, iznad izbornika i iznad otvorene vježbe */
  for (const h of ["danas", "hrana", "vise"]) { await to(h); const b = await box("#cmp"), nav = await box("#nav"); T(b && b.x >= 0 && b.x + b.width <= 390 && b.y + b.height <= nav.y, `vidi se na #${h}, iznad izbornika`); }
  await to("trener"); T(await pg.locator("#cmp").isHidden(), "ne smeta razgovoru s AI trenerom"); await to("trening");
  await pg.evaluate(() => document.querySelector("[data-skill]").click()); await pg.waitForTimeout(400); const title = await pg.locator("#sheetTitle").innerText();
  await pg.click("#cmp"); await pg.waitForSelector(".cppanel"); T(await pg.locator("#cpQ .chip").first().innerText() === title, "zna koja je vježba otvorena"); await snap("razgovor");
  /* odgovori iz aplikacije */
  let c0, a = await say(hr ? "Kako da prestane vući na povodcu?" : "How do I stop pulling on the lead?"); T((hr ? /Vuče na povodcu/ : /Pulls on the lead/).test(a), "vuče na povodcu → plan"); await snap("odgovor");
  a = await say(hr ? "kako mu rezati nokte" : "how do I trim nails"); T((hr ? /noktiju/ : /nails/i).test(a.split("\n")[0]), "nokti → vodič");
  a = await say(hr ? "gdje promijeniti jezik" : "where do I change the language"); T((hr ? /Jezik aplikacije/ : /App language/).test(a), "jezik → postavke");
  a = await say(hr ? "pojeo je čokoladu" : "he ate chocolate"); T(await last().locator(".cpurg").count() === 1 && (hr ? /odmah nazovi veterinara/ : /call a vet right away/).test(a), "otrov: prvo veterinar"); await snap("hitno");
  a = await say("xqzwv"); T((hr ? /nemam ništa/ : /nothing about that/).test(a), "ne izmišlja kad ne zna"); T(!sent.length, "ništa se ne šalje bez spojenog AI-a");
  /* drugi AI: gotovo pitanje s osnovnim podacima, ništa se ne šalje dok se ne otvori */
  await say(hr ? "kako mu rezati nokte" : "how do I trim nails"); await last().locator("[data-cpext]").click(); await last().locator("[data-ait=chatgpt]").click(); const href = decodeURIComponent(await last().locator("[data-aiopen]").getAttribute("href")); T(href.startsWith("https://chatgpt.com/?q=") && /Rex/.test(href) && (hr ? /nokte/ : /nails/).test(href), "ChatGPT s gotovim pitanjem"); await snap("drugi-ai");
  await last().locator("[data-ait=gemini]").click(); T(/gemini\.google\.com/.test(await last().locator("[data-aiopen]").getAttribute("href")) && (hr ? /kopirati/ : /copied/).test(await last().locator("[data-aihow]").innerText()), "Gemini: pitanje se kopira");
  /* dok ga poslužitelj nema, besplatni AI se nigdje ne nudi, ni uz stari pristanak */
  T(!await pg.locator("[data-cpcf]").count(), "ugašen besplatni AI: nema gumba"); await pg.click("#cpX"); await pg.waitForTimeout(200); await pg.evaluate(() => localStorage.setItem("sapa.comp", JSON.stringify({ engine: "cf", cfOk: true }))); await to("pratitelj"); await pg.reload(); await pg.waitForTimeout(500); T(!await pg.locator("[name=cpE][value=cf]").count() && await pg.isChecked("[name=cpE][value=app]"), "ugašen besplatni AI: nema ga u izboru"); await snap("ugaseno");
  await pg.evaluate(() => localStorage.removeItem("sapa.comp")); freeAi = true; await to("trening"); await pg.reload(); await pg.waitForTimeout(500); await pg.click("#cmp"); await pg.waitForSelector(".cppanel"); await say(hr ? "kako mu rezati nokte" : "how do I trim nails");
  /* besplatni AI: prvo pristanak, pa odgovor; na limitu odgovara aplikacija */
  await last().locator("[data-cpcf]").click(); await pg.waitForSelector("[data-cpok]"); T(!sent.length && /Cloudflare/.test(await last().innerText()), "prije pristanka se ništa ne šalje"); await snap("pristanak"); await pg.click("[data-cpok]"); await pg.waitForFunction(() => /Besplatni/.test(document.querySelector("#cpLog").innerText)); await pg.waitForTimeout(150);
  { const q = sent[0][2]; T(sent.length === 1 && q.consent === true && q.lang === lang && q.dog.name === "Rex" && q.msgs[q.msgs.length - 1].role === "user" && (hr ? /noktiju/ : /nails/i).test(q.src) && !/Test/.test(JSON.stringify(q)), "šalje se pitanje, osnovno o psu i vodič, bez imena vlasnika"); }
  T(!await pg.locator("#cpLog img[src=y]").count() && (hr ? /može pogriješiti/ : /can make mistakes/).test(await last().innerText()) && (await cfg()).cfOk === true && /Cloudflare/.test(await pg.locator("#cpEng").innerText()), "odgovor je običan tekst uz napomenu"); await snap("besplatni");
  await say(hr ? "hvala" : "thanks"); T(sent.length === 1, "pozdravi ne troše limit"); cf = [429, { error: "day" }]; a = await say(hr ? "vuče na povodcu" : "pulls on the lead"); T((hr ? /potrošeni/ : /used up/).test(a) && await last().locator("[data-cpm]").count() > 0, "potrošen limit: odgovara aplikacija"); await snap("limit");
  await pg.click("#cpX"); await pg.waitForTimeout(200); await to("pratitelj"); T(await pg.isChecked("[name=cpE][value=cf]"), "besplatni AI je odabran"); await pg.locator("#cpEngC").scrollIntoViewIfNeeded(); await snap("tko"); await pg.click("#cpCfX"); await pg.waitForTimeout(100); c0 = await cfg(); T(c0.cfOk === false && c0.engine === "" && await pg.isChecked("[name=cpE][value=app]"), "povlačenje pristanka");
  await pg.check("[name=cpE][value=cf]"); T((await cfg()).cfOk === false && await pg.locator("#cpCfOk").isVisible(), "i na stranici traži pristanak"); await pg.reload(); await pg.waitForTimeout(500); sent.length = 0;
  await to("trening"); await pg.evaluate(() => document.querySelector("[data-skill]").click()); await pg.waitForTimeout(400); await pg.click("#cmp"); await pg.waitForSelector(".cppanel");
  /* gumb iz odgovora zatvara razgovor i otvara vodič; Natrag zatvara samo razgovor */
  await say(hr ? "boji se petardi" : "scared of fireworks"); await last().locator("[data-cpm$=':m']").click(); await pg.waitForTimeout(700); T(!await pg.locator(".cpbox").count() && await pg.locator("#sheet.open").count() === 1 && await pg.locator("#sheetTitle").innerText() !== title, "gumb iz odgovora otvara vodič");
  await pg.click("#cmp"); await pg.waitForSelector(".cppanel"); T(await pg.locator("#cpLog .msg.me").count() === 1, "razgovor ostaje dok je aplikacija otvorena"); await pg.goBack(); await pg.waitForTimeout(250); T(!await pg.locator(".cpbox").count() && await pg.locator("#sheet.open").count() === 1, "Natrag zatvara samo razgovor");
  /* sesija treninga: bez gumba */
  await to("trening"); await pg.evaluate(() => { const b = document.createElement("button"); b.dataset.start = "sjedi"; document.querySelector("#main").append(b); b.click(); }); await pg.waitForTimeout(400); T(await pg.locator("#cmp").isHidden(), "tijekom treninga se makne"); await pg.reload(); await pg.waitForTimeout(500);
  /* povlačenje pomiče i ne otvara razgovor */
  await to("vise"); const b0 = await box("#cmp"); await pg.mouse.move(b0.x + 30, b0.y + 30); await pg.mouse.down(); await pg.mouse.move(b0.x - 170, b0.y - 270, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(100); const b1 = await box("#cmp");
  T(Math.abs(b1.x - b0.x + 200) < 4 && Math.abs(b1.y - b0.y + 300) < 4 && !await pg.locator(".cpbox").count(), "povlačenje ga pomiče"); await pg.reload(); await pg.waitForSelector("#cmp"); const b2 = await box("#cmp"); T(Math.abs(b2.x - b1.x) < 2 && Math.abs(b2.y - b1.y) < 2, "mjesto se pamti");
  /* izgled */
  await to("pratitelj"); await snap("izgled"); await pg.click("[data-cpw=fox]"); await pg.click("[data-cph=glasses]"); await pg.click('[data-cpc=c1][data-v="#4aa3c7"]'); await pg.fill("#cpN", "Lili <b>"); await pg.locator("#cpN").blur(); await pg.waitForTimeout(100);
  let c = await cfg(); T(c.who === "fox" && c.hat === "glasses" && c.c1 === "#4aa3c7" && c.name === "Lili <b>", "lik, dodatak, boja i ime");
  await pg.click("[data-cpw=dog]"); await pg.waitForTimeout(150); T(await pg.locator("#cpP [data-rig]").count() === 1, "avatar vlastitog psa"); await to("vise"); T(await pg.locator("#cmp svg.dog").count() === 1, "gumb ima lice psa"); await snap("moj-pas");
  await to("pratitelj"); await pg.click("[data-cpw=custom]"); await pg.waitForSelector("#avSave"); await pg.click("#avSave"); await pg.waitForTimeout(400); c = await cfg(); T(c.who === "custom" && c.look && c.look.build, "drugi pas iz uređivača izgleda");
  T(await pg.evaluate(() => window.CORE.dog().look === undefined || window.CORE.dog().name === "Rex"), "vlastiti pas se pritom ne mijenja");
  await pg.uncheck("#cpOn"); await to("vise"); T(await pg.locator("#cmp").isHidden(), "može se sakriti"); await to("pratitelj"); await pg.click("#cpTalk"); await pg.waitForSelector(".cppanel"); T(true, "i skriven odgovara sa svoje stranice"); await pg.click("#cpX"); await pg.waitForTimeout(200); await pg.check("#cpOn");
  /* vlastiti AI: kontekst ide pružatelju, odgovor se ispisuje kao tekst */
  await pg.evaluate(() => localStorage.setItem("sapa.ai", JSON.stringify({ provider: "groq", key: "test-kljuc", model: "", base: "" }))); await to("danas"); await pg.click("#cmp"); await pg.waitForSelector(".cppanel"); a = await say(hr ? "pojeo je čokoladu" : "he ate chocolate");
  const g = sent.find(x => x[0] === "groq"); T(g && g[1].authorization === "Bearer test-kljuc" && g[2].model === "openai/gpt-oss-120b" && /AVSAB/.test(g[2].messages[0].content) && /Rex/.test(g[2].messages[1].content), "Groq dobiva pravila i podatke o psu");
  T(/<img src=x/.test(a) && !await pg.locator("#cpLog img[src=x]").count() && await last().locator(".cpurg").count() === 1, "odgovor AI-a je običan tekst, a upozorenje ostaje");
  /* Nomi */
  await pg.click("#cpX"); await pg.waitForTimeout(200); await to("pratitelj"); await pg.check("[name=cpE][value=nomi]"); await pg.fill("#cpNK", "nomi-kljuc"); await pg.click("#cpNomi button[type=submit]"); await pg.click("[data-cpn='1']"); await pg.waitForTimeout(150); c = await cfg(); T(c.engine === "nomi" && c.nomi.name === "Lik2", "Nomi se spaja i bira"); await snap("nomi");
  await pg.click("#cpTalk"); await pg.waitForSelector(".cppanel"); a = await say(hr ? "kako si danas raspoložen" : "how are you feeling"); const m = sent.filter(x => x[0] === "nomi").pop(); T(m[1].authorization === "nomi-kljuc" && m[2].messageText.length <= 400 && /Rex/.test(m[2].messageText) && /Nomi kaže bok/.test(a), "Nomi odgovara");
  nomiFail = "LimitExceeded"; a = await say(hr ? "boji se petardi" : "scared of fireworks"); T((hr ? /Potrošene su današnje poruke/ : /messages on your Nomi account are used up/).test(a) && await last().locator("[data-cpm]").count() > 0, "kad Nomi stane, odgovara aplikacija");
  await pg.click("#cpX"); await pg.setViewportSize({ width: 1280, height: 800 }); await to("danas"); const w = await box("#cmp"); T(w.x + w.width <= 1280 && w.y + w.height <= 800, "računalo"); await snap("racunalo");
  await ctx.close();
}
await Promise.all(["hr", "en"].map(l => run(l).catch(e => errs.push(`[${l}] ${e.message}`))));
await br.close(); srv.close();
if (errs.length) { console.error("GREŠKE:\n" + errs.join("\n")); process.exit(1); } console.log(`OK: ${n} provjera`);
