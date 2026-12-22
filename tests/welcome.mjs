// Prvo pokretanje s Google prijavom (CI): traženje kućanstva u Driveu, učitavanje, „Tko si ti?” s postojećim osobama,
// „Dodaj me”, prazan Drive (novo kućanstvo + čarobnjak), više mapa, HR i EN. Google je lažan (Playwright route).
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
const srv = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p === "/") p = "/index.html";
  if (p.startsWith("/api/")) { res.writeHead(404); return res.end(); }
  try { const b = await readFile(join("public", p)); res.writeHead(200, { "content-type": TYPES[extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8796);
const U = "http://localhost:8796/", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const GSI = `window.google = window.google || {}; google.accounts = {oauth2: {initCodeClient: o => ({requestCode: () => setTimeout(() => o.callback({code: "c0de"}), 20)})}};`;

/* 1) podaci „drugog uređaja”: pas iz čarobnjaka + dvije osobe */
async function remoteRecs() {
  const ctx = await browser.newContext({ locale: "hr-HR", viewport: { width: 390, height: 860 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  const pg = await ctx.newPage(); await pg.goto(U); await wait(600);
  await pg.fill("#welN", "Darko"); await pg.click("[data-mode=new]"); await wait(250); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await wait(180); }
  const recs = await pg.evaluate(() => [...window.CORE.S.recs.values()]);
  await ctx.close();
  const me = recs.find(r => r.c === "person"); me.email = "darko@example.com";
  recs.push({c: "person", id: "person-mama", name: "Mama", email: "mama@example.com", color: "#2f8a3a", created: Date.now() + 1, u: Date.now(), d: "dev-other"});
  recs.push({c: "house", id: "house", name: "Kuća Test", u: Date.now(), d: "dev-other"});
  return recs.map(r => Object.assign({}, r, {d: "dev-other"}));
}
const RECS = await remoteRecs();
ok(RECS.some(r => r.c === "dog" && r.name === "Rex"), "pripremljeni podaci kućanstva (pas Rex, Darko, Mama)");

/* 2) lažni Google: folders = {id: {sync: bool, files: n}} */
async function setup(locale, folders) {
  const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 860 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  const calls = {created: 0, uploads: 0};
  await ctx.route("**/api/config", r => r.fulfill({json: {googleClientId: "test.apps.googleusercontent.com", serverAuth: true, googleApiKey: "k", googleAppId: "1", hub: false}}));
  await ctx.route("**/api/google/token", r => r.fulfill({json: {access_token: "AT", expires_in: 3600, refresh_token: "RT", scope: "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/drive.file"}}));
  await ctx.route("https://accounts.google.com/gsi/client", r => r.fulfill({contentType: "text/javascript", body: GSI}));
  await ctx.route("https://www.googleapis.com/**", async r => {
    const u = new URL(r.request().url()), m = r.request().method(), q = u.searchParams.get("q") || "";
    if (u.pathname === "/oauth2/v3/userinfo") return r.fulfill({json: {email: "darko@example.com", given_name: "Darko", name: "Darko P"}});
    if (u.pathname.startsWith("/upload/")) { calls.uploads++; (calls.up = calls.up || []).push(m + " " + u.pathname); return r.fulfill({json: {id: "mine-" + calls.uploads}}); }
    if (u.pathname === "/drive/v3/files" && m === "POST") { calls.created++; return r.fulfill({json: {id: "NEW" + calls.created}}); }
    if (u.pathname === "/drive/v3/files") {
      if (/name='Šapa po šapa'/.test(q)) return r.fulfill({json: {files: Object.keys(folders).map((id, i) => ({id, name: "Šapa po šapa", modifiedTime: new Date(Date.now() - i * 864e5).toISOString(), owners: [{displayName: "Darko", emailAddress: "darko@example.com"}]}))}});
      let mm = q.match(/name='(sync|media)'.*'([^']+)' in parents/);
      if (mm) { const f = folders[mm[2]]; return r.fulfill({json: {files: f && (mm[1] === "media" || f.files) ? [{id: mm[1] + "-" + mm[2]}] : []}}); }
      mm = q.match(/^'sync-([^']+)' in parents/);
      if (mm) { const f = folders[mm[1]] || {}; return r.fulfill({json: {files: Array.from({length: f.files || 0}, (_, i) => ({id: `file-${mm[1]}-${i}`, name: `dev-other${i}.json`, modifiedTime: new Date().toISOString()}))}}); }
      return r.fulfill({json: {files: []}});
    }
    const fm = u.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (fm && u.searchParams.get("alt") === "media") return r.fulfill({json: {app: "sapa-po-sapa", v: 1, recs: RECS}});
    if (fm) return r.fulfill({json: {id: fm[1], trashed: false}});
    return r.fulfill({json: {}});
  });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push(`[${locale}] pageerror: ${e.message}`));
  await pg.goto(U); await wait(700);
  return {ctx, pg, calls};
}
const signIn = async pg => { await pg.click("[data-mode=join]"); };
const stageText = pg => pg.locator("#welStage").innerText();

for (const locale of ["hr-HR", "en-GB"]) {
  const en = locale === "en-GB", T = (hr, e) => en ? e : hr;
  /* A) jedno kućanstvo s podacima (+ jedna prazna mapa): sam ga nađe, nudi postojeće osobe */
  {
    const {ctx, pg, calls} = await setup(locale, {H1: {files: 2}, H2: {files: 0}});
    ok(await pg.locator("[data-mode=join]").isVisible(), `[${locale}] početak: gumb za prijavu Googleom`);
    await signIn(pg); await pg.waitForSelector("#welStage [data-me]", {timeout: 8000}).catch(() => {});
    const tx = await stageText(pg);
    ok(T(/Tko si ti\?/, /Who are you\?/).test(tx), `[${locale}] nakon prijave: „Tko si ti?” bez upisivanja imena`);
    ok(/Darko/.test(tx) && /Mama/.test(tx) && /Rex/.test(tx) && /Kuća Test/.test(tx), `[${locale}] popis osoba, pas i naziv kućanstva iz Drivea`);
    const first = await pg.locator("#welStage [data-me]").first().innerText();
    ok(/Darko/.test(first) && T(/tvoj Google račun/, /your Google account/).test(first), `[${locale}] tvoj Google račun prvi i označen`);
    ok(await pg.evaluate(() => JSON.parse(localStorage.getItem("sapa.folder") || "null")?.id) === "H1", `[${locale}] spojena mapa s podacima, ne prazna`);
    if (en) ok(!/[čćžšđ]|Tko|Dodaj|kućanstv/i.test(tx.replace(/Kuća Test/g, "")), `[${locale}] tekst na engleskom`);
    await pg.locator("#welStage [data-me]").first().click(); await wait(500);
    ok(await pg.locator("#nav").isVisible() && /Rex/.test(await pg.locator("#dogName").innerText()), `[${locale}] odabir: otvara se aplikacija s psom Rex`);
    ok(await pg.evaluate(() => window.CORE.people().length) === 2, `[${locale}] nije napravljena nova osoba`);
    ok(calls.created === 0, `[${locale}] nije napravljena nova mapa u Driveu`);
    /* ponovno pokretanje: ostaje prijavljen kao Darko */
    await pg.reload(); await wait(700);
    ok(await pg.locator("#nav").isVisible(), `[${locale}] nakon osvježavanja ravno u aplikaciju`);
    await ctx.close();
  }
  /* B) nisi na popisu: dodaj me (ime iz Google računa) */
  {
    const {ctx, pg} = await setup(locale, {H1: {files: 1}});
    await signIn(pg); await pg.waitForSelector("#welStage [data-me]", {timeout: 8000}).catch(() => {});
    await pg.fill("#welN", "Ivan"); await pg.click("#welNew button"); await wait(500);
    const ppl = await pg.evaluate(() => window.CORE.people().map(p => p.name + "|" + (p.email || "")));
    ok(ppl.includes("Ivan|darko@example.com") && await pg.locator("#nav").isVisible(), `[${locale}] „Dodaj me”: nova osoba s Gmailom, aplikacija otvorena`);
    await ctx.close();
  }
  /* C) prazan Drive: novi pas, kućanstvo se napravi, ime predloženo iz Googlea */
  {
    const {ctx, pg, calls} = await setup(locale, {});
    await signIn(pg); await pg.waitForSelector("#welNew", {timeout: 8000}).catch(() => {});
    const tx = await stageText(pg);
    ok(T(/Dobro došao/, /Welcome/).test(tx) && T(/Odaberi podijeljenu mapu/, /Pick a shared folder/).test(tx), `[${locale}] prazan Drive: novi pas ili podijeljena mapa`);
    ok(await pg.inputValue("#welN") === "Darko", `[${locale}] ime predloženo iz Google računa`);
    await pg.click("#welNew button"); await pg.waitForSelector("#dogWiz #wName", {timeout: 8000}).catch(() => {});
    ok(await pg.locator("#dogWiz #wName").isVisible(), `[${locale}] otvara se čarobnjak za psa (ne ostaje na dobrodošlici)`);
    ok(calls.created >= 1 && await pg.evaluate(() => !!JSON.parse(localStorage.getItem("sapa.folder") || "null")), `[${locale}] kućanstvo napravljeno u Driveu`);
    await ctx.close();
  }
  /* D) dvije mape s podacima: korisnik bira */
  {
    const {ctx, pg} = await setup(locale, {H1: {files: 2}, H3: {files: 1}});
    await signIn(pg); await pg.waitForSelector("#welStage [data-hj]", {timeout: 8000}).catch(() => {});
    ok(await pg.locator("#welStage [data-hj]").count() === 2, `[${locale}] više kućanstava: ponuđen izbor`);
    await pg.locator("#welStage [data-hj]").nth(1).click(); await pg.waitForSelector("#welStage [data-me]", {timeout: 8000}).catch(() => {});
    ok(await pg.locator("#welStage [data-me]").count() === 2, `[${locale}] nakon izbora: „Tko si ti?”`);
    await ctx.close();
  }
}
/* G) čarobnjak za novog psa bez ijednog psa: „Na početak” vraća na prijavu, bez zaostale osobe */
{
  const {ctx, pg} = await setup("hr-HR", {});
  await pg.fill("#welN", "Darko").catch(() => {}); await pg.click("[data-mode=new]"); await wait(300);
  if (!(await pg.locator("#dogWiz").count())) { await pg.fill("#welN", "Darko"); await pg.click("#welNew button").catch(() => {}); await wait(300); }
  ok(await pg.locator("#dogWiz #wHome").isVisible(), "čarobnjak bez psa: gumb „Na početak”");
  await pg.click("#wHome"); await wait(400);
  ok(await pg.locator("[data-mode=join]").isVisible() && !(await pg.locator("#dogWiz").count()), "„Na početak”: opet dobrodošlica s prijavom Googleom");
  ok(await pg.evaluate(() => window.CORE.people().length) === 0, "„Na početak”: ne ostaje prazna osoba");
  await pg.reload(); await wait(700);
  ok(await pg.locator("[data-mode=join]").isVisible(), "nakon osvježavanja i dalje dobrodošlica");
  await ctx.close();
}
/* H) promjena jezika na početnoj radi i kad adresa ima #… (prije: samo skok unutar stranice, ništa se ne dogodi) */
{
  const {ctx, pg} = await setup("en-GB", {});
  await pg.goto(U + "#danas"); await wait(700);
  await pg.click("[data-wlang=hr]"); await wait(1200);
  ok(await pg.evaluate(() => document.documentElement.lang) === "hr" && /Šapa po šapa/.test(await pg.locator("#main").innerText()), "jezik: Hrvatski s adresom #danas učita hrvatski");
  await pg.click("[data-wlang=en]"); await wait(1200);
  ok(await pg.evaluate(() => document.documentElement.lang) === "en", "jezik: natrag na English");
  await ctx.close();
}
/* E) vlastita datoteka ručno obrisana na Driveu (u otpadu): ne piše u nju, nego napravi novu sa svim zapisima */
{
  const {ctx, pg, calls} = await setup("hr-HR", {H1: {files: 2}});
  await signIn(pg); await pg.waitForSelector("#welStage [data-me]", {timeout: 8000}).catch(() => {});
  await pg.locator("#welStage [data-me]").first().click(); await wait(800);
  await pg.evaluate(() => localStorage.setItem("sapa.myFile", JSON.stringify("TRASHED")));
  calls.up = [];
  await pg.evaluate(async () => { const SY = await import("/js/sync.js"); await SY.syncNow(); });
  ok(!calls.up.some(x => /TRASHED/.test(x)) && calls.up.some(x => /^POST .*\/upload\/drive\/v3\/files$/.test(x)), "obrisana datoteka uređaja: napravljena nova, ne piše u otpad (" + calls.up.join(", ") + ")");
  await ctx.close();
}
/* F) član kućanstva bez psa: nakon osvježavanja nudi „Učitaj ponovno”, ne čarobnjak */
{
  const {ctx, pg} = await setup("hr-HR", {H1: {files: 2}});
  await signIn(pg); await pg.waitForSelector("#welStage [data-me]", {timeout: 8000}).catch(() => {});
  await pg.locator("#welStage [data-me]").first().click(); await wait(800);
  await pg.evaluate(() => { for (const d of window.CORE.dogs()) window.CORE.S.recs.delete(d.id); window.APP.render(); });
  await wait(300);
  ok(await pg.locator("#welReload").isVisible() && !(await pg.locator("#dogWiz").count()), "bez psa: „Učitaj ponovno” umjesto čarobnjaka");
  await ctx.close();
}
await browser.close(); srv.close();
if (errs.length) { console.error("\n" + errs.join("\n")); process.exit(1); }
console.log("Dobrodošlica: sve provjere prošle"); process.exit(0);
