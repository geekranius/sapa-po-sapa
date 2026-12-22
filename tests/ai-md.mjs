// AI bez ključa (izvoz/uvoz Markdowna), prijedlozi iz AI trenera, čitanje dokumenata (PDF), Web Share Target.
// Pokreće se u GitHub Actions; AI servis je lažni (Playwright route), ništa ne ide na internet.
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
}).listen(8797);
const errs = [], ok = [];
const check = (c, what) => { (c ? ok : errs).push(what); };
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const SAMPLE = `Evo plana za Rexa.

## Što napraviti
- Daj Bravecto ampulu jednom u 3 mjeseca.
- Antibiotik 2× dnevno 7 dana uz hranu.

\`\`\`sapa
{"actions": [
 {"type": "note", "date": "${day(0)}", "text": "Veterinar: blaga upala uha, kontrola za tjedan dana."},
 {"type": "reminder", "title": "Kontrola uha", "time": "09:00", "date": "${day(7)}", "kind": "vet"},
 {"type": "health", "kind": "flea", "title": "Bravecto ampula", "date": "${day(0)}", "due": "${day(90)}", "product": "Bravecto Spot-on"},
 {"type": "medication", "title": "Amoksiklav", "dose": "1 tableta 250 mg", "times": ["08:00", "20:00"], "from": "${day(0)}", "until": "${day(6)}", "notes": "uz hranu"},
 {"type": "weight", "date": "${day(0)}", "kg": "12,4"},
 {"type": "profile", "allergies": "piletina"},
 {"type": "focus", "skills": ["sjedi", "nepostoji"]},
 {"type": "hack", "x": 1},
 {"type": "reminder", "title": "Bez vremena"}
]}
\`\`\``;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function setup(locale, lang) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 860 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ` + e.message));
  await pg.goto(`http://localhost:8797/?lang=${lang}`); await pg.waitForTimeout(600);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(200);
  await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(150); }
  return {ctx, pg};
}
const recs = (pg, c) => pg.evaluate(c => window.CORE.list(c), c);

/* ---------- hrvatski: parser ---------- */
{
  const {ctx, pg} = await setup("hr-HR", "hr"); const U = "http://localhost:8797/";
  const parsed = await pg.evaluate(async s => { const A = await import("/js/actions.js"); const p = A.parseActions(s); return {types: p.actions.map(a => a.type), kg: (p.actions.find(a => a.type === "weight") || {}).kg, focus: (p.actions.find(a => a.type === "focus") || {}).skills, answer: p.answer}; }, SAMPLE);
  check(parsed.types.join(",") === "note,reminder,health,medication,weight,profile,focus", "parser: valjane radnje, nevaljane odbačene (" + parsed.types.join(",") + ")");
  check(parsed.kg === 12.4, "parser: težina s decimalnim zarezom");
  check(JSON.stringify(parsed.focus) === '["sjedi"]', "parser: nepostojeće vještine odbačene");
  check(!/```/.test(parsed.answer) && /plana za Rexa/.test(parsed.answer), "parser: odgovor bez bloka sapa");
  const bare = await pg.evaluate(async () => { const A = await import("/js/actions.js"); return A.parseActions('{"actions":[{"type":"weight","kg":10}]}').actions.length + A.parseActions("nema ničega").actions.length; });
  check(bare === 1, "parser: goli JSON i tekst bez radnji");

  /* izvoz Markdowna */
  await pg.goto(U + "#trener"); await pg.waitForTimeout(300);
  await pg.click("[data-ai-ext]"); await pg.waitForTimeout(200);
  await pg.fill("#xq", "Što da radimo ovaj tjedan?");
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#xDl")]);
  const md = await readFile(await dl.path(), "utf8");
  check(/^# Šapa po šapa: Rex/m.test(md), "izvoz: naslov s imenom psa");
  check(/## Pitanje\nŠto da radimo ovaj tjedan\?/.test(md), "izvoz: pitanje");
  check(/```sapa/.test(md) && /"type": "medication"/.test(md), "izvoz: format odgovora");
  check(/humanim metodama/.test(md), "izvoz: upute za humane metode");
  check(/\.md$/.test(dl.suggestedFilename()), "izvoz: datoteka .md (" + dl.suggestedFilename() + ")");

  /* uvoz odgovora */
  await pg.fill("#xa", SAMPLE); await pg.click("#xRead"); await pg.waitForTimeout(300);
  const n = await pg.locator("[data-ai-act]").count(); check(n === 7, `uvoz: ${n} prijedloga za pregled`);
  await pg.locator("[data-ai-act]").nth(5).uncheck();   // profil: alergije se ne upisuju
  await pg.click("[data-ai-apply]"); await pg.waitForTimeout(600);
  const vet = await recs(pg, "vet"), rem = await recs(pg, "rem"), mood = await recs(pg, "mood"), w = await recs(pg, "weight");
  const dogRec = await pg.evaluate(() => window.CORE.dog());
  check(vet.some(r => r.kind === "flea" && r.due === day(90) && r.product === "Bravecto Spot-on"), "upis: antiparazitik s rokom");
  check(rem.some(r => r.kind === "vet" && /Bravecto/.test(r.title) && r.date === day(87)), "upis: podsjetnik 3 dana prije roka");
  check(vet.some(r => r.kind === "med" && r.title === "Amoksiklav" && r.due === day(6)), "upis: terapija u zdravlju");
  const meds = rem.filter(r => r.kind === "med"); check(meds.length === 2 && meds.every(r => r.from === day(0) && r.until === day(6)), "upis: 2 podsjetnika za lijek s razdobljem");
  check(rem.some(r => r.title === "Kontrola uha" && r.date === day(7)), "upis: jednokratni podsjetnik");
  check(mood.some(r => /upala uha/.test(r.note || "")), "upis: bilješka u dnevnik");
  check(w.some(r => r.kg === 12.4), "upis: težina");
  check(!dogRec.allergies, "upis: neoznačeno se ne upisuje");
  const focus = await pg.evaluate(() => { const d = window.CORE.dog(), S = window.CORE.S; return JSON.parse(localStorage.getItem(`sapa.focus_${d.id}_${S.me}`) || "null"); });
  check(focus && focus.ids[0] === "sjedi", "upis: fokus treninga");

  /* razdoblje podsjetnika: kalendar dobiva UNTIL */
  const ev = await pg.evaluate(async () => { const s = await import("/js/gcal.js"); const r = window.CORE.list("rem", x => x.kind === "med")[0]; return s.eventFor ? s.eventFor(r, "Rex") : null; });
  if (ev) check(/UNTIL=\d{8}T225959Z/.test(ev.recurrence[0]) && /^Rex: Amoksiklav/.test(ev.summary), "kalendar: ponavljanje do kraja terapije");

  /* Web Share Target: odgovor podijeljen iz aplikacije AI-a */
  await pg.goto(U + "?text=" + encodeURIComponent(SAMPLE.replace("Kontrola uha", "Kontrola 2")) + "#danas"); await pg.waitForTimeout(900);
  check(await pg.locator("#sheet.open [data-ai-act]").count() === 7, "dijeljenje: odgovor otvara pregled");
  check(!/text=/.test(await pg.evaluate(() => location.href)), "dijeljenje: adresa očišćena");
  await pg.click("[data-ai-none]"); await pg.waitForTimeout(300);
  check(!(await recs(pg, "rem")).some(r => r.title === "Kontrola 2"), "dijeljenje: „Ništa ne upisuj” ne upisuje");

  /* dokument (PDF) bez AI-a: spremi i otvori */
  await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300);
  await pg.click("#docUp"); await pg.waitForTimeout(200);
  await pg.setInputFiles("#rdF", {name: "nalaz-krvi.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n")});
  await pg.waitForTimeout(500);
  check(await pg.locator("#rdExt").count() === 1, "dokument: ponuda vanjskog AI-a bez ključa");
  await pg.click("#rdKeep"); await pg.waitForTimeout(400);
  const doc = (await recs(pg, "vet")).find(r => r.kind === "doc" && r.title === "nalaz-krvi");
  check(doc && doc.media && doc.media.length === 1, "dokument: spremljen u Zdravlje");
  await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300);
  await pg.click(`[data-vet="${doc.id}"]`); await pg.waitForTimeout(300);
  check(await pg.locator("#sheet .thumb.file").count() === 1, "dokument: sličica PDF-a");
  await pg.click("#sheet .thumb.file"); await pg.waitForTimeout(400);
  check(await pg.locator(".lightbox.doc a[download]").count() === 1, "dokument: preglednik s preuzimanjem");
  await pg.click(".lightbox .lbx"); await pg.waitForTimeout(200);

  /* s AI ključem (lažni OpenAI-kompatibilni servis): čitanje dokumenta i AI trener */
  let lastBody = null;
  await pg.route("https://mock.ai/**", async r => { lastBody = r.request().postDataJSON(); await r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({choices: [{message: {content: SAMPLE.replace("Kontrola uha", "Kontrola AI")}}]})}); });
  await pg.evaluate(() => localStorage.setItem("sapa.ai", JSON.stringify({provider: "custom", key: "k", model: "m", base: "https://mock.ai/v1"})));
  await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300);
  await pg.click("#docUp"); await pg.waitForTimeout(200);
  await pg.setInputFiles("#rdF", {name: "recept.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n")});
  await pg.waitForSelector("#rdOut [data-ai-act]", {timeout: 8000}).catch(() => {});
  const parts = lastBody && lastBody.messages[1].content;
  check(Array.isArray(parts) && parts.some(p => p.type === "file" && /^data:application\/pdf;base64,/.test(p.file.file_data)), "AI dokument: PDF poslan kao datoteka");
  check(Array.isArray(parts) && /Danas je/.test(parts[0].text) && /## Zdravlje/.test(parts[0].text), "AI dokument: upute i podaci o psu");
  check(await pg.locator("#rdOut [data-ai-act]").count() === 7, "AI dokument: pregled prijedloga");
  await pg.locator("#rdOut [data-ai-act]").nth(2).uncheck(); await pg.locator("#rdOut [data-ai-act]").nth(3).uncheck();   // bez zdravlja i lijeka → dokument se ipak spremi
  await pg.click("#rdOut [data-ai-apply]"); await pg.waitForTimeout(500);
  check((await recs(pg, "vet")).some(r => r.kind === "doc" && r.title === "recept"), "AI dokument: dokument sačuvan i bez zdravstvenog zapisa");
  check((await recs(pg, "rem")).some(r => r.title === "Kontrola AI"), "AI dokument: podsjetnik upisan");

  await pg.goto(U + "#trener"); await pg.waitForTimeout(300);
  await pg.fill("#chatIn", "Zapiši kontrolu"); await pg.click("#chatF button[type=submit]");
  await pg.waitForSelector(".msg:not(.me) .btn", {timeout: 8000}).catch(() => {});
  check(/sapa/.test(lastBody && lastBody.messages[0].content || ""), "AI trener: format radnji u uputama");
  const shown = await pg.locator(".msg:not(.me)").last().innerText();
  check(!/```|"actions"/.test(shown), "AI trener: blok sapa nije prikazan kao tekst");
  await pg.click(".msg:not(.me) .btn"); await pg.waitForTimeout(300);
  check(await pg.locator("#aiRv [data-ai-act]").count() === 7, "AI trener: pregled prijedloga");
  await ctx.close();
}

/* ---------- engleski: sučelje i izvoz ---------- */
{
  const {ctx, pg} = await setup("en-GB", "en"); const U = "http://localhost:8797/";
  await pg.goto(U + "#trener"); await pg.waitForTimeout(400);
  await pg.click("[data-ai-ext]"); await pg.waitForTimeout(200);
  const txt = await pg.locator("#sheet").innerText();
  check(/Ask your own AI/.test(txt) && !/Pitanje|Odgovor tvog|Kopiraj/.test(txt), "EN: listić za vanjski AI na engleskom");
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click("#xDl")]);
  const md = await readFile(await dl.path(), "utf8");
  check(/^# Paw to Paw: Rex/m.test(md) && /## Instructions for the AI/.test(md) && /## Response format \(required\)/.test(md) && !/## Upute|## Profil psa/.test(md), "EN: izvoz na engleskom");
  await pg.goto(U + "#zdravlje"); await pg.waitForTimeout(300);
  await pg.click("#docUp"); await pg.waitForTimeout(200);
  const dtxt = await pg.locator("#sheet").innerText();
  check(/Add a document/.test(dtxt) && !/Učitaj|Odaberi/.test(dtxt), "EN: dokumenti na engleskom");
  await ctx.close();
}
await browser.close(); srv.close();
ok.forEach(x => console.log("✓", x));
if (errs.length) { console.error(errs.map(x => "✗ " + x).join("\n")); process.exit(1); }
console.log(`AI bez ključa: ${ok.length} provjera prošlo`);
