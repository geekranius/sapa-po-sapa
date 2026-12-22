// Prijave iz aplikacije (CI): lokalni Worker + D1 (wrangler dev) i lažni GitHub API.
// Prijava → GitHub issue (oznake, bez e-adrese, bez @spominjanja) i e-mail; status i odgovor u „Moje prijave”; zamka za botove; ograničenje.
import { spawn } from "node:child_process"; import { createServer } from "node:http"; import { chromium } from "playwright"; import fs from "node:fs";
const PORT = 8788, U = `http://localhost:${PORT}/`, DIR = "tmp-feedback", ADM = "adm_test", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* lažni GitHub */
const issues = [];
const gh = createServer((req, res) => {
  let b = ""; req.on("data", d => b += d); req.on("end", () => {
    const send = (o, s = 200) => { res.writeHead(s, {"content-type": "application/json"}); res.end(JSON.stringify(o)); };
    if (req.headers.authorization !== "Bearer gh_test") return send({message: "Bad credentials"}, 401);
    const u = new URL(req.url, "http://x"), m = u.pathname.match(/^\/gh\/repos\/geekranius\/sapa-po-sapa-arhiva\/issues(?:\/(\d+))?(\/comments)?$/);
    if (!m) return send({message: "Not Found"}, 404);
    if (req.method === "POST" && !m[1]) { const j = JSON.parse(b); const is = Object.assign({number: issues.length + 1, state: "open", state_reason: null, comments: 0, cs: []}, j); issues.push(is); return send({number: is.number}); }
    const is = issues[Number(m[1]) - 1]; if (!is) return send({message: "Not Found"}, 404);
    if (m[2]) return send(is.cs.map(c => ({body: c})));
    send({number: is.number, state: is.state, state_reason: is.state_reason, comments: is.cs.length, labels: (is.labels || []).map(n => ({name: n}))});
  });
}).listen(8781);

fs.rmSync(DIR, {recursive: true, force: true});
const WR = fs.existsSync("node_modules/.bin/wrangler") ? "node_modules/.bin/wrangler" : "npx";
const wr = spawn(WR, (WR === "npx" ? ["wrangler"] : []).concat(["dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", DIR]), {stdio: ["ignore", "pipe", "pipe"], env: Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"})});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { const r = await fetch(U + "api/config"); if (r.ok) break; } catch (e) {} await wait(1000); }
const post = async o => { const r = await fetch(U + "api/feedback", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(o)}); return {s: r.status, j: await r.json().catch(() => null)}; };
const admin = async () => (await fetch(U + "api/feedback/admin", {headers: {authorization: "Bearer " + ADM}})).json();

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  /* ---------- poslužitelj ---------- */
  ok((await post({kind: "bug", text: "kratko"})).s === 400, "prekratak opis se odbija");
  const a = await post({kind: "bug", text: "Dnevnik se ne otvara kad kliknem ikonu.\nPiše @darko i @github.", contact: "ana@example.com", page: "dnevnik", lang: "hr", diag: {app: "sapa-v17", errors: [{m: "x is undefined"}]}});
  ok(a.s === 200 && a.j.ok && a.j.issue === 1 && /^fb_/.test(a.j.id), "prijava problema → GitHub issue #1");
  const i1 = issues[0];
  ok(i1 && i1.title === "Dnevnik se ne otvara kad kliknem ikonu." && i1.labels.join() === "prijava,iz-aplikacije", "naslov iz prvog reda, oznake prijava + iz-aplikacije");
  ok(i1 && !i1.body.includes("ana@example.com") && i1.body.includes("> Piše @​darko") && !/@darko/.test(i1.body), "issue bez e-adrese, @spominjanja nikoga ne obavještavaju");
  ok(i1 && i1.body.includes("x is undefined") && i1.body.includes("<details>"), "tehnički podaci u issueu");
  const longT = "Bilo bi super kad bi aplikacija imala izazove za cijelu ulicu i tablicu s bodovima za svaki tjedan u godini";
  const b = await post({kind: "idea", text: longT, lang: "en"});
  ok(b.j.issue === 2 && issues[1].labels[0] === "prijedlog" && issues[1].title.length <= 80 && issues[1].title.endsWith("…"), "prijedlog: oznaka prijedlog, dugi naslov skraćen");
  const c = await post({kind: "partner", text: "Mi smo pet centar u Zagrebu i htjeli bismo sponzorirati izazove.", org: "Pet centar Šapica", contact: "info@sapica.hr"});
  ok(c.j.issue === 3 && issues[2].labels[0] === "suradnja" && issues[2].body.includes("Pet centar Šapica"), "suradnja: oznaka i organizacija");
  const n = issues.length; const hp = await post({kind: "bug", text: "Kupite jeftine satove na mojoj stranici", hp: "x"});
  ok(hp.j.ok && issues.length === n, "zamka za botove: tiho prihvaćeno, bez issuea");
  const ad = await admin();
  ok((await fetch(U + "api/feedback/admin")).status === 401 && ad.items.length === 3 && ad.items.some(x => x.contact === "info@sapica.hr"), "administracija s tokenom vidi kontakt");
  ok(ad.items.every(x => x.mailed === 1), "e-mail poslan za svaku prijavu (" + ad.items.map(x => x.mailed).join(",") + ")");
  /* status i odgovor */
  issues[0].state = "closed"; issues[0].state_reason = "completed"; issues[0].cs.push("Hvala!", "Odgovor: Popravljeno, ažuriraj aplikaciju.\n\n---\n_Generated by a tool_");
  issues[1].labels.push("u-izradi");
  const st = (await (await fetch(U + "api/feedback/status?ids=" + [a.j.id, b.j.id, "fb_nepostoji1"].join(","))).json()).items;
  const s1 = st.find(x => x.id === a.j.id), s2 = st.find(x => x.id === b.j.id);
  ok(st.length === 2 && s1.state === "closed" && s1.reason === "completed" && s1.reply === "Popravljeno, ažuriraj aplikaciju.", "status: riješeno + odgovor");
  ok(s2.state === "open" && s2.labels.join() === "u-izradi" && !s2.reply, "status: u izradi (oznake vrste se ne vraćaju)");
  ok(!JSON.stringify(st).includes("ana@example.com") && !("body" in s1), "status ne otkriva opis ni kontakt");

  /* ---------- aplikacija ---------- */
  for (const lang of ["hr", "en"]) {
    const T = (hr, en) => lang === "en" ? en : hr;
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(id => { try { localStorage.setItem("sapa.dog2d", "true"); localStorage.setItem("sapa.fb", JSON.stringify([{id, kind: "bug", title: "Dnevnik se ne otvara", at: Date.now() - 864e5, issue: 1}])); } catch (e) {} }, a.j.id);
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(1200);
    await pg.click("#helpBtn"); await pg.click("#helpFb"); await pg.waitForSelector("#fbText");
    ok(await pg.locator("#sheet.open [data-fbk]").count() === 3, `[${lang}] „?” otvara obrazac s tri vrste`);
    await pg.waitForSelector("#fbMine .li"); await pg.waitForTimeout(300);
    const mine = await pg.locator("#fbMine").innerText();
    ok(mine.includes(T("Riješeno", "Fixed")) && mine.includes("Popravljeno, ažuriraj aplikaciju."), `[${lang}] Moje prijave: status i odgovor`);
    await pg.click("[data-fbk=partner]");
    ok(await pg.locator("#fbOrg").isVisible() && !(await pg.locator("#fbDiag").isChecked()), `[${lang}] suradnja: polje za organizaciju`);
    await pg.click("[data-fbk=idea]");
    ok(!(await pg.locator("#fbOrg").isVisible()), `[${lang}] prijedlog: bez organizacije`);
    await pg.fill("#fbText", "Tamna tema za noćne šetnje bila bi odlična.");
    await pg.fill("#fbMail", "krivo@");
    await pg.click("#fbSend"); await pg.waitForTimeout(300);
    ok(issues.length === 3 + (lang === "en" ? 1 : 0), `[${lang}] neispravna e-adresa se ne šalje`);
    await pg.fill("#fbMail", "");
    await pg.click("#fbSend"); await pg.waitForFunction(n => JSON.parse(localStorage.getItem("sapa.fb") || "[]").length === n, 2, {timeout: 8000}).catch(() => {});
    const last = issues[issues.length - 1];
    ok(last && last.title === "Tamna tema za noćne šetnje bila bi odlična." && last.labels[0] === "prijedlog", `[${lang}] prijedlog iz aplikacije stigao kao issue`);
    ok(await pg.locator("#fbMine .li").count() === 2 && (await pg.inputValue("#fbText")) === "", `[${lang}] nova prijava u „Moje prijave”, obrazac očišćen`);
    const txt = await pg.locator("#sheet").innerText();
    if (lang === "en") ok(!/Prijavi|Opis|Pošalji|Moje prijave|Zaprimljeno|Suradnja/.test(txt), "[en] obrazac na engleskom");
    const w = await pg.evaluate(() => document.documentElement.scrollWidth); ok(w <= 390, `[${lang}] bez vodoravnog pomicanja (${w}px)`);
    /* gumbi u „Više” */
    await pg.click("#sheetBack"); await pg.goto(U + "?lang=" + lang + "#vise"); await pg.waitForTimeout(500);
    if (await pg.locator("[data-fbopen=partner]").count()) { await pg.click("[data-fbopen=partner]"); await pg.waitForSelector("#fbOrg"); ok(await pg.locator("[data-fbk=partner][aria-checked=true]").count() === 1, `[${lang}] Više → Suradnja otvara obrazac za suradnju`); }
    await pg.screenshot({path: `tmp-feedback-${lang}.png`});
    await ctx.close();
  }

  /* ---------- ograničenje: 5 na sat s iste adrese ---------- */
  let last = null; for (let i = 0; i < 4; i++) last = await post({kind: "bug", text: "Ponovljena prijava broj " + i});
  ok(last.s === 429, "šesta prijava u satu: 429");
} catch (e) { errs.push("iznimka: " + (e.stack || e)); }
finally { await browser.close(); wr.kill(); gh.close(); fs.rmSync(DIR, {recursive: true, force: true}); }
if (errs.length) { console.log(log.slice(-3000)); console.log("\nGREŠKE:\n" + errs.join("\n")); process.exit(1); }
console.log("\nPrijave: sve u redu"); process.exit(0);
