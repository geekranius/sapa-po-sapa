// MCP poslužitelj (CI): lokalni Worker + D1 (wrangler dev) + Playwright.
// Aplikacija napravi link → AI (ovdje Node kao MCP klijent) čita podatke i predlaže upise → vlasnik ih potvrđuje u aplikaciji.
// Provjerava i šifriranje u bazi, krivi ključ, novi link, isključivanje, cron čišćenje i engleski.
import { spawn, execFileSync } from "node:child_process"; import { chromium } from "playwright"; import fs from "node:fs";
const PORT = 8794, U = `http://localhost:${PORT}/`, DIR = "tmp-mcp", errs = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
fs.rmSync(DIR, {recursive: true, force: true});
const WR = fs.existsSync("node_modules/.bin/wrangler") ? "node_modules/.bin/wrangler" : "npx";
const wargs = a => WR === "npx" ? ["wrangler", ...a] : a;
const wr = spawn(WR, wargs(["dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--persist-to", DIR, "--test-scheduled"]), {stdio: ["ignore", "pipe", "pipe"], env: Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"})});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
for (let i = 0; i < 90; i++) { try { const r = await fetch(U + "api/config"); if (r.ok) break; } catch (e) {} await wait(1000); }
const sql = cmd => execFileSync(WR, wargs(["d1", "execute", "sapa-test", "--local", "--persist-to", DIR, "-c", "tests/wrangler.test.toml", "--json", "--command", cmd]), {encoding: "utf8", env: Object.assign({}, process.env, {WRANGLER_SEND_METRICS: "false"})});
let rid = 0;
async function call(url, method, params, {notify = false, raw = false} = {}) {
  const body = notify ? {jsonrpc: "2.0", method, params} : {jsonrpc: "2.0", id: ++rid, method, params};
  const r = await fetch(url, {method: "POST", headers: {"content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18"}, body: JSON.stringify(raw || body)});
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  return {s: r.status, j};
}
const tool = async (url, name, args = {}) => { const r = await call(url, "tools/call", {name, arguments: args}); return r.j && r.j.result ? {text: r.j.result.content.map(c => c.text).join("\n"), isError: r.j.result.isError} : {text: JSON.stringify(r.j), isError: true}; };

const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {});
try {
  /* ---------- hrvatski ---------- */
  const ctx = await browser.newContext({viewport: {width: 390, height: 860}, locale: "hr-HR"});
  await ctx.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("pageerror: " + e.message));
  await pg.goto(U); await pg.waitForTimeout(800);
  await pg.fill("#welN", "Test"); await pg.click("[data-mode=new]"); await pg.waitForTimeout(250); await pg.fill("#wName", "Rex");
  for (let i = 0; i < 4; i++) { await pg.click("#wForm button[type=submit]"); await pg.waitForTimeout(200); }
  await pg.evaluate(d => { const C = window.CORE, dg = C.dog(); C.save({c: "vet", dog: dg.id, kind: "vaccine", title: "Bjesnoća", date: d, due: "2027-12-01"}); C.save({c: "weight", dog: dg.id, at: Date.now(), kg: 11.2}); }, day(-10));
  await pg.goto(U + "#vise"); await pg.waitForTimeout(300);
  ok(await pg.locator('a.tile[href="#mcp"]').count() === 1, "Više: pločica AI i MCP");
  await pg.goto(U + "#mcp"); await pg.waitForTimeout(400);
  await pg.click("#mcpOn"); await pg.waitForSelector("#mcpUrl", {timeout: 10000}).catch(() => {});
  const url = await pg.inputValue("#mcpUrl").catch(() => "");
  ok(/\/api\/mcp\/[A-Za-z0-9_-]{24}\.[A-Za-z0-9_-]{43}$/.test(url), "link napravljen: " + url.replace(/\.[^.]+$/, ".…"));

  /* šifrirano u bazi */
  const dump = sql("SELECT sid, kh, data FROM mcp");
  /* šifrat je base64, pa se slova „Rex” u njemu mogu pojaviti i slučajno; otvoreni tekst iza imena ima navodnik, zarez ili razmak */
  const leak = s => /Rex(?![A-Za-z0-9+/=_-])|Bjesno|11\.2/.test(s); ok(leak('{\\"name\\":\\"Rex\\"}') && !leak("aRexb+/="), "provjera razlikuje ime od slučajnih slova");
  ok(/"kh"/.test(dump) && !leak(dump), "baza: samo šifrirani podaci, bez imena psa");
  ok(!dump.includes(url.split(".").pop()), "baza: ključ se ne sprema");

  /* MCP protokol */
  const init = await call(url, "initialize", {protocolVersion: "2025-06-18", capabilities: {}, clientInfo: {name: "test", version: "1"}});
  ok(init.s === 200 && init.j.result.protocolVersion === "2025-06-18" && init.j.result.capabilities.tools && /humane|humanim/.test(init.j.result.instructions), "initialize: verzija, alati, upute");
  ok((await call(url, "notifications/initialized", {}, {notify: true})).s === 202, "obavijest: 202 bez tijela");
  const tl = await call(url, "tools/list", {});
  const names = (tl.j.result.tools || []).map(t => t.name).sort().join(",");
  ok(names === "get_dog_data,list_dogs,list_proposals,propose_actions", "tools/list: " + names);
  ok(tl.j.result.tools.every(t => t.inputSchema && t.inputSchema.type === "object" && t.description), "tools/list: sheme i opisi");
  const all = await tool(url, "get_dog_data");
  ok(/^# Rex/.test(all.text) && /## Zdravlje/.test(all.text) && /Bjesnoća/.test(all.text) && /11\.2 kg/.test(all.text) && /Oznake vještina[^\n]*sjedi/.test(all.text), "get_dog_data: profil, zdravlje, težina, vještine");
  const h = await tool(url, "get_dog_data", {sections: ["health"]});
  ok(/## Zdravlje/.test(h.text) && !/## Trening/.test(h.text), "get_dog_data: samo traženi odjeljak");
  ok(/Rex/.test((await tool(url, "list_dogs")).text), "list_dogs");
  ok((await tool(url, "get_dog_data", {dog: "Fifi"})).isError, "nepostojeći pas: greška alata");
  const prop = await tool(url, "propose_actions", {summary: "Antibiotik i kontrola", actions: [
    {type: "medication", title: "Amoksiklav", dose: "1 tableta", times: ["08:00", "20:00"], from: day(0), until: day(6)},
    {type: "reminder", title: "Kontrola kod veterinara", time: "09:00", date: day(7), kind: "vet"},
    {type: "health", kind: "flea", title: "Bravecto ampula", date: day(0), due: day(90)},
    {type: "rm -rf", x: 1}]});
  ok(!prop.isError && /Spremljeno 3 prijedloga za Rex \(1 nevaljanih/.test(prop.text), "propose_actions: " + prop.text.slice(0, 60));
  ok(/Antibiotik i kontrola/.test((await tool(url, "list_proposals")).text), "list_proposals");
  const pdump = sql("SELECT data FROM mcpprop");
  ok(!/Amoksiklav/.test(pdump), "baza: prijedlozi šifrirani");
  const batch = await call(url, null, null, {raw: [{jsonrpc: "2.0", id: 91, method: "ping"}, {jsonrpc: "2.0", id: 92, method: "nepostoji"}]});
  ok(Array.isArray(batch.j) && batch.j[0].id === 91 && batch.j[1].error.code === -32601, "skupni zahtjev i nepoznata metoda");
  const bigBatch = await call(url, null, null, {raw: Array.from({length: 21}, (_, i) => ({jsonrpc: "2.0", id: 200 + i, method: "ping"}))});
  ok(bigBatch.s === 400 && bigBatch.j && bigBatch.j.error, "skupni zahtjev s više od 20 poruka odbijen");
  const huge = await fetch(url, {method: "POST", headers: {"content-type": "application/json"}, body: "x".repeat(65000)});
  ok(huge.status === 413, "preveliko tijelo zahtjeva odbijeno (413)");
  ok((await fetch(url)).status === 405, "GET: 405 (bez SSE)");
  /* krivi ključ: mijenja se znak u sredini (zadnji znak base64 ključa nosi i bitove dopune, pa promjena tamo ponekad daje isti ključ) */
  const bad = await call(url.slice(0, -6) + (url.at(-6) === "A" ? "B" : "A") + url.slice(-5), "tools/list", {});
  ok(bad.s === 404 && bad.j.error.code === -32001, "krivi ključ: odbijeno");
  ok((await fetch(U + "api/mcp/" + url.split("/api/mcp/")[1].split(".")[0] + "/proposals", {headers: {authorization: "Bearer " + "x".repeat(43)}})).status === 401, "upravljanje bez ključa: 401");

  /* aplikacija: kartica na Danas → pregled → upis */
  await pg.goto(U + "#danas"); await pg.reload(); await pg.waitForTimeout(1500);
  ok(await pg.locator('a.card[href="#mcp"]').count() === 1, "Danas: kartica s prijedlozima");
  await pg.goto(U + "#mcp"); await pg.waitForSelector("[data-mcpprop]", {timeout: 8000}).catch(() => {});
  await pg.click("[data-mcpprop]"); await pg.waitForTimeout(400);
  ok(await pg.locator("#mcpRv [data-ai-act]").count() === 3, "pregled: 3 prijedloga");
  await pg.click("#mcpRv [data-ai-apply]"); await pg.waitForTimeout(1200);
  const rem = await pg.evaluate(() => window.CORE.list("rem"));
  ok(rem.filter(r => r.kind === "med" && r.until === day(6)).length === 2 && rem.some(r => r.title === "Kontrola kod veterinara"), "upisano: terapija i kontrola");
  ok(/Nema prijedloga/.test((await tool(url, "list_proposals")).text), "prijedlog uklonjen s poslužitelja");

  /* osvježavanje podataka */
  await pg.evaluate(() => window.CORE.save({c: "weight", dog: window.CORE.dog().id, at: Date.now() + 1000, kg: 13.7}));
  await pg.goto(U + "#mcp"); await pg.waitForTimeout(300); await pg.click("#mcpUp"); await pg.waitForTimeout(800);
  ok(/13\.7 kg/.test((await tool(url, "get_dog_data", {sections: ["food"]})).text), "osvježeni podaci vidljivi AI-u");

  /* novi link: stari prestaje raditi */
  pg.once("dialog", d => d.accept());
  await pg.click("#mcpRot"); await pg.waitForTimeout(300); await pg.click(".lightbox [data-ok]").catch(() => {}); await pg.waitForTimeout(1500);
  const url2 = await pg.inputValue("#mcpUrl").catch(() => "");
  ok(url2 && url2 !== url && (await call(url, "tools/list", {})).s === 404 && (await call(url2, "tools/list", {})).s === 200, "novi link: stari odbijen, novi radi");

  /* cron: podaci bez osvježavanja dulje od 120 dana se brišu */
  sql("UPDATE mcp SET upd = 0");
  await fetch(U + "__scheduled?cron=*/15+*+*+*+*"); await wait(800);
  ok((await call(url2, "tools/list", {})).s === 404, "cron: stari podaci obrisani");
  await pg.goto(U + "#mcp"); await pg.waitForTimeout(300); await pg.click("#mcpUp"); await pg.waitForTimeout(800);
  ok((await call(url2, "tools/list", {})).s === 200, "osvježavanje ponovno stvara zapis");

  /* isključi */
  await pg.click("#mcpOff"); await pg.waitForTimeout(300); await pg.click(".lightbox [data-ok]").catch(() => {}); await pg.waitForTimeout(1000);
  ok((await call(url2, "tools/list", {})).s === 404 && await pg.locator("#mcpOn").count() === 1, "isključeno: link ne radi, podaci obrisani");
  await ctx.close();

  /* ---------- engleski ---------- */
  const c2 = await browser.newContext({viewport: {width: 390, height: 860}, locale: "en-GB"});
  await c2.addInitScript(() => { try { localStorage.setItem("sapa.dog2d", "true"); } catch (e) {} });
  const p2 = await c2.newPage(); p2.on("pageerror", e => errs.push("[en] pageerror: " + e.message));
  await p2.goto(U + "?lang=en"); await p2.waitForTimeout(800);
  await p2.fill("#welN", "Test"); await p2.click("[data-mode=new]"); await p2.waitForTimeout(250); await p2.fill("#wName", "Max");
  for (let i = 0; i < 4; i++) { await p2.click("#wForm button[type=submit]"); await p2.waitForTimeout(200); }
  await p2.goto(U + "#mcp"); await p2.waitForSelector("#mcpOn", {timeout: 15000}); await p2.waitForTimeout(400);
  const t = await p2.locator("main").innerText();
  ok(/AI and MCP/.test(t) && /How to connect/.test(t) && !/Kako spojiti|Uključi MCP|Primjeri/.test(t), "EN: ekran na engleskom");
  const saved = p2.waitForResponse(r => /\/snapshot$/.test(r.url()) && r.ok(), {timeout: 10000}).catch(() => {}); // link vrijedi tek kad su podaci spremljeni
  await p2.click("#mcpOn"); await saved; await p2.waitForSelector("#mcpUrl", {timeout: 10000}).catch(() => {});
  const u3 = await p2.inputValue("#mcpUrl").catch(() => "");
  const tl3 = await call(u3, "tools/list", {});
  ok(/The dog’s data/.test(JSON.stringify(tl3.j)) && /^# Max/.test((await tool(u3, "get_dog_data")).text) && /## Health/.test((await tool(u3, "get_dog_data")).text), "EN: alati i podaci na engleskom");
  await c2.close();
} catch (e) { errs.push("iznimka: " + e.message); }
await browser.close(); wr.kill("SIGKILL"); wr.stdout.destroy(); wr.stderr.destroy();
fs.rmSync(DIR, {recursive: true, force: true});
if (errs.length) { console.error("\n" + errs.length + " grešaka\n" + errs.join("\n") + "\n--- wrangler ---\n" + log.slice(-3000)); process.exit(1); }
console.log("MCP: sve provjere prošle");
process.exit(0);
