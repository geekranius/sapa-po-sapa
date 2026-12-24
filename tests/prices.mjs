// Praćenje cijena: parseri (spremljene stranice u tests/fixtures/prices), pravila obavijesti, robots.txt,
// pa integracija: lokalni Worker (wrangler dev, D1) + lažna trgovina i lažni Web Push poslužitelj.
// Ne ovisi o stvarnim trgovinama.
import { readFileSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { gzipSync, deflateRawSync } from "node:zlib";
import { join } from "node:path";
import { parseProduct, shopifyJson, wooJson, wooProductId, robotsAllows, gtin, num, pricelistLink, detectPlatform, parsePricelist, pricelistFile, pricelistFiles, pricelistSubpage, decodeText, unpack, nameScore } from "../functions/api/price-parse.js";
import { priceReason, normRule, isSale, cleanUrl } from "../public/js/price-core.js";
import { safeUrl } from "../functions/api/prices.js";

const FB = n => readFileSync(new URL("./fixtures/prices/" + n, import.meta.url)), F = n => FB(n).toString("utf8");
let checks = 0; const errs = [], ok = (c, m) => { checks++; if (!c) errs.push(m); };

/* ---------- 1) parseri ---------- */
ok(num("1.299,00 €") === 1299 && num("1,299.00") === 1299 && num("29,95") === 29.95 && num("29.95") === 29.95 && num("abc") === null, "brojevi");
ok(gtin("3182550402170") === "3182550402170" && gtin("3182550402171") === null && gtin("abc") === null, "EAN-13 kontrolna znamenka");
let p = parseProduct(F("jsonld.html"), "https://zoo.test/rc");
ok(p.price === 44.99 && p.reg === 54.99 && p.cur === "EUR" && p.avail === true && p.src === "jsonld", "JSON-LD: cijena, precrtana, valuta " + JSON.stringify(p));
ok(p.name === "Royal Canin Mini Adult 8 kg" && p.gtin === "3182550402170" && p.sku === "RC-MA-8" && p.img === "https://zoo.test/img/rc.jpg" && p.site === "Zoo Test", "JSON-LD: naziv, barkod, slika, trgovina");
ok(p.anchor === 49.9 && isSale(p), "sidrena cijena iz teksta, akcija");
ok(pricelistLink(F("jsonld.html"), "https://zoo.test/rc") === "https://zoo.test/cjenik-proizvoda/", "poveznica na službeni cjenik");
p = parseProduct(F("microdata.html"), "https://x.test/j");
ok(p.price === 1299 && p.avail === false && p.src === "microdata" && p.anchor === 27.24, "microdata + „Cijena 02.05.2025.” " + JSON.stringify(p));
p = parseProduct(F("meta.html"), "https://x.test/h");
ok(p.price === 29.95 && p.avail === true && p.src === "meta" && p.name.startsWith("Hill's") && p.anchor === 27.24 && p.img === "https://cdn.example.hr/h.jpg", "meta oznake + MPC 2.5.2025. " + JSON.stringify(p));
ok(detectPlatform(F("shopify.html")) === "shopify" && detectPlatform(F("woo.html")) === "woocommerce", "platforma");
const sj = shopifyJson(JSON.parse(F("shopify.json")), "https://s.test/products/acana");
ok(sj.price === 26.9 && sj.reg === 29.9 && sj.avail === true && /2 kg/.test(sj.name), "Shopify JSON " + JSON.stringify(sj));
ok(shopifyJson(JSON.parse(F("shopify.json")), "https://s.test/products/acana?variant=12").avail === false, "Shopify: odabrana varijanta");
const wj = wooJson(JSON.parse(F("woo.json")));
ok(wj.price === 54.9 && wj.reg === 59.9 && wj.cur === "EUR" && wooProductId(F("woo.html")) === "4321", "WooCommerce Store API " + JSON.stringify(wj));
ok(parseProduct(F("noprice.html"), "https://x.test/").price === null, "stranica bez cijene");
const rb = F("robots.txt");
ok(robotsAllows(rb, "PawToPawPriceBot", "/hrana/rc") && !robotsAllows(rb, "PawToPawPriceBot", "/private/x") && robotsAllows(rb, "PawToPawPriceBot", "/private/ok") && !robotsAllows(rb, "BadBot/1.0", "/x") && robotsAllows("", "PawToPawPriceBot", "/"), "robots.txt");
ok(safeUrl("https://shop.hr/a?utm_source=x&id=2") === "https://shop.hr/a?id=2" && !safeUrl("http://shop.hr/") && !safeUrl("https://127.0.0.1/") && !safeUrl("https://localhost/") && !safeUrl("https://a:b@shop.hr/") && !safeUrl("https://shop.hr:8443/"), "sigurne adrese");
ok(cleanUrl("pethomeshop.hr") === "https://pethomeshop.hr/" && cleanUrl("ftp://x") === null, "upis adrese u aplikaciji");

/* službeni cjenik (NN 101/2026) */
const pl = parsePricelist(F("cjenik.csv")), rc = pl.find(r => r.code === "RCMA8"), bz = pl.find(r => r.code === "I795931"), hl = pl.find(r => r.code === "HPD605843");
ok(pl.length === 4 && rc.price === 41.9 && rc.sale && rc.anchor === 49.9 && rc.gtin === "3182550402170" && rc.saleName === "Snižena cijena", "CSV cjenik " + JSON.stringify(rc));
ok(bz && /; crne/.test(bz.name) && bz.avail === false && hl.gtin === "0052742042282" && hl.anchor === 27.24 && !hl.sale, "CSV: navodnici, dostupnost, UPC → EAN-13 " + JSON.stringify([bz, hl]));
const px = parsePricelist(F("cjenik.xml")), jo = px.find(r => r.code === "JOS-MD-45"), pa = px.find(r => r.code === "PL-AJ-5");
ok(px.length === 2 && jo.price === 27.99 && jo.reg === 31.99 && jo.sale && jo.anchor === 30.5 && jo.gtin === "4032254743514" && pa.price === 59.9 && !pa.sale && pa.avail === false, "XML cjenik " + JSON.stringify(px));
ok(pricelistFile(F("cjenici.html"), "https://t.hr/cjenik/") === "https://t.hr/upload/proizvodi-web-20261220T020733.csv", "najnovija datoteka cjenika");
ok(pricelistLink(F("sifra.html"), "https://t.hr/p") === "https://t.hr/cjenik-proizvoda/", "cjenik proizvoda, ne cjenik dostave");
ok(parseProduct(F("sifra.html"), "https://t.hr/p").sku === "HPD605843", "šifra s teksta stranice");
ok(nameScore("Royal Canin Mini Adult 8 kg", "ROYAL CANIN Mini Adult 8kg") === 1 && nameScore("Royal Canin Mini Adult 8 kg", "Josera Mini Deluxe 4,5 kg") < 0.6, "traženje po nazivu");

/* drugi načini objave: „Objava cjenika” u podnožju, popis u JSON-u stranice, jednostruki navodnici, Windows-1250, .zip/.gz */
ok(pricelistLink('<a href="/pages/objava-cjenika" class="x">Objava cjenika</a>', "https://t.hr/") === "https://t.hr/pages/objava-cjenika" && pricelistLink('<a href="/usluge">Cjenik usluga</a><a href="/p/procjenika">Procjenik</a>', "https://t.hr/") === null, "poveznica „Objava cjenika”");
const jf = pricelistFiles(F("cjenik-json.html").replace("BASE", "https:\\/\\/cdn.shopify.com"), "https://t.hr/pages/objava-cjenika");
ok(jf.length === 4, "sve datoteke iz JSON-a " + JSON.stringify(jf));
ok(pricelistFile(F("cjenik-json.html").replace("BASE\\/s\\/files\\/1\\/0001", "https:\\/\\/cdn.shopify.com\\/s\\/files\\/1\\/0001\\/0002\\/0003"), "https://t.hr/pages/objava-cjenika") === "https://t.hr/cdn/shop/files/PRODAVAONICA_GRAD_ULICA_6_PJ6_WEB_0080_20261223_230013.csv", "JSON u stranici: najnoviji cjenik web trgovine, na domeni trgovine");
ok(pricelistFile('<a href="/f/web_20261101_0800.csv">w</a><a href="/f/Ilica_1_20261224_0800.csv">p</a>', "https://t.hr/") === "https://t.hr/f/Ilica_1_20261224_0800.csv", "zastarjeli web cjenik ne pobjeđuje današnji");
ok(pricelistFile('<button data-url="/f/12345678901_ZA_SVA_PRODAJNA_MJESTA_PROIZVODI_1_20261224_0800.zip">Preuzmi</button><a href="/f/12345678901_ZA_SVA_PRODAJNA_MJESTA_USLUGE_1_20261224_0900.csv">u</a><a href="/sitemap.xml">x</a>', "https://t.hr/") === "https://t.hr/f/12345678901_ZA_SVA_PRODAJNA_MJESTA_PROIZVODI_1_20261224_0800.zip", "gumb s data-url, bez cjenika usluga i sitemapa");
ok(pricelistFile('<select><option value="/f/a_20261223.xml">1</option><option value="/f/a_20261224.xml">2</option></select>', "https://t.hr/") === "https://t.hr/f/a_20261224.xml" && pricelistFile('<script>var u = "https:\\/\\/t.hr\\/f\\/b.csv"; load(u)</script>', "https://t.hr/") === "https://t.hr/f/b.csv" && pricelistFile('<a href="/apps/cjenik/preuzmi?id=7">Preuzmi CSV</a>', "https://t.hr/") === "https://t.hr/apps/cjenik/preuzmi?id=7", "izbornik, adresa u skripti, gumb „Preuzmi CSV”");
ok(pricelistSubpage('<a href="/cjenik">Cjenik</a><a href="/cjenik-dostave">Cjenik dostave</a><a href="https://drugi.hr/cjenik">Cjenik</a><a href="/cjenik/arhiva">Arhiva cjenika</a>', "https://t.hr/cjenik") === "https://t.hr/cjenik/arhiva", "podstranica s popisom cjenika");
const w5 = decodeText(FB("cjenik-1250.csv"), "text/csv"), p5 = parsePricelist(w5), r5 = c => p5.find(r => r.code === c);
ok(p5.length === 3 && r5("RCMA8").name === "Mini Adult 8kg" && r5("RCMA8").gtin === "3182550402170" && r5("RCMA8").price === 60.99 && r5("RCMA8").anchor === 58.99 && !r5("RCMA8").sale, "kratki_naziv, pom_sifra i barkod u stupcu sifra " + JSON.stringify(p5[0]));
ok(r5("AC-2").name === "Hill's šnicla žuta 2kg" && r5("AC-2").sale && r5("AC-2").reg === null && isSale(r5("AC-2")) && r5("RCMA8A").gtin === null, "Windows-1250, apostrof, akcija bez redovne cijene, interni barkod " + JSON.stringify(p5.slice(1)));
ok(decodeText(Buffer.from("naziv;š"), "text/csv") === "naziv;š", "UTF-8 ostaje UTF-8");
ok(parsePricelist('"Trgovina d.o.o.";;\n"Naziv";"Šifra";"Maloprodajna cijena"\n"Cijev 5"" crna";"A1";"3,50"\n')[0].name === 'Cijev 5" crna', "naslov iznad zaglavlja, udvojeni navodnici");
const zip = (name, data, m) => { const n = Buffer.from(name), d = m ? deflateRawSync(data) : data, l = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22);
  l.writeUInt32LE(0x04034b50); l.writeUInt16LE(m, 8); l.writeUInt32LE(d.length, 18); l.writeUInt32LE(data.length, 22); l.writeUInt16LE(n.length, 26);
  c.writeUInt32LE(0x02014b50); c.writeUInt16LE(m, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28);
  e.writeUInt32LE(0x06054b50); e.writeUInt16LE(1, 10); e.writeUInt32LE(46 + n.length, 12); e.writeUInt32LE(30 + n.length + d.length, 16); return new Uint8Array(Buffer.concat([l, n, d, c, n, e])); };
const raw = FB("cjenik.csv"), same = async b => Buffer.from(await unpack(b)).equals(raw);
ok(await same(zip("cjenik.csv", raw, 8)) && await same(zip("cjenik.csv", raw, 0)) && await same(new Uint8Array(gzipSync(raw))) && await same(new Uint8Array(raw)), "cjenik u .zip i .gz");
ok(shopifyJson(JSON.parse(F("shopify.json")), "https://s.test/products/acana", JSON.parse(F("shopify.json")).variants[1].sku).avail === false, "Shopify: ostaje varijanta koju pratimo");

/* ---------- 2) pravila obavijesti ---------- */
const R = normRule({});
ok(priceReason({old: 50, price: 47, avail: true, wasAvail: true}, R) === "drop", "pad 6 % ≥ 5 %");
ok(priceReason({old: 50, price: 49, avail: true, wasAvail: true}, R) === null, "pad 2 % premalen");
ok(priceReason({old: 50, price: 45, avail: true, wasAvail: true, sale: true, wasSale: false}, R) === "sale", "nova akcija");
ok(priceReason({old: 50, price: 50, avail: true, wasAvail: false}, R) === "back", "ponovno dostupno");
ok(priceReason({old: 50, price: 40, avail: false, wasAvail: true}, R) === null, "nedostupno: bez obavijesti");
ok(priceReason({old: 50, price: 48, avail: true, wasAvail: true, anchor: 49}, Object.assign({}, R, {drop: null})) === "anchor", "ispod sidrene cijene");
ok(priceReason({old: 50, price: 39, avail: true, wasAvail: true}, normRule({below: 40, drop: null, sale: false})) === "below", "ispod zadane cijene");
ok(priceReason({old: 38, price: 37, avail: true, wasAvail: true}, normRule({below: 40, drop: null})) === null, "već je bila ispod praga");
ok(priceReason({old: 50, price: 60, avail: true, wasAvail: true}, R) === null, "rast cijene");
ok(priceReason({old: 50, price: 49, avail: true, wasAvail: true, cheapest: true}, R) === "cheapest" && priceReason({old: 50, price: 49, avail: true, wasAvail: true, cheapest: true}, normRule({cheapest: false})) === null, "najjeftinije među trgovinama");

/* ---------- 3) integracija ---------- */
if (!process.argv.includes("--unit")) {
  const PORT = 8793, SHOP = 8792, B = `http://localhost:${PORT}/api/prices`, S = `http://localhost:${SHOP}`;
  const shop = {price: "44.99", reg: "54.99", stock: "InStock", hits: [], sigs: []}, pushes = [];
  const page = () => F("jsonld.html").replace('"price":"44.99"', `"price":"${shop.price}"`).replace('"price":"54.99"', `"price":"${shop.reg}"`).replace("InStock", shop.stock);
  createServer((q, s) => {
    shop.hits.push(q.url); if (q.headers.signature) shop.sigs.push({ua: q.headers["user-agent"], agent: q.headers["signature-agent"], input: q.headers["signature-input"]});
    if (q.url === "/robots.txt") { s.writeHead(200, {"content-type": "text/plain"}); return s.end(F("robots.txt")); }
    if (q.url.startsWith("/push/")) { pushes.push(q.url); s.writeHead(201); return s.end(); }
    if (q.url === "/") { s.writeHead(200, {"content-type": "text/html"}); return s.end(`<html><head><meta property="og:site_name" content="Zoo Test"></head><body><a href="/cjenici/">Cjenici</a></body></html>`); }
    if (q.url === "/old") { s.writeHead(301, {location: "/hrana/rc"}); return s.end(); }
    if (q.url === "/hrana/rc") { s.writeHead(200, {"content-type": "text/html"}); return s.end(page()); }
    if (q.url === "/products/acana") { s.writeHead(200, {"content-type": "text/html"}); return s.end(F("shopify.html")); }
    if (q.url === "/products/acana.js") { s.writeHead(200, {"content-type": "application/json"}); return s.end(F("shopify.json")); }
    if (q.url === "/busy") { s.writeHead(429, {"retry-after": "7200"}); return s.end(); }
    s.writeHead(404); s.end();
  }).listen(SHOP);
  const S2P = 8794, S2 = `http://localhost:${S2P}`, shop2 = {rc: "41.90"};
  createServer((q, s) => {
    const html = b => { s.writeHead(200, {"content-type": "text/html"}); s.end(b); };
    if (q.url === "/robots.txt") { s.writeHead(200); return s.end("User-agent: *\nAllow: /"); }
    if (q.url === "/") return html(`<html><head><meta property="og:site_name" content="Pet Test"></head><body><a href="/cjenik-proizvoda/">Digitalni cjenik proizvoda</a></body></html>`);
    if (q.url === "/cjenik-proizvoda/") return html(F("cjenici.html"));
    if (q.url === "/upload/proizvodi-web-20261220T020733.csv") { s.writeHead(200, {"content-type": "text/csv"}); return s.end(F("cjenik.csv").replace("41.90;da", shop2.rc + ";da")); }
    if (q.url === "/hill") return html(F("sifra.html"));
    s.writeHead(404); s.end();
  }).listen(S2P);
  /* Shopify trgovina: „Objava cjenika” u podnožju, popis datoteka u JSON-u stranice, cjenik bez dostupnosti */
  const S3P = 8795, S3 = `http://localhost:${S3P}`, shop3 = {avail: true, hits: []};
  createServer((q, s) => {
    const send = (t, b) => { s.writeHead(200, {"content-type": t}); s.end(b); }; shop3.hits.push(q.url);
    if (q.url === "/robots.txt") return send("text/plain", "User-agent: *\nAllow: /");
    if (q.url === "/") return send("text/html", `<html><head><title>Pet Tri</title></head><body>${"<!-- cdn.shopify.com -->".repeat(100000)}<a href="/pages/objava-cjenika">Objava cjenika</a></body></html>`);
    if (q.url === "/pages/objava-cjenika") return send("text/html; charset=utf-8", F("cjenik-json.html").replace("BASE", S3));
    if (q.url.endsWith("PJ6_WEB_0080_20261223_230013.csv")) return send("text/csv", FB("cjenik-1250.csv"));
    if (q.url === "/products/mini") return send("text/html", F("shopify.html"));
    if (q.url === "/products/mini.js") return send("application/json", JSON.stringify({title: "Royal Canin Mini Adult 8 kg", variants: [{id: 1, title: "Default Title", sku: "RCMA8", barcode: "3182550402170", price: 6099, compare_at_price: null, available: shop3.avail}]}));
    s.writeHead(404); s.end();
  }).listen(S3P);
  const wr = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["wrangler", "dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--test-scheduled", "--persist-to", mkdtempSync(join(tmpdir(), "d1-"))], {stdio: ["ignore", "pipe", "pipe"]});
  let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const api = async (path, opt = {}) => { const r = await fetch(B + path, Object.assign({headers: {"content-type": "application/json"}}, opt, opt.body ? {body: JSON.stringify(opt.body)} : {})); let j = null; try { j = await r.json(); } catch (e) {} return {s: r.status, j}; };
  const cron = async () => { await fetch(`http://localhost:${PORT}/__scheduled?cron=*/15+*+*+*+*`); await wait(1500); };
  try {
    for (let i = 0; i < 90; i++) { try { if ((await fetch(`http://localhost:${PORT}/api/config`)).ok) break; } catch (e) {} await wait(1000); }
    let r = await api("/shop", {method: "POST", body: {url: S + "/hrana/rc"}});
    ok(r.j && r.j.ok && r.j.name === "Zoo Test" && r.j.pricelist === S + "/cjenici/", "provjera trgovine " + JSON.stringify(r.j));
    r = await api("/probe", {method: "POST", body: {url: S + "/old"}});
    ok(r.j && r.j.price === 44.99 && r.j.reg === 54.99 && r.j.anchor === 49.9, "probe (uz preusmjeravanje) " + JSON.stringify(r.j));
    r = await api("/probe", {method: "POST", body: {url: S + "/products/acana"}});
    ok(r.j && r.j.price === 26.9 && r.j.src === "shopify", "probe Shopify " + JSON.stringify(r.j));
    r = await api("/probe", {method: "POST", body: {url: S + "/private/x"}});
    ok(r.j && r.j.err === "robots", "robots.txt zabranjuje " + JSON.stringify(r.j));
    ok(!shop.hits.includes("/private/x"), "zabranjena stranica nije dohvaćena");
    ok(shop.sigs.length && shop.sigs.every(x => /PawToPawPriceBot/.test(x.ua) && /^"https:\/\//.test(x.agent) && /tag="web-bot-auth"/.test(x.input)), "potpis bota (Web Bot Auth) " + JSON.stringify(shop.sigs[0]));
    const dir = await fetch(`http://localhost:${PORT}/.well-known/http-message-signatures-directory`);
    const dj = await dir.json().catch(() => null);
    ok(dir.headers.get("content-type").startsWith("application/http-message-signatures-directory+json") && dj && dj.keys[0].crv === "Ed25519" && !dj.keys[0].d && /http-message-signatures-directory/.test(dir.headers.get("signature-input") || ""), "imenik ključeva bota");
    r = await api("/probe", {method: "POST", body: {url: "https://127.0.0.1/x"}});
    ok(r.s === 400, "IP adresa odbijena");

    // praćenje: pretplata s push adresom, pravilo: pad ≥ 5 %
    r = await api("/watch", {method: "PUT", body: {endpoint: S + "/push/a", items: [{url: S + "/hrana/rc", rule: {drop: 5}}, {url: "nije adresa"}]}});
    ok(r.j && r.j.sid && r.j.secret && r.j.items.length === 1, "praćenje spremljeno " + JSON.stringify(r.j));
    const {sid, secret} = r.j, id = r.j.items[0].id;
    await wait(1500);
    let t = await api("/t?ids=" + id);
    ok(t.j && t.j.items[0] && t.j.items[0].price === 44.99 && t.j.items[0].hist.length === 1, "prva cijena odmah " + JSON.stringify(t.j));
    // cijena pada: cron još ne dohvaća (sljedeći dohvat je za 8 h), pa ga pomaknemo kroz drugi uređaj koji ne smije vidjeti tuđe obavijesti
    shop.price = "39.99";
    const other = await api("/watch", {method: "PUT", body: {items: [{url: S + "/hrana/rc", rule: {drop: 50}}]}});
    ok(other.j && other.j.sid !== sid, "druga pretplata");
    const due = await api("/watch", {method: "PUT", body: {sid, secret, items: [{url: S + "/hrana/rc", rule: {drop: 5}}]}});
    ok(due.j && due.j.sid === sid && !due.j.secret, "postojeća pretplata, tajna se ne vraća ponovno");
    // izravno: test okruženje dopušta odmah dohvatiti (PRICE_TEST) preko /api/prices/run
    await fetch(B + "/run", {method: "POST"}); await wait(1500);
    t = await api("/t?ids=" + id);
    ok(t.j.items[0].price === 39.99 && t.j.items[0].hist.length === 2, "nova cijena " + JSON.stringify(t.j.items[0]));
    ok(pushes.includes("/push/a"), "push poslan " + JSON.stringify(pushes));
    const ib = await api(`/inbox?sid=${sid}&k=${secret}&since=0`);
    ok(ib.j && ib.j.notes.length === 1 && ib.j.notes[0].reason === "drop" && ib.j.notes[0].old === 44.99 && ib.j.notes[0].price === 39.99 && ib.j.notes[0].name, "obavijest: pad cijene " + JSON.stringify(ib.j));
    const ib2 = await api(`/inbox?sid=${other.j.sid}&k=${other.j.secret}&since=0`);
    ok(ib2.j && ib2.j.notes.length === 0, "drugi uređaj (prag 50 %) bez obavijesti");
    ok((await api(`/inbox?sid=${sid}&k=kriva&since=0`)).s === 401, "kriva tajna");
    // akcija nestaje i vraća se isti dan: najviše jedna obavijest dnevno
    shop.price = "30.00"; await fetch(B + "/run", {method: "POST"}); await wait(1500);
    ok((await api(`/inbox?sid=${sid}&k=${secret}&since=0`)).j.notes.length === 1, "najviše jedna obavijest dnevno");
    // nema na zalihi → ponovno dostupno
    shop.stock = "OutOfStock"; await fetch(B + "/run", {method: "POST"}); await wait(1200);
    shop.stock = "InStock"; await fetch(B + "/run", {method: "POST"}); await wait(1200);
    ok((await api(`/inbox?sid=${sid}&k=${secret}&since=0`)).j.notes.some(n => n.reason === "back"), "ponovno dostupno");
    // službeni cjenik: trgovina, proizvod po šifri, traženje po barkodu, proizvod samo iz cjenika
    r = await api("/shop", {method: "POST", body: {url: S2}});
    ok(r.j && r.j.pricelist === S2 + "/cjenik-proizvoda/" && r.j.list && r.j.list.rows === 4 && r.j.list.barcodes === 2 && r.j.list.sales === 2, "trgovina sa službenim cjenikom " + JSON.stringify(r.j));
    r = await api("/probe", {method: "POST", body: {url: S2 + "/hill"}});
    ok(r.j && r.j.price === 29.95 && r.j.anchor === 27.24 && r.j.src === "cjenik" && r.j.sku === "HPD605843", "cijena iz cjenika po šifri sa stranice " + JSON.stringify(r.j));
    r = await api("/find", {method: "POST", body: {barcode: "3182550402170", name: "Royal Canin Mini Adult 8 kg", shops: [{url: S}, {url: S2}]}});
    const h2 = r.j && r.j.shops.find(x => x.host === "localhost:" + S2P);
    ok(h2 && h2.hits.length === 1 && h2.hits[0].match === "barcode" && h2.hits[0].price === 41.9 && /#pl=RCMA8$/.test(h2.hits[0].url), "traženje po barkodu u cjeniku " + JSON.stringify(r.j));
    r = await api("/find", {method: "POST", body: {name: "Hills Gastrointestinal Biome 1,5 kg", shops: [{url: S2}]}});
    ok(r.j && r.j.shops[0].hits.some(x => x.match === "name" && /HPD605843/.test(x.url)), "traženje po nazivu u cjeniku " + JSON.stringify(r.j));
    // najjeftinije: isti proizvod u dvije trgovine (skupina = barkod)
    shop.price = "45.00"; shop.stock = "InStock";
    const w3 = await api("/watch", {method: "PUT", body: {endpoint: S + "/push/c", items: [{url: S + "/hrana/rc", g: "3182550402170", rule: {drop: null, sale: false, anchor: false, back: false, cheapest: true}}, {url: h2.hits[0].url, g: "3182550402170", rule: {drop: null, sale: false, anchor: false, back: false}}]}});
    ok(w3.j && w3.j.items.length === 2, "praćenje dviju trgovina");
    await fetch(B + "/run", {method: "POST"}); await wait(1500);
    t = await api("/t?ids=" + w3.j.items.map(i => i.id).join(","));
    ok(t.j.items.some(i => i.price === 41.9 && i.src !== "x"), "proizvod samo iz cjenika ima cijenu " + JSON.stringify(t.j.items.map(i => [i.url, i.price, i.err])));
    shop.price = "40.00"; await fetch(B + "/run", {method: "POST"}); await wait(1500);
    const ib3 = await api(`/inbox?sid=${w3.j.sid}&k=${w3.j.secret}&since=0`);
    ok(ib3.j && ib3.j.notes.some(n => n.reason === "cheapest" && n.price === 40), "obavijest: najjeftinije među trgovinama " + JSON.stringify(ib3.j));
    // cjenik iz JSON-a stranice (npr. Shopify tema)
    r = await api("/shop", {method: "POST", body: {url: S3}});
    ok(r.j && r.j.pricelist === S3 + "/pages/objava-cjenika" && r.j.list && r.j.list.rows === 3 && r.j.list.barcodes === 2 && r.j.list.sales === 1 && !r.j.list.err, "trgovina s cjenikom u JSON-u stranice " + JSON.stringify(r.j));
    r = await api("/find", {method: "POST", body: {name: "Acana šnicla žuta 2 kg", shops: [{url: S3}]}});
    ok(r.j && r.j.shops[0].hits.some(x => x.sku === "AC-2" && x.sale && /šnicla žuta/.test(x.name)), "traženje u Windows-1250 cjeniku " + JSON.stringify(r.j));
    const w4 = await api("/watch", {method: "PUT", body: {items: [{url: S3 + "/products/mini"}]}}); await wait(1500);
    const t4 = async () => (await api("/t?ids=" + w4.j.items[0].id)).j.items[0];
    let i4 = await t4();
    ok(i4.price === 60.99 && i4.anchor === 58.99 && i4.avail === true && !i4.sale, "Shopify proizvod: cijena i sidrena iz cjenika, dostupnost sa stranice " + JSON.stringify(i4));
    shop3.avail = false; await fetch(B + "/run", {method: "POST"}); await wait(1200); i4 = await t4();
    ok(i4.avail === false, "cjenik bez dostupnosti: nestanak sa zalihe se i dalje vidi " + JSON.stringify(i4));
    ok(shop3.hits.filter(x => /\.csv$/.test(x)).length <= 2, "cjenik se ne preuzima za svaki proizvod " + JSON.stringify(shop3.hits));
    // brisanje
    ok((await api("/watch", {method: "DELETE", body: {sid, secret}})).j.ok, "brisanje pretplate");
    ok((await api(`/inbox?sid=${sid}&k=${secret}&since=0`)).s === 401, "pretplata obrisana");
    await cron();
    ok(!/Uncaught|TypeError|ReferenceError/.test(log), "bez grešaka u Workeru\n" + log.slice(-2000));
  } catch (e) { errs.push("iznimka: " + e.stack + "\n" + log.slice(-3000)); }
  wr.kill(); setTimeout(() => process.exit(errs.length ? 1 : 0), 300);
}
if (errs.length) { console.error("PRAĆENJE CIJENA: " + errs.length + " grešaka\n- " + errs.join("\n- ")); if (process.argv.includes("--unit")) process.exit(1); }
process.on("exit", c => { if (!c) console.log(`praćenje cijena: u redu (${checks} provjera)`); });
