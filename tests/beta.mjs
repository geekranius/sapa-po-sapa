// Zatvorena beta (CI): lokalni Worker + D1 (wrangler dev). Pozivnice, ograničen broj mjesta (tko prvi, njegovo),
// ukućani bez trošenja mjesta, korisnici od prije, administracija; ekran dobrodošlice na HR i EN.
import { spawn } from "node:child_process"; import { chromium } from "playwright"; import fs from "node:fs";
const PORT = 8789, U = `http://localhost:${PORT}/`, DIR = "tmp-beta", ADM = "adm_test", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.rmSync(DIR, {recursive: true, force: true});
const WR = fs.existsSync("node_modules/.bin/wrangler") ? "node_modules/.bin/wrangler" : "npx";
const wr = spawn(WR, (WR === "npx" ? ["wrangler"] : []).concat(["dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", DIR]), {stdio: ["ignore", "pipe", "pipe"], env: Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"})});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { const r = await fetch(U + "api/config"); if (r.ok) break; } catch (e) {} await wait(1000); }
const api = async (path, opt = {}, hdr = {}) => { const r = await fetch(U + "api/beta/" + path, Object.assign({}, opt, {headers: Object.assign({"content-type": "application/json"}, hdr)})); return {s: r.status, j: await r.json().catch(() => null)}; };
const admin = (path, opt = {}) => api(path, opt, {authorization: "Bearer " + ADM});
const claim = (sub, invite, email) => api("test-claim", {method: "POST", body: JSON.stringify({sub, invite, email})});

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  /* ---------- poslužitelj ---------- */
  ok((await api("status")).j.mode === "open", "zadano: otvoreno");
  ok((await claim("old-user")).j.ok, "otvoreno: prijava prolazi (korisnik od prije)");
  ok((await admin("admin")).s === 200 && (await api("admin")).s === 401, "administracija samo s tokenom");
  ok((await admin("admin/config", {method: "PUT", body: JSON.stringify({mode: "invite", cap: 2})})).j.mode === "invite", "uključena beta, 2 mjesta");
  const inv = (await admin("admin/invite", {method: "POST", body: JSON.stringify({seats: 5, note: "Test"})})).j.code;
  ok(/^[A-Za-z0-9_-]{6,}$/.test(inv || ""), "pozivnica napravljena");
  let st = (await api("status?invite=" + inv)).j;
  ok(st.mode === "invite" && st.invite.valid && st.invite.left === 2, `status: pozivnica vrijedi, ${st.invite && st.invite.left} mjesta (ograničeno ukupnim brojem)`);
  ok((await claim("u-noinvite")).j.error === "beta_closed", "bez pozivnice: zatvoreno");
  ok((await claim("old-user")).j.ok, "korisnik od prije zadržava pristup");
  ok((await claim("u1", inv)).j.kind === "invite" && (await claim("u2", inv)).j.kind === "invite", "prva dva s pozivnicom ulaze");
  ok((await claim("u3", inv)).j.error === "beta_full", "treći: mjesta popunjena");
  ok((await claim("u1")).j.ok, "zauzeto mjesto vrijedi i bez pozivnice (novi uređaj)");
  ok((await claim("u9", "nepostoji123")).j.error === "beta_closed", "nepostojeća pozivnica: zatvoreno");
  st = (await api("status?invite=" + inv)).j; ok(st.left === 0 && st.invite.valid === false, "status: 0 slobodnih");
  /* ukućani */
  ok((await api("household", {method: "POST", body: JSON.stringify({email: "mama@example.com"})}, {"x-test-sub": "u3"})).s === 403, "bez mjesta ne može pozivati ukućane");
  ok((await api("household", {method: "POST", body: JSON.stringify({email: "mama@example.com"})}, {"x-test-sub": "u1"})).j.ok, "korisnik s mjestom pozove ukućana");
  ok((await claim("mama-sub", "", "Mama@Example.com")).j.kind === "household", "ukućanin ulazi bez pozivnice i ne troši mjesto");
  ok((await admin("admin/allow", {method: "POST", body: JSON.stringify({email: "vip@example.com"})})).j.ok && (await claim("vip-sub", "", "vip@example.com")).j.kind === "admin", "ručno dodan pristup");
  const a = (await admin("admin")).j;
  ok(a.usage.invite === 2 && a.usage.household === 1 && a.usage.legacy === 1 && a.usage.admin === 1 && a.invites[0].used === 2, "administracija: brojke");
  ok(!JSON.stringify(a).includes("mama@example.com"), "e-adrese se ne spremaju");
  await admin("admin/config", {method: "PUT", body: JSON.stringify({mode: "invite", cap: 3})});
  ok((await claim("u3", inv)).j.kind === "invite", "povećan broj mjesta: sljedeći ulazi");
  await admin("admin/invite/" + inv, {method: "PUT", body: JSON.stringify({active: false})});
  await admin("admin/config", {method: "PUT", body: JSON.stringify({mode: "invite", cap: 10})});
  ok((await claim("u4", inv)).j.error === "beta_closed", "ugašena pozivnica ne vrijedi");

  /* ---------- popis korisnika (uz pristanak), obavijest o prijavi i anonimno korištenje ---------- */
  await admin("admin/config", {method: "PUT", body: JSON.stringify({mode: "open", cap: 10})});
  const users = (path, opt = {}, hdr = {}) => fetch(U + "api/users/" + path, Object.assign({}, opt, {headers: Object.assign({"content-type": "application/json"}, hdr)})).then(async r => ({s: r.status, j: await r.json().catch(() => null)}));
  const uadm = async () => (await users("admin", {}, {authorization: "Bearer " + ADM})).j;
  const UID1 = "uid_test_aaaaaaaaaaaa", UID2 = "uid_test_bbbbbbbbbbbb";
  ok((await users("register", {method: "POST", body: JSON.stringify({uid: "kratko"})})).s === 400, "popis: neispravan ID odbijen");
  ok((await users("register", {method: "POST", body: JSON.stringify({uid: UID1, name: "Ana", dogs: [{name: "Rex", breed: "Mješanac"}], lang: "hr"})})).j.new === true, "popis: novi upis");
  ok((await users("register", {method: "POST", body: JSON.stringify({uid: UID1, name: "Ana", dogs: [{name: "Rex"}, {name: "Luna", breed: "Pudl"}], lang: "hr"})})).j.ok, "popis: osvježavanje (novi pas)");
  ok((await api("test-claim", {method: "POST", body: JSON.stringify({sub: "ana-sub", email: "ana@example.com", name: "Ana Horvat", note: {uid: UID1, reg: true, lang: "hr"}})})).j.ok, "prijava Googleom uz pristanak");
  ok((await api("test-claim", {method: "POST", body: JSON.stringify({sub: "anon-sub", email: "anon@example.com", name: "Netko", note: {uid: UID2, reg: false, lang: "en"}})})).j.ok, "prijava Googleom bez pristanka");
  let ua = await uadm(); const ana = (ua.users || []).find(u => u.uid === UID1);
  ok(ana && ana.email === "ana@example.com" && ana.gname === "Ana Horvat" && ana.name === "Ana" && ana.dogs.length === 2 && ana.signins === 1 && ana.mailed > 0, "popis: e-adresa iz Google prijave, psi, broj prijava, e-mail poslan");
  ok(ua.total === 1 && !JSON.stringify(ua).includes("anon@example.com") && !(ua.users || []).some(u => u.uid === UID2), "bez pristanka: ništa u popisu");
  ok((await users("admin")).s === 401, "popis samo uz ADMIN_TOKEN");
  const today = new Date().toISOString().slice(0, 10), use = b => users("usage", {method: "POST", body: JSON.stringify(Object.assign({day: today}, b))});
  await use({first: true, lang: "en", plat: "android", pwa: true, routes: ["danas", "trening"], feat: ["trening"]});
  await use({first: false, routes: ["setnja", "<b>x</b>"]});
  await use({first: true, lang: "hr", plat: "ios", routes: ["danas"]});
  ok((await use({day: "2001-01-01", first: true})).s === 400, "korištenje: stari dan odbijen");
  ua = await uadm(); const sum = k => ((ua.usage.sums || []).find(x => x.k === k) || {}).n;
  ok(ua.usage.days.length === 1 && ua.usage.days[0].n === 2 && sum("r:danas") === 2 && sum("r:setnja") === 1 && sum("plat:android") === 1 && sum("f:trening") === 1 && !ua.usage.sums.some(x => /<|>/.test(x.k)), "korištenje: dnevni zbrojevi bez oznake uređaja");
  ok((await users("forget", {method: "POST", body: JSON.stringify({uid: UID1})})).j.ok && (await uadm()).total === 0, "povučen pristanak: zapis obrisan");
  await admin("admin/config", {method: "PUT", body: JSON.stringify({mode: "invite", cap: 10})});

  /* administracija bez profila (nova adresa, tuđi uređaj) */
  { const c0 = await browser.newContext({viewport: {width: 390, height: 860}}), p0 = await c0.newPage(); await p0.goto(U + "#admin"); await p0.waitForTimeout(900);
    ok(await p0.locator("#admTok").isVisible(), "administracija se otvara i bez profila"); await c0.close(); }
  /* ---------- ekran dobrodošlice ---------- */
  const inv2 = (await admin("admin/invite", {method: "POST", body: JSON.stringify({seats: 3})})).j.code;
  for (const lang of ["hr", "en"]) {
    const T = (hr, en) => lang === "en" ? en : hr;
    const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: lang === "en" ? "en-GB" : "hr-HR"});
    await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
    const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${lang}] pageerror: ${e.message}`));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(1200);
    let txt = await pg.locator("#wel").innerText();
    ok(/zatvorenoj beti|closed beta/.test(txt) && await pg.locator("#welBtns").isHidden(), `[${lang}] bez pozivnice: zatvoreno, gumbi skriveni`);
    ok(lang === "hr" || !/zatvorenoj|Pozvan|Prijava Googleom/.test(txt), `[${lang}] tekst na engleskom`);
    await pg.goto(U + "?lang=" + lang + "&invite=" + inv2); await pg.waitForTimeout(1200);
    txt = await pg.locator("#wel").innerText();
    ok(T(/Pozvan\/a si/, /You’re invited/).test(txt) && /3/.test(txt), `[${lang}] s pozivnicom: poziv i broj mjesta`);
    ok(!/invite=/.test(await pg.evaluate(() => location.href)) && await pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.invite"))) === inv2, `[${lang}] pozivnica zapamćena, adresa očišćena`);
    /* administracija u aplikaciji */
    await pg.evaluate(() => localStorage.setItem("sapa.betaOk", "true"));
    await pg.goto(U + "?lang=" + lang); await pg.waitForTimeout(600);
    ok(await pg.locator("#welReg").isVisible() && !(await pg.locator("#welReg").isChecked()) && !(await pg.locator("#welStats").isChecked()), `[${lang}] dobrodošlica pita za popis korisnika i anonimne podatke (nije unaprijed označeno)`);
    await pg.fill("#welN", "Test" + lang); await pg.check("#welReg"); await pg.check("#welStats"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Rex" + lang);
    for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
    await pg.waitForTimeout(3800);
    ok(!(await pg.locator("#askCard").count()), `[${lang}] Danas ne pita ponovno`);
    const ul = await uadm();
    ok((ul.users || []).some(u => u.name === "Test" + lang && u.dogs.some(d => d.name === "Rex" + lang) && u.lang === lang), `[${lang}] novi korisnik upisan s imenom psa`);
    ok((ul.usage.sums || []).some(x => x.k === "r:danas"), `[${lang}] anonimno korištenje poslano`);
    await pg.goto(U + "#admin"); await pg.waitForTimeout(400);
    await pg.fill("#admTok", ADM); await pg.click("#admTokF button[type=submit]"); await pg.waitForSelector("#admNew", {timeout: 5000}).catch(() => {});
    await pg.waitForSelector("#admUsers .list", {timeout: 5000}).catch(() => {});
    ok((await pg.locator("#admUsers").innerText()).includes("Rex" + lang), `[${lang}] administracija: popis korisnika`);
    const at = await pg.locator("main").innerText();
    ok(T(/Zauzeto/, /Taken/).test(at) && T(/Pozivnice/, /Invitations/).test(at) && (lang === "hr" || !/Zauzeto|Pozivnice|Spremi/.test(at)), `[${lang}] administracija prikazana`);
    await pg.waitForSelector("#admFb .small", {timeout: 5000}).catch(() => {});
    const fbt = await pg.locator("#admFb").innerText().catch(() => "");
    ok(/GitHub: ✓ · E-mail: ✓/.test(fbt) && T(/Još nema prijava/, /No reports yet/).test(fbt), `[${lang}] administracija: prijave iz aplikacije`);
    /* korisnik od prije (bez odluke): Danas jednom pita */
    await pg.evaluate(() => { localStorage.removeItem("sapa.regConsent"); localStorage.removeItem("sapa.statsConsent"); });
    await pg.goto(U + "#danas"); await pg.reload(); await pg.waitForTimeout(700);
    ok(await pg.locator("#askCard #askReg").count() === 1, `[${lang}] Danas: pitanje za korisnike od prije`);
    await pg.click("#askSave"); await pg.waitForTimeout(400); await pg.reload(); await pg.waitForTimeout(600);
    ok(!(await pg.locator("#askCard").count()) && await pg.evaluate(() => localStorage.getItem("sapa.regConsent")) === "false", `[${lang}] Danas: odluka zapamćena`);
    await ctx.close();
  }
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); wr.kill("SIGKILL"); wr.stdout.destroy(); wr.stderr.destroy();
fs.rmSync(DIR, {recursive: true, force: true});
if (errs.length) { console.error("\n" + errs.join("\n") + "\n--- wrangler ---\n" + log.slice(-2500)); process.exit(1); }
console.log("Beta: sve provjere prošle"); process.exit(0);
