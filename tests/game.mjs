// Brodske Šape: uvoz JSON napretka, veza kodom, knjiga bodova (faza 3: aktivnosti umjesto ukupnog XP-a) i most.html.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
const root = join(import.meta.dirname, "..", "public");
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  // lažni poslužitelj igre (isti API kao brodske-sape.paw-to-paw.com)
  if (p.startsWith("/api/")) {
    let body = ""; for await (const c of req) body += c;
    const j = body ? JSON.parse(body) : {}, send = (code, o) => { res.writeHead(code, {"content-type": "application/json"}); res.end(JSON.stringify(o)); };
    const auth = req.headers.authorization === "Bearer t0ken-t0ken-t0ken-t0ken";
    if (p === "/api/link" && req.method === "POST") { game.linkBody = j; if (j.code !== "123456") return send(404, {error: "Kod ne postoji ili je istekao."}); return send(200, {token: "t0ken-t0ken-t0ken-t0ken", dogId: "moj", summary: {started: false}, imported: {kind: "uvoz", xp: Math.min(j.xp, 3000), bones: Math.round(j.xp / 2), appXp: j.xp}, mojPas: true}); }
    if (p === "/api/xp" && req.method === "POST" && auth) { game.xp.push(j.xp); return send(200, {ok: true, reward: null}); }
    // knjiga bodova (faza 3); game.noLedger = poslužitelj bez knjige (vlastiti Node server)
    const ledger = {ukupno: {xp: 73, bones: 57, km: 3.5, aktivnosti: 1}, danas: {xp: 73, bones: 57, km: 3.5, treninga: 1}, strop: {xp: 250, bones: 200, km: 10, treninga: 5}, niz: 1};
    if (p === "/api/aktivnosti" && req.method === "POST" && auth && !game.noLedger) { game.items.push(...j.items); return send(200, {ok: true, results: j.items.map(a => ({id: a.id, status: "ok", xp: 10, bones: 5, reward: {id: "k-" + a.id, kind: a.kind, xp: 10, bones: 5}})), nizovi: [], ...ledger}); }
    if (p === "/api/knjiga" && auth && !game.noLedger) { game.ledgerReads++; return send(200, {ok: true, ...ledger, zapisi: [{id: "w-x", vrsta: "walk", at: Date.now(), km: 3.5, xp: 73, bones: 57}, {id: "w-y", vrsta: "walk", at: Date.now(), xp: 0, bones: 0, odbijeno: "prebrzo"}]}); }
    if ((p === "/api/aktivnosti" || p === "/api/knjiga") && auth) return send(404, {error: "Nepoznata API putanja."});
    if (p === "/api/progress/moj" && auth) return send(200, {dogId: "moj", started: true, player: "Tester", xp: 640, bones: 320, questsDone: 1, questsTotal: 41, achievements: ["povezan"], skills: {nos: 1}});
    if (p === "/api/link" && req.method === "DELETE" && auth) { game.unlinked = true; return send(200, {ok: true}); }
    res.writeHead(404); return res.end();
  }
  try { const b = await readFile(join(root, p)); res.writeHead(200, {"content-type": TYPES[extname(p)] || "application/octet-stream"}); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8796);
const game = {xp: [], items: [], ledgerReads: 0};
const errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  for (const lang of ["hr", "en"]) {
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(`http://localhost:8796/?lang=${lang}`); await pg.waitForTimeout(600);
    await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Roxy");
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
    // najava igre na vrhu stranice Danas dok igra nije povezana
    await pg.goto("http://localhost:8796/#danas"); await pg.waitForTimeout(400);
    const promo = pg.locator("#gamePromo"), box = await promo.boundingBox().catch(() => null);
    ok(box && box.y < 160 && box.height <= 64, `[${lang}] najava igre: na vrhu i niska (${JSON.stringify(box)})`);
    ok(await promo.getAttribute("href") === "https://brodske-sape.paw-to-paw.com" + (lang === "en" ? "/en/" : "/") && await promo.getAttribute("target") === "_blank", `[${lang}] najava igre: otvara igru`);
    if (process.env.SHOTS) for (const [w, h, theme] of [[390, 844, "light"], [390, 844, "dark"], [320, 640, "light"], [1200, 800, "light"]]) { await pg.setViewportSize({width: w, height: h}); await pg.emulateMedia({colorScheme: theme}); await pg.waitForTimeout(300); await pg.screenshot({path: join(process.env.SHOTS, `najava-${lang}-${w}-${theme}.png`)}); }
    await pg.setViewportSize({width: 390, height: 860});
    // povezivanje u drugoj kartici (igra) makne najavu bez osvježavanja; bez veze se vraća
    const tab = await ctx.newPage(); await tab.goto("http://localhost:8796/icons/mark.svg");
    const key = "sapa.gameLink_" + await pg.evaluate(() => window.CORE.dog().id);
    await tab.evaluate(k => localStorage.setItem(k, JSON.stringify({base: "http://localhost:8796", token: "x", gameDog: "moj", at: Date.now(), syncAt: Date.now()})), key); await pg.waitForTimeout(300);
    ok(await promo.count() === 0, `[${lang}] najava igre: nestaje čim se igra poveže`);
    await pg.reload(); await pg.waitForSelector(".quick"); ok(await promo.count() === 0, `[${lang}] najava igre: povezana, ni poslije je nema`);
    await tab.evaluate(k => localStorage.removeItem(k), key); await tab.close();
    await pg.reload(); await pg.waitForSelector(".quick"); ok(await promo.count() === 1, `[${lang}] najava igre: bez veze se vraća`);
    await pg.goto("http://localhost:8796/#vise"); await pg.waitForTimeout(300);
    ok(await pg.locator('a.tile[href="#igra"]').count() === 1, `[${lang}] Više: pločica Brodske Šape`);
    await pg.goto("http://localhost:8796/#igra"); await pg.waitForTimeout(400);
    const dump = { roxy: { name: "Vex", data: { bones: 2366, xp: 3054, quests: { naocale: { status: "done" }, buhtle: { status: "done" }, splav: { status: "open" } }, achievements: ["most", "sava"], skills: { brzina: 2, nos: 1, kopac: 1 }, stats: {} } } };
    await pg.click("#main details summary");
    await pg.fill("#gmJson", JSON.stringify(dump)); await pg.click("#gmImport"); await pg.waitForTimeout(500);
    const g = await pg.evaluate(() => window.CORE.list("game")[0]);
    ok(g && g.gameDog === "roxy" && g.xp === 3054 && g.bones === 2366 && g.quests === 2 && g.achievements.length === 2 && g.skills.length === 3, `[${lang}] uvezen napredak (${JSON.stringify(g && {xp:g.xp, bones:g.bones, quests:g.quests})})`);
    const txt = await pg.locator("#main").innerText();
    ok(lang === "en" ? /Level 9|Guardian|old hand/i.test(txt) || /3054 XP/.test(txt) : /3054 XP/.test(txt) && /kosti|kostiju/i.test(txt), `[${lang}] prikaz razine i statistike`);
    ok(await pg.locator("#gmJson").count() === 0 || txt.length > 100, `[${lang}] stranica prikazana`);
    await pg.goto("http://localhost:8796/#danas"); await pg.waitForTimeout(500);
    ok(await pg.locator('a.card[href="#igra"]').count() === 1, `[${lang}] Danas: kartica igre`);
    // pogrešan unos ne ruši stranicu
    await pg.goto("http://localhost:8796/#igra"); await pg.waitForTimeout(400);
    await pg.click("#main details summary");
    await pg.fill("#gmJson", "nije json"); await pg.click("#gmImport"); await pg.waitForTimeout(200);
    ok(await pg.locator("#main h1").count() === 1, `[${lang}] nevaljan JSON: stranica ostaje`);
    // veza kodom iz igre: pas i XP idu igri, napredak iz igre stiže u aplikaciju
    await pg.fill("#gmLinkBase", "http://localhost:8796");
    await pg.fill("#gmCode", "999 999"); await pg.click("#gmLink"); await pg.waitForTimeout(400);
    ok(await pg.locator("#gmLinkCard").count() === 1, `[${lang}] pogrešan kod: veza nije napravljena`);
    // aktivnost prije povezivanja: pokriva je jednokratni uvoz XP-a, ne šalje se ponovno
    await pg.evaluate(() => { const C = window.CORE, d = C.dog(), t = Date.now(); C.save({id: "stara", c: "walk", dog: d.id, start: t - 3 * 3600e3, end: t - 2 * 3600e3, dur: 3600, dist: 4000, track: Array.from({length: 30}, (_, i) => [45.1 + i / 1e4, 18 + i / 1e4]), source: "gps"}); });
    await pg.fill("#gmCode", "123 456"); await pg.click("#gmLink");
    await pg.waitForSelector("#gmLinked", {timeout: 8000}).catch(() => {}); await pg.waitForTimeout(300);
    ok(game.linkBody && game.linkBody.pas && game.linkBody.pas.ime === "Roxy" && typeof game.linkBody.xp === "number" && game.linkBody.pas.look && game.linkBody.pas.look.c1, `[${lang}] igra dobije psa i XP (${JSON.stringify(game.linkBody && game.linkBody.pas)})`);
    ok(await pg.locator("#gmLinked").count() === 1, `[${lang}] prikaz povezanog psa`);
    // nove aktivnosti nakon povezivanja idu u knjigu bodova (sažetak, bez trase)
    await pg.evaluate(() => { const C = window.CORE, d = C.dog(), t = Date.now(); C.save({id: "nova", c: "walk", dog: d.id, start: t - 70 * 60e3, end: t - 20 * 60e3, dur: 3000, dist: 3500, track: Array.from({length: 40}, (_, i) => [45.1 + i / 1e4, 18 + i / 1e4]), source: "android"}); C.save({id: "ses1", c: "ses", dog: d.id, at: t - 5 * 60e3, sk: "sjedni", n: 8, ok: 7, dur: 240}); C.save({id: "ses0", c: "ses", dog: d.id, at: t - 4 * 60e3, sk: "sjedni", n: 2, ok: 2, dur: 60}); });
    await pg.click("#gmSync"); await pg.waitForFunction(() => !document.querySelector("#gmSync") || !document.querySelector("#gmSync").disabled, null, {timeout: 8000}).catch(() => {}); await pg.waitForTimeout(500);
    const w = game.items.find(a => a.id === "w-nova"), s1 = game.items.find(a => a.id === "s-ses1");
    ok(w && w.kind === "walk" && w.km === 3.5 && w.gps === true && w.pts === 40 && !("track" in w), `[${lang}] knjiga: šetnja kao sažetak (${JSON.stringify(w)})`);
    ok(s1 && s1.kind === "training" && s1.reps === 8 && s1.dur === 240, `[${lang}] knjiga: trening (${JSON.stringify(s1)})`);
    ok(!game.items.some(a => a.id === "w-stara" || a.id === "s-ses0"), `[${lang}] knjiga: bez stare šetnje i treninga s manje od 3 ponavljanja (${game.items.map(a => a.id)})`);
    ok(game.xp.length === 0, `[${lang}] knjiga: ukupni XP se više ne šalje`);
    const n0 = game.items.length; await pg.click("#gmSync"); await pg.waitForTimeout(700);
    ok(game.items.length === n0, `[${lang}] knjiga: ista aktivnost se ne šalje dvaput`);
    ok(await pg.locator("#gmLedger").count() === 1 && /3\.5/.test(await pg.locator("#gmLedger").innerText()), `[${lang}] knjiga: prikaz bodova`);
    await pg.waitForTimeout(400);
    ok(/prebrz|too fast/i.test(await pg.locator("#gmLedger").innerText()), `[${lang}] knjiga: razlog odbijene aktivnosti`);
    // poslužitelj igre bez knjige (Node): kao prije, ukupni XP
    game.noLedger = true; await pg.click("#gmSync"); await pg.waitForTimeout(800); game.noLedger = false;
    ok(game.xp.length === 1, `[${lang}] bez knjige: šalje se ukupni XP`);
    const g2 = await pg.evaluate(() => window.CORE.list("game")[0]);
    ok(g2 && g2.gameDog === "moj" && g2.xp === 640 && g2.quests === 1, `[${lang}] napredak iz igre (${JSON.stringify(g2 && {d: g2.gameDog, xp: g2.xp})})`);
    pg.once("dialog", dl => dl.accept()); await pg.click("#gmUnlink"); await pg.waitForTimeout(500);
    ok(game.unlinked && await pg.locator("#gmLinkCard").count() === 1, `[${lang}] prekid veze`);
    game.linkBody = null; game.xp = []; game.items = []; game.unlinked = false;
    // most.html: igra na istom uređaju vidi pse iz aplikacije i poveže ih bez otvaranja aplikacije
    const most = await pg.evaluate(() => new Promise(res => {
      const f = document.createElement("iframe"); f.src = "/most.html"; document.body.appendChild(f);
      const n = 7, out = {};
      addEventListener("message", e => {
        if (e.data?.most !== "paw-to-paw" || e.data.n !== n) return;
        if (e.data.t === "psi") { out.psi = e.data.psi; f.contentWindow.postMessage({t: "povezi", id: e.data.psi[0].id, kod: "123456", n}, location.origin); }
        else { out.rez = e.data; res(out); }
      });
      const t = setInterval(() => !out.psi && f.contentWindow.postMessage({t: "psi", n}, location.origin), 500);
      setTimeout(() => { clearInterval(t); res(out); }, 15000);
    }));
    ok(most.psi && most.psi[0] && most.psi[0].ime === "Roxy" && typeof most.psi[0].xp === "number", `[${lang}] most: psi iz aplikacije (${JSON.stringify(most.psi)})`);
    ok(most.rez && most.rez.t === "povezano" && game.linkBody && game.linkBody.pas.ime === "Roxy", `[${lang}] most: povezivanje bez otvaranja aplikacije (${JSON.stringify(most.rez)})`);
    await pg.goto("http://localhost:8796/#igra"); await pg.reload(); await pg.waitForTimeout(800);
    ok(await pg.locator("#gmLinked").count() === 1, `[${lang}] most: aplikacija vidi vezu`);
    if (await pg.locator("#gmUnlink").count()) { pg.once("dialog", dl => dl.accept()); await pg.click("#gmUnlink"); await pg.waitForTimeout(400); }
    game.linkBody = null; game.xp = []; game.unlinked = false;
    // automatsko spajanje: igra otvori aplikaciju s kodom, korisnik samo potvrdi
    await pg.goto("http://localhost:8796/#igra&kod=123456&igra=" + encodeURIComponent("http://localhost:8796")); await pg.waitForTimeout(700);
    ok(await pg.locator("#gmAuto").count() === 1 && !/kod=/.test(await pg.evaluate(() => location.hash)), `[${lang}] otvaranje iz igre: kartica za potvrdu`);
    await pg.click("#gmAutoGo"); await pg.waitForTimeout(800);
    ok(game.linkBody && game.linkBody.code === "123456" && await pg.locator("#gmLinked").count() === 1, `[${lang}] otvaranje iz igre: povezano jednim dodirom`);
    pg.once("dialog", dl => dl.accept()); await pg.click("#gmUnlink"); await pg.waitForTimeout(400);
    game.linkBody = null; game.xp = []; game.unlinked = false;
    await ctx.close();
  }
} catch (e) { errs.push(String(e.stack || e)); }
await browser.close(); srv.close();
if (errs.length) { console.error(errs.map(x => "✗ " + x).join("\n")); process.exit(1); }
console.log("Brodske Šape: test uvoza i veze OK"); process.exit(0);
