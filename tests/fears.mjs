// Strahovi: potpunost vodiča (koraci, 3D upute, crteži, videi), pravila razina, zvukovi, stranica i pretraga na oba jezika, 3D prizori na psima različite građe.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { NEED, progress } from "../public/js/fear-core.js";
import { KINDS, START, gainOf, samples } from "../public/js/fear-sounds.js";
const errs = []; let n = 0; const ok = (c, m) => { n++; c ? console.log("✓", m) : errs.push(m); };

/* pravila razina */
let at = 0; const R = (...a) => a.map(r => typeof r === "number" ? { id: "r" + ++at, at, set: r } : { id: "r" + ++at, at, r }), C = Array(NEED).fill("calm");
ok(progress([], 5).lv === 0, "bez zapisa: prva razina");
ok(progress(R(...C), 5).lv === 1 && progress(R(...C), 5).event === "up", "tri mirna puta: sljedeća razina");
ok(progress(R("calm", "calm", "tense", "calm"), 5).lv === 0 && progress(R("calm", "calm", "tense", "calm"), 5).run === 1, "napet pas: brojanje iznova");
ok(progress(R(...C, "panic"), 5).lv === 0 && progress(R("panic"), 5).event === "far", "panika: razina natrag, na prvoj savjet za veći razmak");
ok(progress(R(...C, ...C), 2).done && !progress(R(...C, ...C, "panic"), 2).done, "zadnja razina: svladano, a panika ponovno otvara plan");
ok(progress(R(3, "calm"), 5).lv === 3 && progress(R(9), 5).done, "vlastiti odabir razine");
const mix = R("calm", "calm", "calm", "tense"); ok(JSON.stringify(progress([...mix].reverse(), 5)) === JSON.stringify(progress(mix, 5)), "redoslijed zapisa s drugih uređaja ne mijenja razinu");
/* zvukovi */
for (const k of Object.keys(KINDS)) { const s = samples(k, 16000); let m = 0, bad = 0; for (const v of s) { if (!Number.isFinite(v)) bad++; m = Math.max(m, Math.abs(v)); } ok(!bad && m > .85 && m <= .901 && s.length > 16000 * 4, "zvuk " + k); }
ok(gainOf(START) < .01 && gainOf(100) === 1 && gainOf(20) < gainOf(21), "zvuk kreće jako tiho i raste postupno");

const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(8824);
const br = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function run(lang) {
  const T = (hr, en) => lang === "en" ? en : hr;
  const ctx = await br.newContext({ locale: lang === "en" ? "en-GB" : "hr-HR", viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), pg = await ctx.newPage(); pg.setDefaultTimeout(20000);
  pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await ctx.route(/ytimg|youtube|google/, r => r.abort()); await pg.goto("http://localhost:8824/?lang=" + lang); await pg.waitForTimeout(500);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  const recs = () => pg.evaluate(() => [...window.CORE.S.recs.values()].filter(r => r.c === "fear" && !r.x));
  await pg.evaluate(() => { const t = document.querySelector("#tour"); t && t.remove(); location.hash = "#strahovi"; }); await pg.waitForSelector("#fq");
  if (lang === "hr") {
    const bad = await pg.evaluate(async () => {
      const [{ fearStage }, { fearArt }, { isSpot, TOOLS }, { KINDS }, { plan3 }] = await Promise.all([import("/js/stage-fear.js"), import("/js/fear-art.js"), import("/js/care-fx.js"), import("/js/fear-sounds.js"), import("/js/stage-plan.js")]), out = [], areas = new Set(D.fearAreas.map(a => a.id)), P = new Set(D.problems.map(p => p.id));
      for (const g of D.fears) { const s = fearStage(g.id), e = m => out.push(g.id + ": " + m);
        if (!areas.has(g.area)) e("skupina"); if (!s || s.s.length !== g.a.length || g.o.length !== g.a.length) e("broj 3D koraka"); if (g.viz2 && !fearArt(g.viz2)) e("crtež " + g.viz2); if (g.snd && !KINDS[g.snd]) e("zvuk"); if (g.care && !CORE.CG[g.care]) e("njega"); if (g.prob && !P.has(g.prob)) e("problem");
        (s ? s.s : []).forEach((x, i) => { if (![0, 1, 2].includes(x.mood)) e(`raspoloženje u koraku ${i + 1}`); if (x.close && x.close[0] === "body" && !isSpot(x.at)) e(`točka ${x.at} u koraku ${i + 1}`); }); if (plan3(g, g.a).length !== g.a.length) e("plan");
        if (g.a.some(f => !f[4])) e("opis koraka"); if (g.lv.length < 4 || !g.now.length || !g.set.length || !g.no.length || !g.vet.length || !g.web.length || !g.gear) e("nepotpun vodič"); if (g.skills.some(k => !CORE.SK[k])) e("vježba"); if (g.web.some(w => !/^https:\/\//.test(w[1]))) e("izvor");
        for (const v of D.vid[g.id] || []) if (!/^[\w-]{11}$/.test(v[1]) || !v[2]) e("video " + v[1]); }
      if (D.fears.filter(g => (D.vid[g.id] || []).length).length < 20) out.push("premalo vodiča s videom");
      return out; });
    ok(!bad.length, "svi vodiči su potpuni" + (bad.length ? ": " + bad.join("; ") : ""));
  }
  ok(await pg.locator("#fRes [data-fear]").count() === 29, `[${lang}] 29 vodiča`); ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `[${lang}] stranica nije šira od zaslona`);
  for (const [q, id] of [[T("petarde", "fireworks"), "fpetarde"], [T("boji se vode", "scared of water"), "fvoda"], [T("usisavač", "vacuum"), "fkucni"], [T("kupanje", "bath"), "fkada"], [T("sam kod kuće", "home alone"), "fsam"]]) { await pg.fill("#fq", q); await pg.waitForTimeout(150); const a = await pg.locator("#fRes [data-fear]").evaluateAll(a => a.slice(0, 2).map(b => b.dataset.fear)); ok(a.includes(id), `[${lang}] pretraga „${q}”` + (a.includes(id) ? "" : ": " + a)); }
  await pg.fill("#fq", ""); await pg.click('[data-farea="voda"]'); ok(await pg.locator("#fRes [data-fear]").count() === 3, `[${lang}] skupina Voda`);
  await pg.click('[data-farea="*"]'); await pg.evaluate(() => document.querySelector('#fRes [data-fear="fpetarde"]').click()); await pg.waitForSelector("#sheetBody .st3d", { timeout: 30000 });
  ok(await pg.locator("#sheetBody .story li").count() === 5 && await pg.locator("#sheetBody .cart2 svg").count() === 1 && await pg.locator("#fLv li").count() === 7, `[${lang}] vodič: 3D prizor, slike koraka, crtež i razine`);
  ok(await pg.evaluate(() => document.querySelector("#sheetBody").scrollWidth <= innerWidth), `[${lang}] vodič nije širi od zaslona`);
  for (let i = 0; i < 3; i++) { await pg.click('[data-fres="calm"]'); await pg.waitForTimeout(80); }
  ok(await pg.locator('#fLv [aria-current="step"]').getAttribute("data-flv") === "1" && (await recs()).length === 3, `[${lang}] tri mirna puta otvaraju 2. razinu`);
  await pg.click('[data-fres="panic"]'); await pg.waitForTimeout(80); ok(await pg.locator('#fLv [aria-current="step"]').getAttribute("data-flv") === "0", `[${lang}] panika vraća razinu`);
  await pg.click('[data-flv="3"]'); await pg.waitForTimeout(80); ok(await pg.locator('#fLv [aria-current="step"]').getAttribute("data-flv") === "3", `[${lang}] razina se može odabrati`);
  ok(await pg.inputValue("#fsVol") === String(START), `[${lang}] zvuk kreće jedva čujno`); const playing = () => pg.evaluate(async () => (await import("/js/fear-sounds.js")).playing());
  await pg.click("#fsPlay"); await pg.waitForFunction(() => document.querySelector("#fsPlay").getAttribute("aria-pressed") === "true"); ok(await playing(), `[${lang}] zvuk svira`);
  /* čuvar zatvorenog vodiča ne smije ugasiti zvuk pokrenut odmah nakon promjene razine */
  await pg.evaluate(() => { document.querySelector('[data-flv="3"]').click(); document.querySelector("#fsPlay").click(); }); await pg.waitForTimeout(600); ok(await playing(), `[${lang}] zvuk svira i nakon promjene razine`);
  await pg.evaluate(() => history.back()); await pg.waitForTimeout(700); ok(!await playing(), `[${lang}] zvuk staje kad se vodič zatvori`);
  await pg.evaluate(() => { location.hash = "#danas"; }); await pg.waitForTimeout(200); await pg.evaluate(() => { location.hash = "#strahovi"; }); await pg.waitForSelector("#fPlan .frow"); ok((await pg.locator("#fPlan").innerText()).includes(T("Razina 4", "Level 4")), `[${lang}] plan pokazuje dokle su stigli`);
  await pg.click("#searchBtn"); await pg.fill("#gq", T("boji se grmljavine", "afraid of thunder")); ok(await pg.locator("#gRes", { hasText: T("Grmljavina", "Thunder") }).waitFor().then(() => true, () => false), `[${lang}] opća pretraga nalazi strah od grmljavine`);
  await ctx.close();
}
/* svi 3D koraci na psima različite građe: prizor se iscrta, a ruka na dlaci stvarno dođe do psa */
async function scenes(breed) {
  const pg = await br.newPage(); pg.on("pageerror", e => errs.push(`[${breed}] ${e.message}`)); await pg.goto("http://localhost:8824/privacy.html");
  await pg.setContent(`<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.min.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>` + ["data", "data-play", "data-more", "data-click", "data-care", "data-fear", "data-breeds", "props", "art", "dog2"].map(x => `<script src="/js/${x}.js"></script>`).join("")); await pg.waitForFunction(() => window.D && D.fears && window.DOG);
  const r = await pg.evaluate(async breed => { const g = await import("/js/stage3d.js"), look = D.lookFor({ breed }), out = []; let st = null, k = 0, c = 0;
    for (const s of D.fears) { if (!st) { st = new g.Stage3D(null, { skill: s, frames: s.a, look, offscreen: true, still: true }); await st.ready; st.size(64, 48, 1); } else await st.load(s, s.a, look);
      for (let i = 0; i < s.a.length; i++) { try { st.show(i); st.settle(); } catch (e) { out.push(`${s.id}:${i + 1} ${e.message}`); continue; } k++; if (!st.C) continue; c++; const q = st.pr.grip.L.distanceTo(st.lastHand); if (!(q < .35)) out.push(`${s.id}:${i + 1} ruka (${q.toFixed(2)})`); } }
    return { k, c, out }; }, breed);
  ok(r.k === 145 && r.c > 8 && !r.out.length, `${breed}: ${r.k} prizora, ${r.c} s rukom na psu` + (r.out.length ? " – ne: " + r.out.join(", ") : "")); await pg.close();
}
await Promise.all([run("hr"), run("en"), scenes("Labrador retriver"), scenes("Jazavčar"), scenes("Čivava"), scenes("Samojed")]);
await br.close(); srv.close();
if (errs.length) { console.error("✗ " + errs.join("\n✗ ")); process.exit(1); }
console.log(`OK: ${n} provjera`);
