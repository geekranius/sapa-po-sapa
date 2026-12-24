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
  for (const k of ["skillAlso", "skillGear"]) for (const [g, l] of Object.entries(D[k])) { if (k === "skillAlso" && !D.cats.includes(g)) out.push(k + ": nepoznata skupina " + g); l.split(" ").forEach(id => all.has(id) || out.push(`${k} ${g}: nepoznata vježba ${id}`)); }
  D.skillActive.split(" ").forEach(id => all.has(id) || out.push("skillActive: nepoznata vježba " + id));
  [...D.problems.map(p => [p.id, p.plan]), ...D.goals.map(g => [g.id, g.skills])].forEach(([n, l]) => l.forEach(id => all.has(id) || out.push(n + ": nepoznata vježba " + id)));
  return out;
}); errs.push(...bad);

// skupine: Kliker je prvi, pločica otvara popis, vježba s klikerom vidi se i uz svoju temu
const cats = await pg.$$eval("#tCats [data-cat]", b => b.map(x => x.dataset.cat)); ok(cats[0] === "Kliker" && cats.length === await pg.evaluate(() => window.D.cats.length), "pločice skupina: " + cats);
ok(await pg.evaluate(() => document.querySelector("#tCats").getBoundingClientRect().top < innerHeight * .75), "skupine nisu pri vrhu stranice");
ok(await pg.locator(".tgrp").count() === cats.length && await pg.evaluate(() => [...document.querySelectorAll(".tgrp")].every(g => g.querySelector("[data-skill]"))), "početni prikaz nema vježbe iz svake skupine");
await pg.click('#tCats [data-cat="Kliker"]'); const kl = await ids(pg); ok(kl.includes("klupoznaj") && kl.length >= 22 && await pg.locator("#tHome").isHidden() && await pg.locator("#tPick").isHidden(), "skupina Kliker: " + kl.length);
const order = await pg.evaluate(l => l.map(id => window.CORE.SK[id].diff), kl); ok(order.every((d, i) => !i || d >= order[i - 1]), "skupina nije poredana od lakših prema težima");
await pg.click('#tCatRow [data-cat="Njega i veterinar"]'); const nj = await ids(pg); ok(nj.includes("nokti") && nj.includes("kltableta"), "Njega nema i vježbe s klikerom");
await pg.click('[data-tf="diff:1"]'); const nj1 = await ids(pg); ok(nj1.length && nj1.length < nj.length && nj1.every(i => nj.includes(i)), "brzi filtar unutar skupine"); await pg.click('[data-tf="diff:1"]'); ok((await ids(pg)).length === nj.length, "ponovni dodir ne isključuje filtar");
await pg.click('[data-tf="home"]'); ok(await pg.locator("#tCats").isVisible() && await pg.locator("#tPick").isVisible(), "povratak na skupine");

// pretraga svakodnevnim riječima, bez kvačica
for (const [q, id] of [["vuče na povodcu", "povodac"], ["VUCE", "povodac"], ["nokti", "nokti"], ["pranje zubi", "zubi"], ["laje", "tiho"], ["trikovi", "vrti"], ["sit", "sjedi"]]) {
  await pg.fill("#tq", q); const r = await ids(pg); ok(r.slice(0, 6).includes(id), `pretraga „${q}” ne nalazi ${id}: ${r.slice(0, 6)}`);
  ok(await pg.evaluate(() => document.activeElement.id === "tq"), "pretraga gubi fokus");
}
await pg.fill("#tq", "xqzwv"); ok(!(await ids(pg)).length && await pg.locator("[data-tf=reset]").count(), "prazan rezultat bez izlaza");
await pg.click("[data-tf=reset]"); const all = (await ids(pg)).length; ok(all >= 60, "premalo vježbi: " + all); ok(all === await pg.evaluate(() => window.D.skills.length), "„Prikaži sve” ne prikazuje sve");

// filtri
await pg.click('[data-tf="open"]'); await pg.click('[data-tf="diff:1"]'); await pg.click('[data-tf="place:v"]');
const f = await ids(pg), want = await pg.evaluate(() => { const v = new Set(window.D.skillPlace.v.split(" ")); return window.D.skills.filter(s => s.diff === 1 && v.has(s.id)).length; });
ok(f.length === want && f.length < all, `filtri: ${f.length}, očekivano ${want}`);
await pg.click('[data-tf="clear"]'); ok((await ids(pg)).length === all, "poništavanje filtara");
const only = async (v, f, m) => { await pg.click(`#tFilt [data-tf="${v}"]`); const r = await ids(pg), w = await pg.evaluate(f); ok(r.length && r.length < all && r.length === w, `${m}: ${r.length}, očekivano ${w}`); await pg.click('[data-tf="clear"]'); };
await only("pace:z", () => window.D.skillActive.split(" ").length, "tempo"); await only("gear:t", () => window.D.skillGear.t.split(" ").length, "oprema"); await only("age:pup", () => window.D.skills.filter(s => s.minW <= 10).length, "dob");
await pg.selectOption("#tAim", "g:opoziv"); const aim = await ids(pg), gs = await pg.evaluate(() => window.D.goals.find(g => g.id === "opoziv").skills); ok(aim.length === gs.length && aim.every(i => gs.includes(i)), "filtar po cilju: " + aim);
await pg.click('#tFilt .btn[data-tf="open"]'); ok(!await pg.locator("#tFilt").count() && (await ids(pg)).length === gs.length, "zatvaranje filtara čuva odabir"); await pg.click('[data-tf="aim:g:opoziv"]'); ok((await ids(pg)).length === all, "dodir na uključen filtar ga miče");

// prijedlog
await pg.click('[data-tf="home"]');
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
