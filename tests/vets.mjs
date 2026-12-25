// Veterinari (CI): kontakti, matični po psu, posjeti s računom i nalazom, termini, veza sa Zdravljem, Dnevnikom, kartom i pretragom. Izmišljeni podaci.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
const errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); }, J = JSON.stringify;
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml" }, reqs = [];
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html"; let body = ""; req.on("data", d => body += d); req.on("end", () => reqs.push(req.url + " " + body));
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8823);
const U = "http://localhost:8823/", SHOTS = process.env.SHOTS; if (SHOTS) await mkdir(SHOTS, {recursive: true});
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const D = 864e5, now = Date.now(), T = n => { const d = new Date(now + n * D); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, 0) + "-" + String(d.getDate()).padStart(2, 0); };
const b = {u: now - 1e6, d: "dev-x", by: "p1"}, recs = [{...b, id: "p1", c: "person", name: "Ana", created: 1},
  {...b, id: "d1", c: "dog", name: "Argo", breed: "Haski", birth: now - 900 * D, group: "spic", size: "l", sex: "m", goals: [], created: 1, vet: "Ambulanta Proba, tel. 000 111 222"},
  {...b, id: "d2", c: "dog", name: "Bura", breed: "Mješanac", birth: now - 900 * D, group: "mjesanac", size: "s", sex: "f", goals: [], created: 2},
  {...b, id: "v1", c: "vet", dog: "d1", kind: "vaccine", title: "Bjesnoća", date: T(-200), due: T(165), clinic: "Ambulanta Proba, tel. 000 111 222"},
  {...b, id: "v2", c: "vet", dog: "d1", kind: "visit", title: "Kontrola", date: T(-100), clinic: "klinika  IZMISLJENA"}];
async function open(lang = "hr") {
  const ctx = await browser.newContext({ locale: lang === "hr" ? "hr-HR" : "en-GB", viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block" });
  await ctx.addInitScript(l => { localStorage.setItem("sapa.lang", l); localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.me", '"p1"'); localStorage.setItem("sapa.dog", '"d1"'); localStorage.setItem("sapa.tour", '{"seen":true}'); }, lang);
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  await pg.goto(U); await pg.waitForFunction(() => window.CORE && window.APP); await pg.evaluate(rs => window.CORE.merge(rs), recs); await pg.waitForTimeout(300); return pg;
}
const pg = await open(), go = async r => { await pg.goto(U + "#" + r); await pg.waitForTimeout(200); }, L = c => pg.evaluate(c => window.CORE.list(c), c), main = () => pg.innerText("#main"), sheet = () => pg.innerText("#sheet"), esc = async () => { await pg.keyboard.press("Escape"); await pg.waitForTimeout(150); };
const shot = async n => { if (SHOTS) { await pg.evaluate(() => { document.querySelector("#toasts").innerHTML = ""; }); await pg.waitForTimeout(300); await pg.screenshot({path: join(SHOTS, n + ".png")}); } };
const wide = async w => ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ": ništa ne izlazi izvan zaslona");

/* izmišljeni upisnik */
await pg.route("**/data/vets-hr.json", r => r.fulfill({json: {date: "2026-02-26", list: [["Veterinarska ambulanta Šapica d.o.o.", "Probna 5", "10000 Probograd", "000/111-222", "info@sapica.test", "sapica.test", "000/333-444"], ["Veterinarska ambulanta Rep", "Duga 1", "20000 Izmislje", "", "", ""], ["Ambulanta Proba", "Izmišljena ulica 1", "Probni Grad", "", "", ""]]}}));

/* prijedlozi iz starih zapisa: naziv i telefon se razdvoje, stari zapis se poveže */
await go("vise"); await pg.click('a[href="#veterinari"]'); await pg.waitForSelector("#vcAdd");
ok(await pg.locator("[data-vsug]").count() === 2, "dva prijedloga iz postojećih zapisa"); await shot("prazno");
await pg.click('[data-vsug]:has-text("Ambulanta Proba")'); ok(await pg.inputValue("#vc_name") === "Ambulanta Proba" && await pg.inputValue("#vc_phone") === "000 111 222" && await pg.isChecked("#vcM"), "naziv i telefon iz teksta, matični predložen");
await pg.fill("#vc_people", "dr. Test Testić"); await pg.fill("#vc_phone24", "+000 (0)99 333"); await pg.fill("#vc_addr", "Izmišljena ulica 1, Probni Grad"); await pg.fill("#vc_web", "ambulanta.test"); await pg.fill("#vc_hours", "pon–pet 8–20\nsub 8–13"); await shot("novi"); await pg.click("#vcF button[type=submit]"); await pg.waitForTimeout(250);
const A = (await L("vetc"))[0]; ok((await L("dog"))[0].vetId === A.id && /1 zapis\b/.test(await pg.innerText(".vcard")), "matični veterinar i povezan stari zapis");
/* traženje u upisniku (izmišljeni popis): prijedlozi tijekom tipkanja, popunjavanje, ništa se ne šalje */
await pg.click("#vcAdd"); await pg.waitForFunction(() => /2026/.test(document.querySelector("#vcS").textContent)); const hits = () => pg.locator("[data-vhit]").allInnerTexts(), n0 = reqs.length;
await pg.fill("#vcQ", "s"); ok(!(await hits()).length, "jedno slovo još ne traži"); await pg.fill("#vcQ", "sapi"); ok((await hits()).length === 1 && /Šapica[\s\S]*Probna 5, 10000 Probograd/.test((await hits())[0]), "prijedlog tijekom tipkanja, bez kvačica"); await shot("trazi");
await pg.fill("#vcQ", "sapcia"); ok(/Šapica/.test((await hits())[0] || ""), "tipfeler"); await pg.fill("#vcQ", "izmislje rep"); ok(/Rep/.test((await hits())[0] || ""), "naziv i mjesto zajedno"); await pg.fill("#vcQ", "ambulanta proba"); ok(/Već dodan/.test((await hits())[0] || ""), "već dodani je označen");
await pg.fill("#vcQ", "nepostojeci xyz"); ok(!(await hits()).length && /Nema ga u upisniku/.test(await pg.innerText("#vcS")) && (await pg.getAttribute("#vcG", "href")) === "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("nepostojeci xyz veterinar"), "nema ga: Google Maps s upisanim nazivom");
await pg.fill("#vcQ", "šapica"); await pg.press("#vcQ", "ArrowDown"); await pg.keyboard.press("Enter"); ok(await pg.inputValue("#vc_name") === "Veterinarska ambulanta Šapica d.o.o." && await pg.inputValue("#vc_addr") === "Probna 5, 10000 Probograd" && await pg.inputValue("#vc_phone") === "000/111-222" && await pg.inputValue("#vc_email") === "info@sapica.test" && await pg.inputValue("#vc_web") === "sapica.test" && /000\/333-444/.test(await pg.inputValue("#vc_note")), "tipkovnicom odabran prijedlog popuni sva polja"); await wide("traženje"); await shot("popunjeno");
ok(!reqs.slice(n0).some(x => /sapi|xyz/i.test(x)), "upisani tekst se nigdje ne šalje"); await esc();
{ const j = JSON.parse(await readFile("public/data/vets-hr.json", "utf8")); ok(j.list.length > 300 && j.list.every(r => r[0] && r[2]) && !/\b\d{11}\b|\bvl\. /.test(j.list.map(r => r.slice(0, 3).join(" ")).join("\n")), "stvarni popis: " + j.list.length + " zapisa, bez OIB-a i imena vlasnika"); }
await pg.click("#vcAdd"); await pg.fill("#vc_name", "Klinika Izmišljena"); ok(!(await pg.isChecked("#vcM")), "drugi veterinar nije sam od sebe matični"); await pg.click("#vcF button[type=submit]"); await pg.waitForTimeout(250);
ok(await pg.locator(".vcard").count() === 2 && !(await pg.locator("[data-vsug]").count()) && /Matični/.test(await pg.locator(".vcard").first().innerText()), "više veterinara, matični prvi, prijedloga više nema (kvačice i velika slova nisu važni)");
ok(await pg.getAttribute(".vcard .vurg", "href") === "tel:+00099333", "hitni telefon se može nazvati");
const B = (await L("vetc")).find(v => v.name === "Klinika Izmišljena");

/* posjet: razlog, što je rađeno, nalaz, upute, račun i nalaz kao prilozi */
await pg.click(`[data-vet-for="${B.id}"]`); ok(await pg.inputValue("#vfV") === B.id && !(await pg.isVisible("#vfC")), "posjet otvoren za odabranog veterinara");
await pg.fill("#vfWhy", "Šepa na lijevu nogu od jučer"); await pg.fill("#vfDone", "Pregled i rendgen"); await pg.fill("#vfDx", "Istegnuće"); await pg.fill("#vfAdv", "Mirovanje tjedan dana"); await pg.fill("#vfCost", "45.50"); await pg.fill("#vfDue", T(10));
const pdf = n => ({name: n, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF")});
await pg.setInputFiles('[data-attach="vet-form"]', pdf("nalaz.pdf")); await pg.waitForFunction(() => document.querySelectorAll("#vfMed .thumb").length === 1); await pg.setInputFiles('[data-attach="vet-inv"]', pdf("racun.pdf")); await pg.waitForSelector("#vfInv .thumb");
ok(await pg.locator("#vfMed .thumb").count() === 2 && await pg.locator("#vfInv .thumb").count() === 1, "račun je odvojen od nalaza"); await shot("posjet"); await pg.click("#vf button[type=submit]"); await pg.waitForTimeout(250);
let r = (await L("vet")).find(x => x.why); ok(r.title === "Pregled" && r.vetId === B.id && r.cost === 45.5 && r.media.length === 2 && r.inv.length === 1 && r.dx === "Istegnuće" && r.advice && r.done, "posjet spremljen i bez upisanog naziva " + J([r.title, r.cost]));
ok((await L("rem")).some(x => x.src === r.id && x.date === T(7)), "podsjetnik za kontrolu"); ok(/45,50 €/.test(await main()) && /Šepa/.test(await main()), "posjet i trošak na stranici"); await wide("Veterinari"); await shot("veterinari");
await pg.click(`[data-vetc="${B.id}"]`); ok(/\(2\)/.test(await sheet()) && /45,50 €/.test(await sheet()), "kartica veterinara: stari i novi posjet, ukupni računi"); await shot("kartica"); await pg.click(`#sheet [data-vet="${r.id}"]`); ok(await pg.inputValue("#vfWhy") === r.why && await pg.locator("#vfInv .thumb").count() === 1, "posjet se otvara iz kartice sa svim podacima"); await esc();

/* isti zapis u Zdravlju, Dnevniku, karti, pretrazi i sažetku za AI */
await go("zdravlje"); ok(/Klinika Izmišljena/.test(await main()) && await pg.locator('#main a[href="#veterinari"]').count() === 1, "Zdravlje pokazuje veterinara i vodi na stranicu");
await pg.click('[data-preset="2"]'); ok(await pg.inputValue("#vfV") === "" && !(await pg.isVisible("#vfDet")) && await pg.evaluate(() => document.querySelector("#vfT").required), "ampula kod kuće ne broji se kao posjet"); await pg.selectOption("#vfK", "visit"); ok(await pg.isVisible("#vfWhy"), "pregled pokazuje polja posjeta"); await esc();
await go("dnevnik"); await pg.click(".cday.today"); ok(/Klinika Izmišljena/.test(await sheet()) && /Šepa/.test(await sheet()), "posjet je u Dnevniku"); await esc();
await go("karta"); const k = await main(); ok(/dr\. Test Testić/.test(k) && /Razlog: Šepa/.test(k) && /Rađeno: Pregled i rendgen/.test(k) && /Nalaz: Istegnuće/.test(k) && !/45,50/.test(k), "karta za veterinara: razlog, rađeno i nalaz, bez iznosa računa"); await wide("karta"); await shot("karta");
await go("trazi"); await pg.fill("#gq", "istegnuće"); await pg.waitForTimeout(250); ok(/Pregled/.test(await main()), "pretraga nalazi posjet po dijagnozi"); await pg.fill("#gq", "Testić"); await pg.waitForTimeout(250); await pg.click('[data-gsec="zdravlje"] [data-gi]'); await pg.waitForSelector("#vcEdit"); ok(true, "pretraga otvara veterinara"); await esc();
const dos = await pg.evaluate(async () => (await import("/js/actions.js")).dossierMd("?")); ok(/nalaz: Istegnuće/.test(dos) && /Ambulanta Proba, dr\. Test/.test(dos) && !/45[.,]5/.test(dos), "sažetak za AI: nalaz da, iznos ne");

/* termin: podsjetnik, prošli termin nudi bilježenje */
await go("veterinari"); await pg.click(`[data-appt-for="${A.id}"]`); await pg.fill("#apD", T(3)); await pg.fill("#apT", "17:30"); await pg.fill("#apN", "Pitati za cjepivo"); await shot("termin"); await pg.click("#apF button[type=submit]"); await pg.waitForTimeout(250);
let a = (await L("rem")).find(x => x.vetc); ok(a.date === T(3) && a.time === "17:30" && a.kind === "vet" && a.pre === 120 && a.dog === "d1" && /17:30/.test(await main()), "termin je podsjetnik i vidi se na stranici");
await go("podsjetnici"); await pg.click(`[data-rem="${a.id}"]`); ok(await pg.inputValue("#apN") === "Pitati za cjepivo", "podsjetnik otvara termin"); await esc();
await pg.evaluate(([id, d]) => window.CORE.save(Object.assign({}, window.CORE.get(id), {date: d})), [a.id, T(-1)]); await go("veterinari"); await pg.waitForTimeout(100); await pg.click("[data-appt-log]"); ok(await pg.inputValue("#vfD") === T(-1) && await pg.inputValue("#vfWhy") === "Pitati za cjepivo" && await pg.inputValue("#vfV") === A.id, "prošli termin: posjet unaprijed ispunjen"); await pg.click("#vf button[type=submit]"); await pg.waitForTimeout(250);
ok(!(await pg.locator(".vmiss").count()), "zabilježen termin više ne pita");

/* termin se javi i 2 sata ranije */
await pg.evaluate(([id, v]) => { const x = new Date(Date.now() + 120 * 60000), p = n => String(n).padStart(2, "0"); window.CORE.save({c: "rem", dog: "d1", kind: "vet", title: "Termin kod veterinara", vetc: v, pre: 120, active: true, date: x.getFullYear() + "-" + p(x.getMonth() + 1) + "-" + p(x.getDate()), time: p(x.getHours()) + ":" + p(x.getMinutes())}); }, [0, A.id]);
await pg.waitForTimeout(100); await pg.reload(); await pg.waitForTimeout(700); ok(await pg.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("sapa.notified") || "{}")).some(x => /_pre_/.test(x))), "obavijest dva sata prije termina");

/* drugi pas, preimenovanje, brisanje */
await pg.evaluate(() => window.CORE.setDog("d2")); await pg.waitForTimeout(200); ok(!/Šepa|45,50/.test(await main()) && !/Matični/.test(await main()), "drugi pas: isti kontakti, bez tuđih posjeta"); await pg.evaluate(() => window.CORE.setDog("d1")); await pg.waitForTimeout(200);
await pg.click(`[data-vetc="${B.id}"]`); await pg.click("#vcEdit"); await pg.fill("#vc_name", "Klinika Nova"); await pg.click("#vcF button[type=submit]"); await pg.waitForTimeout(250); await pg.click(`[data-vetc="${B.id}"]`); ok(/\(2\)/.test(await sheet()), "nakon promjene naziva stari posjeti ostaju povezani");
await pg.click("#vcDel"); await pg.click("[data-ok]"); await pg.waitForTimeout(300); r = (await L("vet")).find(x => x.id === r.id); ok((await L("vetc")).length === 1 && r.clinic === "Klinika Nova" && r.media.length === 2, "brisanje kontakta čuva posjete i priloge");
ok(!reqs.some(x => /Test(ić|i%C4%87)|Izmi(š|%C5%A1)ljena ulica|Istegnu|000.?111/i.test(x)), "ništa o veterinaru ne ide na mrežu");

/* engleski */
const en = await open("en"); await en.goto(U + "#veterinari"); await en.waitForTimeout(300); ok(/Vets/.test(await en.innerText("#main h1")) && /From your entries/.test(await en.innerText("#main")), "engleski");
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Veterinari OK"); process.exit(0);
