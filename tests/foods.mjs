// Moje kartice, ocjena hrane, podnošenje i prijelaz na novu hranu (CI). Izmišljene kartice, hrana i pas.
// Svaki nacrtani kod ponovno očita ZXing; ništa od ovih podataka ne smije na mrežu.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
import { encode, normCard, eanOk } from "../public/js/code-draw.js";
import { addDays, planSteps, stateOf, mix, holdSteps } from "../public/js/food-core.js";
const errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); }, J = JSON.stringify;

/* ---------- pravila ---------- */
ok(eanOk("4006381333931") && !eanOk("4006381333932") && encode("ean_13", "4006381333932") === null, "EAN: kontrolna znamenka");
ok(encode("ean_13", "4006381333931").length === 95 && encode("ean_8", "96385074").length === 67, "EAN: broj modula");
ok(encode("itf", "123") === null && encode("code_39", "abc") === null && encode("code_128", "š") === null && encode("code_128", "") === null, "broj koji ne odgovara vrsti koda");
ok(J(normCard("4006 3813 33931")) === J({code: "4006381333931", fmt: "ean_13"}) && normCard("036000291452").code === "0036000291452" && normCard("ABC-12").fmt === "code_128" && normCard("https://x.test/a").fmt === "qr_code" && normCard("0012345").code === "0012345", "prepoznavanje vrste koda, vodeće nule ostaju");
ok(addDays("2026-12-30", 3) === "2027-01-02" && addDays("2026-03-28", 2) === "2026-03-30", "datumi preko godine i pomaka sata");
const P = planSteps("2027-01-01", 7); ok(J(P.map(s => [s.date.slice(8), s.pct])) === J([["01", 25], ["03", 50], ["05", 75], ["07", 100]]), "plan 7 dana");
ok(planSteps("2027-01-01", 10)[3].date === "2027-01-10" && planSteps("2027-01-01", 14)[3].date === "2027-01-14", "plan 10 i 14 dana");
const ph = d => stateOf({steps: P}, d).phase; ok(ph("2026-12-31") === "before" && ph("2027-01-04") === "mix" && ph("2027-01-07") === "full" && ph("2027-01-20") === "full" && ph("2027-01-21") === "review", "faze plana, pitanje 14 dana nakon potpunog prijelaza");
ok(J(mix(400, 25)) === J({old: 300, new: 100}) && mix(400, 100, 400, 320).new === 500 && mix(400, 50, 0, 320).new === 200, "količine, preračun prema kalorijama");
const H = holdSteps(P, "2027-01-04"); ok(J(H.map(s => s.date.slice(8))) === J(["01", "03", "07", "09"]) && stateOf({steps: H}, "2027-01-06").cur.pct === 50, "zadržavanje omjera pomiče samo sljedeće korake");

/* ---------- preglednik ---------- */
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml" }, reqs = [];
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html"; let body = ""; req.on("data", d => body += d); req.on("end", () => reqs.push(req.url + " " + body));
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8814);
const U = "http://localhost:8814/", SHOTS = process.env.SHOTS; if (SHOTS) await mkdir(SHOTS, {recursive: true});
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const D = 864e5, dk = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, 0) + "-" + String(d.getDate()).padStart(2, 0); }, now = Date.now(), T = n => addDays(dk(now), n);
const b = {u: now - 1e6, d: "dev-x", by: "p1"}, recs = [{...b, id: "p1", c: "person", name: "Ana", created: 1}, {...b, id: "d1", c: "dog", name: "Argo", breed: "Haski", birth: now - 900 * D, group: "spic", size: "l", sex: "m", goals: [], created: 1, allergies: "piletina"},
  {...b, id: "d2", c: "dog", name: "Bura", breed: "Mješanac", birth: now - 900 * D, group: "mjesanac", size: "s", sex: "f", goals: [], created: 2},
  {...b, id: "f1", c: "food", name: "Janjetina 12 kg", brand: "Probna", kcal: 400, type: "dry", used: 5}, {...b, id: "f2", c: "food", name: "Losos 12 kg", brand: "Izmišljena", kcal: 320, type: "dry"},
  ...["08:00", "18:00"].map((t, i) => ({...b, id: "r" + i, c: "rem", dog: "d1", kind: "feed", time: t, title: "Obrok", food: "f1", grams: 200, days: [], active: true}))];
async function open(lang = "hr") {
  const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: "block" });
  await ctx.addInitScript(l => { localStorage.setItem("sapa.lang", l); localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); localStorage.setItem("sapa.dog", '"d1"'); localStorage.setItem("sapa.tour", '{"seen":true}'); }, lang);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP); await pg.evaluate(rs => window.CORE.merge(rs), recs); await pg.waitForTimeout(300); return pg;
}
const pg = await open(), go = async r => { await pg.goto(U + "#" + r); await pg.waitForTimeout(200); }, L = c => pg.evaluate(c => window.CORE.list(c), c);
const shot = async n => { if (SHOTS) { await pg.evaluate(() => { document.querySelector("#toasts").innerHTML = ""; }); await pg.waitForTimeout(300); await pg.screenshot({path: join(SHOTS, n + ".png")}); } };
const set = (id, v) => pg.evaluate(([id, v]) => window.CORE.save(Object.assign({}, window.CORE.get(id), v)), [id, v]);
/* očitaj ono što se stvarno vidi na zaslonu */
const decode = async sel => { const png = (await pg.locator(sel).screenshot()).toString("base64");
  return pg.evaluate(async x => { const m = await import("/js/barcode.js"); let f = await (await fetch("data:image/png;base64," + x)).blob();
    const s = document.querySelector("#cdCode svg"); if (s.viewBox.baseVal.width === 1) { const i = await createImageBitmap(f), c = document.createElement("canvas"); c.width = i.height; c.height = i.width; const g = c.getContext("2d"); g.translate(0, i.width); g.rotate(-Math.PI / 2); g.drawImage(i, 0, 0); f = await new Promise(r => c.toBlob(r)); }   // uspravno nacrtan dug kod
    return m.readBarcodeImage(f); }, png); };

/* kartice */
await go("vise"); await pg.click('a[href="#kartice"]'); await pg.waitForSelector("#cdAdd"); ok(/neće raditi/.test(await pg.innerText("#main")), "piše da promjenjivi kodovi ne rade");
const CARDS = [["Zoo Jedan", "4006381333931", "ean_13"], ["Zoo Dva", "96385074", "ean_8"], ["Zoo Tri", "KLUB-0012345678", "code_128"], ["Zoo Četiri", "9900112233445566778", "code_128"], ["Zoo Pet", "PTP 42/A", "code_39"], ["Zoo Šest", "0123456789", "itf"], ["Zoo Sedam", "https://zoo.test/k?id=0099", "qr_code"], ["Zoo Osam", "KLUB-2026-0000-1111-2222-3333-4444", "code_128"]];
for (const [name, code, fmt] of CARDS) {
  await go("kartice"); await pg.click("#cdAdd"); await pg.fill("#cdName", name); await pg.fill("#cdNum", code); await pg.selectOption("#cdFmt", fmt); await pg.click("#cdF button[type=submit]"); await pg.waitForSelector(`[data-card]:has-text("${name}")`);
  await pg.click(`[data-card]:has-text("${name}")`); await pg.waitForSelector("#cdCode svg"); await pg.waitForTimeout(80); const r = await decode("#cdCode");
  ok(r && r.code === code && r.fmt === fmt, `${fmt} „${code}” → ${J(r)}`);
  const box = await pg.evaluate(() => { const s = document.querySelector("#cdCode svg").getBoundingClientRect(), c = document.querySelector("#cdCode").getBoundingClientRect(); return s.width <= c.width && s.right <= innerWidth; }); ok(box, `${name}: kod stane na zaslon`);
  if (fmt === "ean_13" || fmt === "qr_code" || name === "Zoo Osam") await shot("kartica-" + fmt + name.slice(4)); await pg.keyboard.press("Escape"); await pg.waitForTimeout(80);
}
await go("kartice"); await pg.waitForTimeout(100); ok(/Zoo Osam/.test(await pg.locator("[data-card]").first().innerText()), "zadnje korištena kartica je prva"); await shot("kartice");
await pg.click("#cdAdd"); await pg.fill("#cdName", "Kriva"); await pg.fill("#cdNum", "4006381333932"); await pg.selectOption("#cdFmt", "ean_13"); await pg.click("#cdF button[type=submit]"); await pg.waitForTimeout(150);
ok((await L("card")).length === CARDS.length && /ne odgovara/.test(await pg.innerText("#cdMsg")), "krivi EAN se ne sprema");
/* očitavanje sa slike: ista kartica kao fotografija */
const png = await pg.evaluate(async () => { const m = await import("/js/code-draw.js"), bits = m.encode("ean_13", "5901234123457"), c = document.createElement("canvas"); c.width = 460; c.height = 200; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 460, 200); x.fillStyle = "#000"; [...bits].forEach((v, i) => v === "1" && x.fillRect(40 + i * 4, 30, 4, 140)); return c.toDataURL("image/png").split(",")[1]; });
await pg.setInputFiles("#cdImg", {name: "kartica.png", mimeType: "image/png", buffer: Buffer.from(png, "base64")}); await pg.waitForFunction(() => document.querySelector("#cdNum").value === "5901234123457", null, {timeout: 5000}).catch(() => {});
ok(await pg.inputValue("#cdNum") === "5901234123457" && await pg.inputValue("#cdFmt") === "ean_13", "kod se očita sa slike kartice"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(100);
await pg.click('[data-card]:has-text("Zoo Dva")'); await pg.waitForSelector("#cdCode svg"); await pg.click("#cdEdit"); await pg.fill("#cdName", "Zoo Novi"); await pg.click("#cdF button[type=submit]"); await pg.waitForSelector('[data-card]:has-text("Zoo Novi")');
await pg.click('[data-card]:has-text("Zoo Novi")'); await pg.click("#cdDel"); await pg.click("[data-ok]"); await pg.waitForTimeout(250); ok((await L("card")).length === CARDS.length - 1 && !(await pg.locator('[data-card]:has-text("Zoo Novi")').count()), "izmjena i brisanje kartice");

/* ocjena: po psu */
await go("hrana"); await pg.click("[data-food=f1]"); await pg.click("#frRate"); await pg.click("#frF button[type=submit]"); ok(!(await L("foodrev")).length, "prazna ocjena se ne sprema");
await pg.click('[data-like="4"]'); await pg.click('[data-a-dig="1"]'); await pg.click('[data-a-stool="-1"]'); await pg.click('[data-a-stool="-1"]'); await pg.click('[data-a-coat="0"]'); await pg.click('[data-again="yes"]'); await pg.fill("#frNote", "tajnabiljeska"); await shot("ocjena"); await pg.click("#frF button[type=submit]"); await pg.waitForSelector("#frSum");
const rv = (await L("foodrev"))[0]; ok(rv.like === 4 && rv.dig === 1 && rv.stool === null && rv.coat === 0 && rv.again === "yes" && rv.dog === "d1", "ocjena spremljena, ponovni dodir poništava " + J(rv));
await shot("hrana-ocjena"); await pg.keyboard.press("Escape"); await pg.waitForTimeout(150); ok(/★★★★☆/.test(await pg.innerText("[data-food=f1]")), "zvjezdice na popisu hrane");
await pg.evaluate(() => window.CORE.setDog("d2")); await pg.waitForTimeout(150); ok(!/★/.test(await pg.innerText("[data-food=f1]")), "drugi pas nema tuđu ocjenu"); await pg.evaluate(() => window.CORE.setDog("d1")); await pg.waitForTimeout(150);

/* prijelaz: plan, podsjetnici, Danas */
await pg.click("#swNew"); ok(await pg.inputValue("#swA") === "f1" && await pg.inputValue("#swB") === "f2" && await pg.inputValue("#swG") === "400" && /piletina/.test(await pg.innerText("#swF")), "plan: sadašnja hrana i količina iz rasporeda, upozorenje na alergije");
await shot("prijelaz-novi"); await pg.click("#swF button[type=submit]"); await pg.waitForSelector("#swHold");
let sw = (await L("foodsw"))[0], rems = (await L("rem")).filter(r => r.sw).sort((a, c) => a.date.localeCompare(c.date));
ok(J(rems.map(r => r.date)) === J([T(0), T(2), T(4), T(6), T(20)]) && /300 g stare i 125 g nove/.test(rems[0].note), "pet podsjetnika, količine prema kalorijama " + J(rems.map(r => [r.date, r.title, r.note])));
await shot("prijelaz-plan"); await pg.click("#swHold"); await pg.waitForTimeout(150); rems = (await L("rem")).filter(r => r.sw).sort((a, c) => a.date.localeCompare(c.date));
ok(rems.length === 5 && J(rems.map(r => r.date)) === J([T(0), T(4), T(6), T(8), T(22)]), "zadržan omjer pomiče podsjetnike, bez duplih"); await pg.keyboard.press("Escape");
await go("danas"); ok(/Danas 25 % nove hrane/.test(await pg.innerText(".swcard")) && !/kasni/.test(await pg.innerText(`.tl[data-rem="rem_${sw.id}_0"]`)), "Danas pokazuje današnji omjer"); await pg.locator(".swcard").scrollIntoViewIfNeeded(); await shot("danas-prijelaz");
await pg.click(`.tl[data-rem="rem_${sw.id}_0"]`); await pg.waitForSelector("#swHold"); ok(true, "podsjetnik otvara plan");

/* podnošenje: blaga tegoba nudi zadržavanje omjera, hitan znak odmah upućuje veterinaru */
await pg.click("#swRx"); await pg.click('[data-sign="ok"]'); await pg.click('[data-sign="diarr"]'); ok(await pg.getAttribute('[data-sign="ok"]', "aria-pressed") === "false" && !(await pg.locator("#rxUrgent").count()), "„bez tegoba” isključuje tegobe");
await pg.click("#rxF button[type=submit]"); await pg.click("[data-ok]"); await pg.waitForTimeout(200); ok((await L("rem")).some(r => r.sw && r.date === T(24)), "proljev tijekom prijelaza: ponuđeno zadržavanje omjera");
await pg.click("#frRx"); await pg.click('[data-sign="blood"]'); ok(/Odmah nazovi veterinara/.test(await pg.innerText("#rxUrgent")), "hitan znak: odmah veterinaru"); await shot("podnosenje-hitno"); await pg.check("#rxV"); await pg.click("#rxF button[type=submit]"); await pg.waitForTimeout(150);
ok(!(await pg.locator(".lightbox").count()) && (await L("foodrx")).length === 2, "hitan znak ne nudi nastavak miješanja"); await pg.keyboard.press("Escape");
await go("karta"); ok(/Proljev/.test(await pg.innerText(".karta")) && /pregledao veterinar/.test(await pg.innerText(".karta")), "bilješke su na Karti za veterinara");

/* potpuni prijelaz: raspored; nakon dva tjedna pitanje, ocjena zatvara plan */
await set(sw.id, {steps: planSteps(T(-7), 7)}); await go("hrana"); await pg.click(".swcard"); await pg.click("#swPlan"); await pg.waitForTimeout(150);
ok((await L("rem")).filter(r => r.kind === "feed").every(r => r.food === "f2" && r.grams === 250), "raspored obroka prelazi na novu hranu s preračunatim gramima"); await pg.keyboard.press("Escape");
await set(sw.id, {steps: planSteps(T(-21), 7)}); await go("danas"); await pg.waitForTimeout(100); ok(/Kako Argo podnosi novu hranu/.test(await pg.innerText(".swcard")), "Danas pita kako je podnosi");
await pg.click(".swcard"); await pg.click('[data-like="5"]'); await pg.click("#frF button[type=submit]"); await pg.waitForTimeout(150); ok((await L("foodsw"))[0].state === "done" && !(await L("rem")).some(r => r.sw && r.date >= T(0)), "ocjena zatvara plan i miče preostale podsjetnike"); await pg.keyboard.press("Escape");
await go("hrana"); await pg.click("#swNew"); await pg.click('[data-swd="14"]'); await pg.click("#swF button[type=submit]"); await pg.waitForSelector("#swStop"); await pg.click("#swStop"); await pg.click("[data-ok]"); await pg.waitForTimeout(250); ok(!(await L("rem")).some(r => r.sw && r.date >= T(0)) && !(await pg.locator(".swcard").count()), "prekid briše podsjetnike");

/* privatnost: ništa na mrežu, ni u sažetak za AI */
const dossier = await pg.evaluate(async () => { const m = await import("/js/actions.js"); return m.dossierMd("Pitanje"); });
ok(/Janjetina/.test(dossier) && !/tajnabiljeska|4006381333931/.test(dossier), "ocjena i kartica nisu u sažetku za AI"); ok(!reqs.some(r => /tajnabiljeska|4006381333931|KLUB-00/.test(r)), "ocjena i broj kartice ne idu na mrežu");
await pg.evaluate(() => { window.CORE.save({c: "foodrev", dog: "d1", food: "f1", id: "fr_d1_f1", like: 1}); window.CORE.purgeDog("d1", ["hrana"]); }); ok(!(await L("foodrev")).length && !(await L("foodrx")).length, "brisanje podataka o hrani briše i ocjene");

await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Kartice i hrana OK"); process.exit(0);
