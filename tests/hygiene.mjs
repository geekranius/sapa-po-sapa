// Higijena: sadržaj svih vodiča (koraci, 3D upute, crteži, prijevodi, videi), karta tijela, plan, „Obavljeno”, podsjetnik, pretraga i 3D prizori na psima različite građe.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(8823);
const errs = []; let n = 0; const ok = (c, m) => { n++; c ? console.log("✓", m) : errs.push(m); };
const br = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function run(lang) {
  const T = (hr, en) => lang === "en" ? en : hr;
  const ctx = await br.newContext({ locale: lang === "en" ? "en-GB" : "hr-HR", viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), pg = await ctx.newPage(); pg.setDefaultTimeout(15000);
  pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
  await ctx.route(/ytimg|youtube|google/, r => r.abort()); await pg.goto("http://localhost:8823/?lang=" + lang); await pg.waitForTimeout(500);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  const recs = c => pg.evaluate(c => [...window.CORE.S.recs.values()].filter(r => r.c === c && !r.x), c);
  await pg.evaluate(() => { const t = document.querySelector("#tour"); t && t.remove(); location.hash = "#higijena"; }); await pg.waitForSelector("#hq");
  if (lang === "hr") {
    const bad = await pg.evaluate(async () => {
      const [{ careStage }, { hasArt }, { isSpot, TOOLS }] = await Promise.all([import("/js/stage-care.js"), import("/js/care-art.js"), import("/js/care-fx.js")]), out = [], areas = new Set(D.careAreas.map(a => a.id));
      for (const g of D.care) { const s = careStage(g.id), e = m => out.push(g.id + ": " + m);
        if (!areas.has(g.area)) e("skupina"); if (!s || s.s.length !== g.a.length || g.o.length !== g.a.length) e("broj 3D koraka"); if (g.viz2 && !hasArt(g.viz2)) e("crtež " + g.viz2);
        (s ? s.s : []).forEach((x, i) => { if (x.tool && !TOOLS[x.tool]) e("alat " + x.tool); if (x.close && x.at !== "none" && x.close[0] === "body" && !isSpot(x.at)) e(`točka ${x.at} u koraku ${i + 1}`); });
        if (g.a.some(f => !f[4])) e("opis koraka"); if (!g.parts.length || !g.vet.length || !g.web.length || !g.gear || !g.ok) e("nepotpun vodič"); if (g.skills.some(k => !CORE.SK[k])) e("vježba"); if (g.web.some(w => !/^https:\/\//.test(w[1]))) e("izvor"); }
      if (D.care.filter(g => (D.vid[g.id] || []).length).length < 20) out.push("premalo vodiča s videom"); return out; });
    ok(!bad.length, "svi vodiči su potpuni" + (bad.length ? ": " + bad.join("; ") : ""));
  }
  await pg.waitForSelector(".hmb", { timeout: 30000 }); ok(await pg.locator(".hmb").count() === 11, `[${lang}] karta tijela ima 11 točaka`);
  const over = await pg.evaluate(() => { const r = [...document.querySelectorAll(".hmb")].map(b => b.getBoundingClientRect()); let k = 0; r.forEach((a, i) => r.slice(i + 1).forEach(b => { if (Math.hypot(a.x - b.x, a.y - b.y) < 22) k++; })); return k; }); ok(!over, `[${lang}] oznake se ne preklapaju`);
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `[${lang}] stranica nije šira od zaslona`);
  await pg.fill("#hq", T("smrdi iz uha", "smelly ear")); await pg.waitForTimeout(150); ok(await pg.locator("#hRes [data-care]").first().getAttribute("data-care") === "husi", `[${lang}] pretraga: smrdljivo uho → čišćenje ušiju`);
  await pg.fill("#hq", T("krpelj", "tick")); await pg.waitForTimeout(150); ok((await pg.locator("#hRes [data-care]").evaluateAll(a => a.slice(0, 2).map(b => b.dataset.care))).includes("hkrpelj"), `[${lang}] pretraga: krpelj`);
  await pg.fill("#hq", ""); await pg.click('[data-harea="sape"]'); ok(await pg.locator("#hRes [data-care]").count() === 2, `[${lang}] skupina Šape i nokti`);
  await pg.evaluate(() => document.querySelector('#hRes [data-care="hnokti"]').click()); await pg.waitForSelector("#sheetBody .st3d", { timeout: 30000 });
  ok(await pg.locator("#sheetBody .story li").count() === 5 && await pg.locator("#sheetBody .cart2 svg").count() === 1 && await pg.locator("#sheetBody [data-yt]").count() > 0, `[${lang}] vodič: 3D prizor, slike koraka, crtež i video`);
  await pg.click("#hgRem"); let rem = (await recs("rem")).filter(r => r.hyg); ok(rem.length === 1 && rem[0].title === "Rezanje i brušenje noktiju" && rem[0].kind === "groom", `[${lang}] podsjetnik ima hrvatski ključ u naslovu`);
  const day = k => { const d = new Date(Date.now() + k * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  await pg.selectOption("#hgEvery", "14"); await pg.click("#hgDone"); await pg.waitForTimeout(200); rem = (await recs("rem")).filter(r => r.hyg); ok((await recs("hyg")).length === 1 && rem[0].date === day(14), `[${lang}] „Obavljeno” pomakne podsjetnik za odabrani razmak`);
  await pg.click("#hgRem"); ok(!(await recs("rem")).some(r => r.hyg), `[${lang}] podsjetnik se može ugasiti`);
  /* kasni 3 dana → Danas nudi njegu */
  await pg.evaluate(() => { const r = [...CORE.S.recs.values()].find(x => x.c === "hyg"); CORE.save(Object.assign({}, r, { at: Date.now() - 17 * 864e5 })); history.back(); }); await pg.waitForTimeout(400); await pg.evaluate(() => { location.hash = "#danas"; }); await pg.waitForTimeout(400);
  ok(await pg.locator('#main [data-care="hnokti"]').count() === 1, `[${lang}] Danas pokazuje njegu koja kasni`);
  await pg.click("#searchBtn"); await pg.fill("#gq", T("zubni kamenac", "tartar")); /* čeka rezultat, a ne točno 500 ms: na opterećenom stroju iscrtavanje kasni */
  const found = await pg.locator("#gRes", { hasText: T("Pranje zubi", "Brushing the teeth") }).waitFor().then(() => true, () => false);
  ok(found, `[${lang}] opća pretraga nalazi pranje zubi` + (found ? "" : ` (${pg.url()}, polje „${await pg.inputValue("#gq", { timeout: 1000 }).catch(() => "nema")}”: ${(await pg.locator("#main").innerText()).slice(0, 200).replace(/\n/g, " | ")})`));
  await ctx.close();
}
/* svi 3D koraci na psima različite građe: ruka stvarno dođe do dlake */
async function scenes(breed) {
  const pg = await br.newPage(); pg.on("pageerror", e => errs.push(`[${breed}] ${e.message}`)); await pg.goto("http://localhost:8823/privacy.html");
  await pg.setContent(`<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.min.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>` + ["data", "data-play", "data-more", "data-click", "data-care", "data-breeds", "props", "art", "dog2"].map(x => `<script src="/js/${x}.js"></script>`).join("")); await pg.waitForFunction(() => window.D && window.DOG && D.care);
  const far = await pg.evaluate(async breed => { const g = await import("/js/stage3d.js"), look = D.lookFor({ breed }), out = []; let st = null, k = 0;
    for (const s of D.care) { if (!st) { st = new g.Stage3D(null, { skill: s, frames: s.a, look, offscreen: true, still: true }); await st.ready; st.size(64, 48, 1); } else await st.load(s, s.a, look);
      for (let i = 0; i < s.a.length; i++) { st.show(i); st.settle(); k++; if (!st.C) continue; const h = st.lastHand, q = st.pr.grip.L.distanceTo(h); if (!(q < .3)) out.push(`${s.id}:${i + 1} (${q.toFixed(2)})`); } }
    return { k, out }; }, breed);
  ok(far.k > 100 && !far.out.length, `${breed}: ruka dodiruje psa u svih ${far.k} koraka` + (far.out.length ? " – ne: " + far.out.join(", ") : "")); await pg.close();
}
await Promise.all([run("hr"), run("en"), scenes("Labrador retriver"), scenes("Jazavčar"), scenes("Čivava"), scenes("Samojed")]);
await br.close(); srv.close();
if (errs.length) { console.error("✗ " + errs.join("\n✗ ")); process.exit(1); }
console.log(`OK: ${n} provjera`);
