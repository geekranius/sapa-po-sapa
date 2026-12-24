// Treninzi: podaci za svaku vježbu, pretraga i filtri, prijedlog, vođena sesija i 3D prizor
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".glb":"model/gltf-binary" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8811);
const errs = [], U = "http://localhost:8811/", ok = (c, m) => { if (!c) errs.push(m); };
const browser = await chromium.launch(Object.assign(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}, {args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}));
async function open(lang) {
  const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await ctx.addInitScript(l => localStorage.setItem("sapa.lang", l), lang);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(lang + " pageerror: " + e.message));
  await pg.goto(U); await pg.waitForTimeout(500); await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Roxy");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  await pg.goto(U + "#trening"); await pg.waitForSelector("#tq"); return pg;
}
const ids = pg => pg.$$eval("#tRes [data-skill]", b => b.map(x => x.dataset.skill));
const pg = await open("hr");

// podaci
const bad = await pg.evaluate(async () => {
  const D = window.D, { plan3 } = await import("/js/stage-plan.js"), { skillFrames } = await import("/js/scene.js"), out = [], all = new Set(D.skills.map(s => s.id)), place = new Set((D.skillPlace.k + " " + D.skillPlace.v).split(" "));
  if (all.size !== D.skills.length) out.push("dvostruki id vježbe");
  for (const s of D.skills) {
    if (!D.skillTags[s.id]) out.push(s.id + ": nema riječi za pretragu"); if (!place.has(s.id)) out.push(s.id + ": nema mjesta");
    if (!D.cats.includes(s.cat)) out.push(s.id + ": nepoznata kategorija"); s.req.forEach(r => all.has(r.split(":")[0]) || out.push(s.id + ": nepoznat uvjet " + r));
    if (!s.levels.length || s.levels.some(l => !l.s.length || !l.c || !l.h)) out.push(s.id + ": nepotpuna razina");
    if (!s.viz) { const f = skillFrames(s), p = plan3(s, f); if (!p || (Array.isArray(p) && p.length !== f.length)) out.push(s.id + ": nema plana prizora"); }
  }
  [...D.problems.map(p => [p.id, p.plan]), ...D.goals.map(g => [g.id, g.skills])].forEach(([n, l]) => l.forEach(id => all.has(id) || out.push(n + ": nepoznata vježba " + id)));
  return out;
}); errs.push(...bad);

// pretraga svakodnevnim riječima, bez kvačica
for (const [q, id] of [["vuče na povodcu", "povodac"], ["VUCE", "povodac"], ["nokti", "nokti"], ["pranje zubi", "zubi"], ["laje", "tiho"], ["trikovi", "vrti"], ["sit", "sjedi"]]) {
  await pg.fill("#tq", q); const r = await ids(pg); ok(r.slice(0, 6).includes(id), `pretraga „${q}” ne nalazi ${id}: ${r.slice(0, 6)}`);
  ok(await pg.evaluate(() => document.activeElement.id === "tq"), "pretraga gubi fokus");
}
await pg.fill("#tq", "xqzwv"); ok(!(await ids(pg)).length && await pg.locator("[data-tf=reset]").count(), "prazan rezultat bez izlaza");
await pg.click("[data-tf=reset]"); const all = (await ids(pg)).length; ok(all >= 60, "premalo vježbi: " + all);

// filtri
await pg.click('[data-tf="open"]'); await pg.click('[data-tf="diff:1"]'); await pg.click('[data-tf="place:v"]');
const f = await ids(pg), want = await pg.evaluate(() => { const v = new Set(window.D.skillPlace.v.split(" ")); return window.D.skills.filter(s => s.diff === 1 && v.has(s.id)).length; });
ok(f.length === want && f.length < all, `filtri: ${f.length}, očekivano ${want}`);
await pg.click('[data-tf="clear"]'); ok((await ids(pg)).length === all, "poništavanje filtara");

// prijedlog
const pick = () => pg.getAttribute("#tPick [data-start]", "data-start"), p1 = await pick(); await pg.click('[data-tf="skip"]'); ok(p1 !== await pick(), "„Druga” ne mijenja prijedlog");
await pg.click('[data-tf="here:v"]'); ok(await pg.evaluate(id => window.D.skillPlace.v.split(" ").includes(id), await pick()), "prijedlog ne poštuje mjesto");

// 3D prizor i slikovnica
await pg.fill("#tq", "sjedi"); await pg.click('#tRes [data-skill="sjedi"]');
await pg.waitForSelector("#sheet .st3d", {timeout: 20000}).catch(() => errs.push("3D prizor se nije otvorio"));
const n = await pg.locator("#sheet .story li").count(); ok(n === await pg.evaluate(() => window.CORE.SK.sjedi.a.length), "slikovnica nema sve korake");
await pg.click('#sheet [data-story="2"]'); ok((await pg.textContent("#sheet .anim .num")) === "3", "slikovnica ne otvara korak");
for (const a of ["lab", "slow", "who"]) await pg.click(`#sheet [data-a="${a}"]`);
await pg.locator("#sheet .story").scrollIntoViewIfNeeded(); await pg.waitForFunction(k => document.querySelectorAll("#sheet .story img").length === k, n, {timeout: 20000}).catch(() => errs.push("slike koraka se nisu nacrtale"));

// vođena sesija
await pg.click('#sheet [data-start="sjedi"]'); await pg.waitForSelector("#coach .cobig");
const steps = await pg.evaluate(() => window.CORE.SK.sjedi.levels[0].s); ok((await pg.textContent("#coach .cobig")) === steps[0], "vođenje ne kreće od prve upute");
for (let i = 0; i < steps.length; i++) await pg.click("#coach [data-co=next]");
ok(!(await pg.locator("#coach [data-co=next]").count()), "vođenje ne završava");
const c0 = await pg.textContent("#coach"); await pg.click("#rYes"); const c1 = await pg.textContent("#coach"); await pg.click("#rNo"); await pg.click("#rNo"); const c2 = await pg.textContent("#coach");
ok(c0 !== c1 && c1 !== c2, "savjet se ne mijenja prema pokušajima"); ok(c2.includes(await pg.evaluate(() => window.CORE.SK.sjedi.levels[0].h)), "nakon dva promašaja nema savjeta za olakšavanje");

// engleski
const en = await open("en");
for (const [q, id] of [["pulls on the lead", "povodac"], ["teeth", "zubi"], ["doorbell", "tiho"]]) { await en.fill("#tq", q); const r = await ids(en); ok(r.slice(0, 6).includes(id), `search “${q}” misses ${id}: ${r.slice(0, 6)}`); }
await browser.close(); srv.close();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("Treninzi OK");
