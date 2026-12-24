// Čitanje cijene sa stranice proizvoda (bez vanjskih biblioteka, radi i u Workeru i u Nodeu za testove).
// Redoslijed: schema.org JSON-LD → microdata → meta oznake (OpenGraph / product:*). Shopify i WooCommerce
// imaju i svoj JSON (shopifyJson, wooJson) koji Worker dohvati kad prepozna platformu.
// Sidrena cijena (HR, cijena na dan 2. 5. 2025.) čita se iz teksta stranice kad je trgovina navodi.

/* "1.299,00 €", "1,299.00", "29.95", "29,95" → broj */
export function num(v) {
  if (typeof v === "number") return isFinite(v) && v >= 0 ? v : null;
  let s = String(v ?? "").replace(/[^\d.,-]/g, "");
  if (!s || !/\d/.test(s)) return null;
  const c = s.lastIndexOf(","), d = s.lastIndexOf(".");
  if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (c > -1) s = /,\d{3}$/.test(s) && s.indexOf(",") === c && s.length > 4 && !/^0,/.test(s) ? s.replace(",", "") : s.replace(/\./g, "").replace(",", ".");
  else if (d > -1 && (s.match(/\./g) || []).length > 1) s = s.replace(/\.(?=.*\.)/g, "");
  const n = parseFloat(s);
  return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
const decode = s => String(s ?? "").replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp|euro);/gi, (m, e) => {
  const k = e.toLowerCase(); if (k === "amp") return "&"; if (k === "lt") return "<"; if (k === "gt") return ">"; if (k === "quot") return '"'; if (k === "apos") return "'"; if (k === "nbsp") return " "; if (k === "euro") return "€";
  const n = k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return isFinite(n) ? String.fromCodePoint(n) : m; });
const clean = (s, max = 200) => decode(String(s ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim().slice(0, max);
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")); return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : null; };
const availOf = v => { if (v == null || v === "") return null; const s = String(v).toLowerCase(); if (/outofstock|soldout|discontinued|out of stock|nema na zalihi|nedostupno/.test(s)) return false; if (/instock|onlineonly|limitedavailability|preorder|backorder|in stock|dostupno|na zalihi|true/.test(s)) return true; if (s === "false") return false; return null; };
const cur = v => { const s = String(v ?? "").trim().toUpperCase(); return /^[A-Z]{3}$/.test(s) ? s : s === "€" ? "EUR" : null; };

/* GTIN: samo znamenke, ispravna kontrolna znamenka; UPC-A (12) i GTIN-14 s vodećom nulom svode se na EAN-13 */
export function gtin(v) {
  let s = String(v ?? "").replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(s.length)) return null;
  if (s.length === 12) s = "0" + s;
  if (s.length === 14 && s[0] === "0") s = s.slice(1);
  const d = s.split("").map(Number), chk = d.pop();
  const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === chk ? s : null;
}

function* walk(o, depth = 0) {
  if (!o || typeof o !== "object" || depth > 8) return;
  if (Array.isArray(o)) { for (const x of o) yield* walk(x, depth + 1); return; }
  yield o;
  for (const k of ["@graph", "mainEntity", "itemListElement", "item", "hasVariant"]) if (o[k]) yield* walk(o[k], depth + 1);
}
const isType = (o, t) => [].concat(o["@type"] || []).some(x => String(x).toLowerCase().replace(/^.*[/#]/, "") === t);
function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let txt = m[1].trim().replace(/^<!--|-->$/g, "").replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, "");
    let j = null; try { j = JSON.parse(txt); } catch (e) { try { j = JSON.parse(txt.replace(/[\u0000-\u001f]+/g, " ")); } catch (e2) {} }
    if (j) for (const o of walk(j)) if (isType(o, "product") || isType(o, "productgroup")) out.push(o);
  }
  return out;
}
function fromOffer(o, res) {
  const offers = [].concat(o.offers || []).flatMap(x => isType(x, "aggregateoffer") && x.offers ? [].concat(x.offers) : [x]);
  for (const of of offers) {
    if (!of || typeof of !== "object") continue;
    let price = num(of.price ?? of.lowPrice), reg = null, currency = cur(of.priceCurrency);
    for (const ps of [].concat(of.priceSpecification || [])) {
      if (!ps || typeof ps !== "object") continue;
      const p = num(ps.price), type = String(ps.priceType || "").toLowerCase();
      if (/strikethrough|listprice|msrp|srp/.test(type)) { if (p != null) reg = p; }
      else if (price == null && p != null) price = p;
      if (!currency) currency = cur(ps.priceCurrency);
    }
    if (price == null) continue;
    res.price = price; res.cur = currency || res.cur; res.avail = availOf(of.availability) ?? res.avail;
    if (reg != null && reg > price) res.reg = reg;
    if (!res.gtin) res.gtin = gtin(of.gtin13 || of.gtin || of.gtin12 || of.gtin8 || of.gtin14);
    if (!res.sku && of.sku) res.sku = clean(of.sku, 60);
    return true;
  }
  return false;
}
function microdata(html, res) {
  const tagFor = prop => { const m = html.match(new RegExp(`<[^>]+itemprop\\s*=\\s*["']?${prop}["']?[^>]*>`, "i")); return m ? m[0] : null; };
  const t = tagFor("price"); if (!t) return false;
  let p = num(attr(t, "content"));
  if (p == null) { const i = html.indexOf(t), inner = html.slice(i + t.length, i + t.length + 200).split("<")[0]; p = num(inner); }
  if (p == null) return false;
  res.price = p; const c = tagFor("priceCurrency"); if (c) res.cur = cur(attr(c, "content")) || res.cur;
  const a = tagFor("availability"); if (a) res.avail = availOf(attr(a, "href") || attr(a, "content")) ?? res.avail;
  if (!res.gtin) { const g = tagFor("gtin13") || tagFor("gtin"); if (g) res.gtin = gtin(attr(g, "content")); }
  return true;
}
function metas(html) {
  const m = {};
  for (const t of html.matchAll(/<meta\b[^>]*>/gi)) { const k = (attr(t[0], "property") || attr(t[0], "name") || attr(t[0], "itemprop") || "").toLowerCase(); const v = attr(t[0], "content"); if (k && v != null && !(k in m)) m[k] = v; }
  return m;
}
/* sidrena cijena: „Sidrena cijena: 27,24 €”, „Cijena 02.05.2025.: 27,24 €”, „MPC 2.5.2025. 27,24 €” */
export function anchorPrice(html) {
  const text = clean(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " "), 400000);
  const re = [/sidrena\s+cijena[^0-9€]{0,40}(\d{1,5}(?:[.,]\d{3})*[.,]\d{2})/i,
    /(?:cijena|mpc)[^0-9]{0,15}(?:na\s+dan\s+)?0?2\s*\.\s*0?5\s*\.\s*2025\.?[^0-9€]{0,20}(\d{1,5}(?:[.,]\d{3})*[.,]\d{2})/i];
  for (const r of re) { const m = text.match(r); if (m) { const n = num(m[1]); if (n) return n; } }
  return null;
}
export function detectPlatform(html) {
  if (/cdn\.shopify\.com|Shopify\.shop\s*=|shopify-section/i.test(html)) return "shopify";
  if (/woocommerce|wp-content\/plugins\/woocommerce|wc-block/i.test(html)) return "woocommerce";
  if (/prestashop/i.test(html)) return "prestashop";
  if (/Magento_|mage\/cookies|\/static\/version\d+\/frontend\//i.test(html)) return "magento";
  return null;
}
/* poveznica „Cjenik / Cjenici / Digitalni cjenik” (službeni cjenik, NN 101/2026) */
export function pricelistLink(html, base) {
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    if (!/cjeni|price/i.test(m[0])) continue;
    const txt = clean(m[2], 120);
    if (/dostav|isporuk|uslug|shipping|delivery|servis/i.test(txt + " " + m[1])) continue;   /* cjenik dostave ili usluga nije cjenik proizvoda */
    if (/(?<!\p{L})cjeni(k|ka|ke|ku|ci|cima)(?!\p{L})|price\s*list/iu.test(txt) || /[\/_-](cjeni[kc]|price-?list)/i.test(m[1])) { try { const u = new URL(decode(m[1]), base); if (/^https?:$/.test(u.protocol)) return u.toString(); } catch (e) {} }
  }
  return null;
}
export function wooProductId(html) {
  const m = html.match(/\bpostid-(\d+)\b/) || html.match(/data-product_id\s*=\s*["']?(\d+)/) || html.match(/name\s*=\s*["']add-to-cart["'][^>]*value\s*=\s*["'](\d+)/i);
  return m ? m[1] : null;
}

/* glavno: HTML stranice proizvoda → {name, price, cur, reg, anchor, avail, gtin, sku, img, src, platform} */
export function parseProduct(html, url) {
  html = String(html || "");
  const res = {name: null, price: null, cur: null, reg: null, anchor: null, avail: null, gtin: null, sku: null, img: null, src: null, platform: detectPlatform(html)};
  for (const p of jsonLd(html)) {
    if (!res.name && p.name) res.name = clean(p.name);
    if (!res.gtin) res.gtin = gtin(p.gtin13 || p.gtin || p.gtin12 || p.gtin8 || p.gtin14);
    if (!res.sku && p.sku) res.sku = clean(p.sku, 60);
    if (!res.img && p.image) { const i = [].concat(p.image)[0]; res.img = typeof i === "string" ? i : i && i.url || null; }
    if (res.price == null && fromOffer(p, res)) res.src = "jsonld";
  }
  if (res.price == null && microdata(html, res)) res.src = "microdata";
  const m = metas(html);
  if (res.price == null) {
    const p = num(m["product:sale_price:amount"] || m["product:price:amount"] || m["og:price:amount"]);
    if (p != null) { res.price = p; res.cur = cur(m["product:price:currency"] || m["og:price:currency"]) || res.cur; res.src = "meta";
      const r = num(m["product:original_price:amount"] || (m["product:sale_price:amount"] ? m["product:price:amount"] : null)); if (r != null && r > p) res.reg = r; }
  }
  if (res.avail == null) res.avail = availOf(m["product:availability"] || m["og:availability"]);
  if (!res.name) res.name = clean(m["og:title"] || (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  if (!res.img) res.img = m["og:image"] || null;
  res.site = m["og:site_name"] ? clean(m["og:site_name"], 80) : null;
  if (!res.cur && res.price != null) res.cur = /€|EUR/.test(html.slice(0, 400000)) ? "EUR" : null;
  res.anchor = anchorPrice(html);
  if (!res.sku) res.sku = skuFromText(html);
  res.pricelist = pricelistLink(html, url);
  if (res.img) { try { const u = new URL(res.img, url); res.img = u.protocol === "https:" ? u.toString() : null; } catch (e) { res.img = null; } }
  return res;
}

/* Shopify: /products/<handle>.js → cijene su u centima; compare_at_price = redovna (precrtana) cijena */
export function shopifyJson(j, url, sku) {   /* sku: varijanta koju već pratimo, da se ne promijeni kad je nema na zalihi */
  if (!j || !Array.isArray(j.variants) || !j.variants.length) return null;
  let vid = null; try { vid = new URL(url).searchParams.get("variant"); } catch (e) {}
  const v = j.variants.find(x => String(x.id) === vid) || (sku && j.variants.find(x => x.sku === sku)) || j.variants.find(x => x.available) || j.variants[0];
  const c = x => x == null ? null : typeof x === "number" ? Math.round(x) / 100 : num(x);
  const price = c(v.price), reg = c(v.compare_at_price);
  return {name: clean(j.title + (j.variants.length > 1 && v.title && v.title !== "Default Title" ? " · " + v.title : "")), price, reg: reg && reg > price ? reg : null, avail: v.available !== false,
    gtin: gtin(v.barcode), sku: v.sku ? clean(v.sku, 60) : null, img: j.featured_image ? (String(j.featured_image).startsWith("//") ? "https:" + j.featured_image : j.featured_image) : null, src: "shopify", platform: "shopify"};
}
/* WooCommerce Store API: /wp-json/wc/store/v1/products/<id> */
export function wooJson(j) {
  if (!j || !j.prices) return null;
  const minor = Number(j.prices.currency_minor_unit ?? 2), d = x => x == null || x === "" ? null : Math.round(Number(x)) / 10 ** minor;
  const price = d(j.prices.price), reg = d(j.prices.regular_price);
  return {name: clean(j.name), price, cur: cur(j.prices.currency_code), reg: reg && reg > price ? reg : null, avail: j.is_in_stock !== false, sku: j.sku ? clean(j.sku, 60) : null,
    img: j.images && j.images[0] && j.images[0].src || null, src: "woocommerce", platform: "woocommerce"};
}

/* robots.txt: grupa za naš bot ili „*”, najduže pravilo pobjeđuje (Allow pri jednakoj duljini), podrška za * i $ */
export function robotsAllows(txt, ua, path) {
  const groups = []; let cur = null, lastUa = false;
  for (const raw of String(txt || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
    const i = line.indexOf(":"); if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
    if (k === "user-agent") { if (!lastUa) { cur = {uas: [], rules: []}; groups.push(cur); } cur.uas.push(v.toLowerCase()); lastUa = true; continue; }
    lastUa = false;
    if (cur && (k === "allow" || k === "disallow")) cur.rules.push({allow: k === "allow", p: v});
  }
  const name = ua.toLowerCase();
  const mine = groups.filter(g => g.uas.some(u => u !== "*" && name.includes(u)));
  const use = mine.length ? mine : groups.filter(g => g.uas.includes("*"));
  let best = null;
  for (const r of use.flatMap(g => g.rules)) {
    if (!r.p) continue;
    const re = new RegExp("^" + r.p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$|\$$/, "$"));
    if (re.test(path) && (!best || r.p.length > best.p.length || (r.p.length === best.p.length && r.allow))) best = r;
  }
  return !best || best.allow;
}

/* ---------- službeni cjenik (Odluka o objavi cjenika, NN 101/2026): CSV ili XML ---------- */
const nk = s => String(s ?? "").replace(/^\uFEFF/, "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
/* stupci: prvo točan naziv iz odluke, zatim česte inačice */
const COLS = {
  sale_price: [/^(mpc|cijena)_(za_vrijeme|tijekom)_posebnog_oblika_prodaje/, /^akcijska_cijena$/, /^cijena_u_akciji$/],
  name: [/^naziv$/, /^naziv_(proizvoda|robe|artikla)$/, /^proizvod$/, /^(kratki_naziv|name)$/],
  code: [/^sifra$/, /^sifra_(proizvoda|robe|artikla)$/, /^(sku|code|kod)$/, /^(pom|pomocna|interna|kataloska)_sifra$/],
  brand: [/^marka$/, /^marka_(proizvoda|robe)$/, /^brand$/],
  price: [/^maloprodajna_cijena$/, /^(mpc|maloprodajna_cijena|cijena)(_u)?_eura?$/, /^(mpc|cijena|price)$/],
  sale: [/^poseban_oblik_prodaje$/, /^akcija$/],
  sale_name: [/^naziv_posebnog_oblika_prodaje$/],
  anchor: [/^sidrena_cijena/],
  barcode: [/^barkod$/, /^(barcode|ean|ean13|gtin|bar_kod|ean_(bar)?kod|ean_barcode)$/],
  avail: [/^dostupnost$/, /^(availability|dostupno)$/]
};
function mapCols(headers) {
  const h = headers.map(nk), out = {};
  for (const [k, res] of Object.entries(COLS)) for (const re of res) { const i = h.findIndex((x, j) => re.test(x) && !Object.values(out).includes(j)); if (i > -1) { out[k] = i; break; } }
  return out;
}
/* stupci čije ime vara, pa odlučuju podaci (get(red, i) → vrijednost):
   „naziv” je naziv kategorije a „kratki_naziv” naziv proizvoda; „sifra” je barkod a „pom_sifra” šifra trgovine */
function fixCols(cols, headers, rows, get) {
  const h = headers.map(nk), smp = rows.length > 400 ? rows.filter((r, i) => i % Math.floor(rows.length / 200) === 0) : rows;
  const uniq = i => new Set(smp.map(r => get(r, i))).size;
  const short = h.indexOf("kratki_naziv");
  if (short > -1 && cols.name != null && short !== cols.name && uniq(short) > uniq(cols.name) * 2) cols.name = short;
  if (cols.code != null && cols.barcode == null && smp.length) {
    const g = smp.filter(r => { const v = String(get(r, cols.code) ?? "").trim(); return v.length >= 12 && gtin(v); }).length;
    if (g / smp.length > 0.7) { cols.barcode = cols.code; const own = h.findIndex(x => /^(pom|pomocna|interna|kataloska)_sifra$|^sku$/.test(x)); if (own > -1) cols.code = own; }
  }
  return cols;
}
/* EAN-13 koji počinje s 2 trgovina dodjeljuje sama (interni kod), pa ne vrijedi među trgovinama */
const listGtin = v => { const g = gtin(v); return g && g.length === 13 && g[0] === "2" ? null : g; };
const yes = v => /^(da|yes|true|1|d)$/i.test(String(v ?? "").trim());
function toRow(get) {
  const price = num(get("price")), sp = num(get("sale_price")), name = clean(get("name"), 200);
  if (!name || (price == null && sp == null)) return null;
  const sale = yes(get("sale")) || (sp != null && price != null && sp < price);
  const a = String(get("avail") ?? "").trim();
  return {name, code: clean(get("code"), 60) || null, brand: clean(get("brand"), 80) || null, price: sp != null && sale ? sp : price, reg: sp != null && sale && price > sp ? price : null,
    sale, saleName: clean(get("sale_name"), 80) || null, anchor: num(get("anchor")), gtin: listGtin(get("barcode")), avail: a ? availOf(a) ?? !/^ne/i.test(a) : null};
}
function csvRows(text) {
  text = String(text).replace(/^\uFEFF/, "");
  const first = text.slice(0, text.indexOf("\n") + 1 || text.length);
  const d = [";", "\t", ",", "|"].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0], D = d.charCodeAt(0);
  /* navodnici su " ili ' (kad njima počinje zaglavlje); navodnik unutar teksta („5" cijev”, „Hill's”) ne zatvara polje */
  const Q = first[0] === "'" ? "'" : '"', rows = [], N = text.length; let row = [], i = 0;
  const end = () => { if (row.some(x => x !== "")) rows.push(row); row = []; };
  while (i < N) {
    let f = "";
    if (text[i] === Q) {
      let j = i + 1, from = j;
      for (;;) {
        j = text.indexOf(Q, j); if (j < 0) { j = N; break; }
        const n = text[j + 1];
        if (n === Q && !(Q === "'" && (text[j + 2] === d || text[j + 2] === "\n" || text[j + 2] === "\r"))) { f += text.slice(from, j + 1); j += 2; from = j; continue; }
        if (n === undefined || n === d || n === "\n" || n === "\r") break;
        j++;
      }
      f += text.slice(from, j); i = j + 1;
    } else {
      let j = i; while (j < N) { const c = text.charCodeAt(j); if (c === D || c === 10 || c === 13) break; j++; }
      f = text.slice(i, j); i = j;
    }
    row.push(f);
    if (text[i] === d) { i++; if (i >= N) row.push(""); continue; }
    if (text[i] === "\r" && text[i + 1] === "\n") i++;
    i++; end();
  }
  end();
  return rows;
}
function xmlRecords(text) {
  const tagOf = t => { const m = text.match(new RegExp(`<([\\w:-]+)[^>]*>\\s*<${t}[\\s>]`, "i")); return m ? m[1] : null; };
  const rec = tagOf("naziv") || tagOf("naziv_proizvoda") || tagOf("name") || tagOf("sifra"); if (!rec) return [];
  const out = [];
  for (const m of text.matchAll(new RegExp(`<${rec}\\b[^>]*>([\\s\\S]*?)</${rec}>`, "gi"))) {
    const o = {}; for (const f of m[1].matchAll(/<([\w:-]+)[^>]*>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]*))<\/\1>/g)) o[f[1]] = f[2] ?? decode(f[3]);
    out.push(o);
  }
  return out;
}
/* tekst cjenika → [{name, code, brand, price, reg, sale, saleName, anchor, gtin, avail}] */
export function parsePricelist(text) {
  text = String(text || "");
  if (/^\s*(\uFEFF)?\s*</.test(text)) {
    const recs = xmlRecords(text); if (!recs.length) return [];
    const keys = [...new Set(recs.slice(0, 50).flatMap(r => Object.keys(r)))], cols = fixCols(mapCols(keys), keys, recs, (r, i) => r[keys[i]]);
    return recs.map(r => toRow(k => cols[k] != null ? r[keys[cols[k]]] : null)).filter(Boolean);
  }
  const rows = csvRows(text); if (rows.length < 2) return [];
  /* zaglavlje je obično prvi redak, ali neke datoteke iznad njega imaju naslov ili adresu prodajnog mjesta */
  const good = c => c.name != null && (c.price != null || c.sale_price != null);
  const hi = rows.slice(0, 10).findIndex(r => good(mapCols(r))); if (hi < 0) return [];
  const data = rows.slice(hi + 1), cols = fixCols(mapCols(rows[hi]), rows[hi], data, (r, i) => r[i]);
  return data.map(r => toRow(k => cols[k] != null ? r[cols[k]] : null)).filter(Boolean);
}
/* ---------- stranica s popisom cjenika → datoteka ----------
   Trgovine popis objavljuju na više načina: obične poveznice, gumbi s data- atributima, padajući izbornik,
   ili JSON u stranici iz kojeg popis složi skripta (npr. Shopify teme: {base, stores: {PJ1: {p: "PREFIKS", f: [["_0080_20261223_230013.csv", "2026-12-24"]]}}}). */
const FILE_RE = /\.(csv|xml|zip|gz)([?#]|$)/i, NOT_LIST = /sitemap|opensearch|browserconfig|oembed|\/(rss|feed|atom)\b/i;
const unesc = s => s.replace(/\\u([0-9a-f]{4})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\\//g, "/");
function jsonFiles(o, add, base = "", prefix = "", depth = 0) {
  if (typeof o === "string") {
    if (!FILE_RE.test(o)) return;
    if (/^(https?:)?\/\//i.test(o)) add(o);
    else if (o[0] === "/") add(o);
    else { const n = (/^[_-]/.test(o) ? prefix : "") + o; add(base + (/%[0-9a-f]{2}|\?/i.test(n) ? n : encodeURIComponent(n).replace(/%2F/gi, "/"))); }
    return;
  }
  if (!o || typeof o !== "object" || depth > 10) return;
  if (Array.isArray(o)) { for (const x of o) jsonFiles(x, add, base, prefix, depth + 1); return; }
  const pick = keys => { for (const k of keys) if (typeof o[k] === "string" && o[k] && !FILE_RE.test(o[k])) return o[k]; return null; };
  const b = pick(["base", "baseUrl", "base_url", "cdn"]), p = pick(["p", "prefix"]);
  if (b) base = b.replace(/\/?$/, "/"); if (p) prefix = p;
  for (const k of Object.keys(o)) jsonFiles(o[k], add, base, prefix, depth + 1);
}
/* datum (i vrijeme) iz naziva datoteke: 20261220T020733, 2026-12-20, 20261223_230013, 20.12.2026. */
function fileKey(h) {
  const d = h.match(/(?<!\d)(20\d{2})[-_.]?([01]\d)[-_.]?([0-3]\d)(?:[T_-]?(\d{4,6}))?(?!\d)/), dmy = !d && h.match(/(?<!\d)([0-3]\d)[._-]?([01]\d)[._-]?(20\d{2})(?!\d)/);
  return d ? d[1] + d[2] + d[3] + (d[4] || "") : dmy ? dmy[3] + dmy[2] + dmy[1] : "";
}
/* cjenik web trgovine ima prednost pred onim za sve poslovnice, a taj pred cjenikom jedne poslovnice; cjenik usluga je zadnji */
function fileRank(u) {
  let n = u.replace(/^https?:\/\/[^/]+/i, "").replace(/\?.*$/, ""); try { n = decodeURIComponent(n); } catch (e) {}
  n = nk(n.split("/").pop());
  if (/(^|_)uslug[ea](_|$)/.test(n)) return 3;
  if (/(^|_)(web|webshop|web_?shop|web_?trgovina|internet|internetska?_\w+|online|e_?trgovina)(_|$)/.test(n)) return 0;
  return /(^|_)(sva|sve)_(prodajna|prodajne|poslovnice|trgovine)/.test(n) ? 1 : 2;
}
/* Shopify datoteke su i na domeni trgovine (/cdn/shop/files/…): isti sadržaj, a vrijedi robots.txt same trgovine */
const ownCdn = (u, base) => { const m = u.match(/^https:\/\/cdn\.shopify\.com\/s\/files\/(?:\d+\/)+files\/([^/]+)$/); return m ? new URL("/cdn/shop/files/" + m[1], base).toString() : u; };
/* → [adresa], najbolja prva */
export function pricelistFiles(html, base) {
  html = String(html);
  const files = [], seen = new Set();
  const add = h => {
    if (NOT_LIST.test(h)) return;
    let u; try { u = new URL(h, base); } catch (e) { return; } if (!/^https?:$/.test(u.protocol)) return;
    const s = u.toString(); if (seen.has(s)) return; seen.add(s);
    files.push({url: s, key: fileKey(h), rank: fileRank(s), i: files.length});
  };
  const plain = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, at, code) => {
    if (!/\.(csv|xml|zip|gz)\b/i.test(code)) return " ";
    if (/json/i.test(at)) { try { jsonFiles(JSON.parse(code), add); return " "; } catch (e) {} }
    /* u ostalim skriptama samo potpune adrese (ili od korijena) */
    for (const q of unesc(code).matchAll(/["'`]((?:https?:\/\/|\/)[^"'`\s<>]{1,600})["'`]/g)) if (FILE_RE.test(q[1])) add(q[1]);
    return " ";
  });
  for (const m of plain.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,300}?)<\/a>/gi)) {
    const h = decode(m[1]);
    if (FILE_RE.test(h) || /[?&](format|type)=(csv|xml)/i.test(h) || (/\b(csv|xml)\b/i.test(clean(m[2])) && !/^(#|mailto:|tel:|javascript:)/i.test(h))) add(h);
  }
  for (const m of plain.matchAll(/\s(?:href|src|value|data-[\w-]+)\s*=\s*(?:"([^"]{4,20000})"|'([^']{4,20000})')/gi)) {
    const v = decode(m[1] ?? m[2]).trim(); if (!/\.(csv|xml|zip|gz)\b/i.test(v)) continue;
    if (/^[[{]/.test(v)) { try { jsonFiles(JSON.parse(v), add); } catch (e) {} }
    else if (FILE_RE.test(v) && !/\s/.test(v)) add(v);
  }
  /* zastarjele datoteke ispadaju: web cjenik koji se više ne objavljuje ne smije pobijediti današnji */
  const day = k => k ? Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)) : 0, newest = Math.max(0, ...files.map(f => day(f.key)));
  const old = f => newest && newest - day(f.key) > 3 * 864e5 ? 1 : 0;
  files.sort((a, b) => old(a) - old(b) || a.rank - b.rank || (b.key > a.key) - (b.key < a.key) || a.i - b.i);
  return files.map(f => ownCdn(f.url, base));
}
export const pricelistFile = (html, base) => pricelistFiles(html, base)[0] || null;
/* stranica cjenika bez datoteka: popis je u okviru (iframe) ili na podstranici iste trgovine („Cjenici”, „Arhiva cjenika”) */
export function pricelistSubpage(html, base) {
  const host = new URL(base).host.replace(/^www\./, "");
  const ok = h => { try { const u = new URL(decode(h), base); u.hash = ""; return /^https?:$/.test(u.protocol) && u.host.replace(/^www\./, "") === host && u.toString() !== base.replace(/#.*$/, "") && u.pathname !== new URL(base).pathname ? u.toString() : null; } catch (e) { return null; } };
  for (const m of String(html).matchAll(/<iframe\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi)) if (/cjeni|price-?list/i.test(m[1])) { const u = ok(m[1]); if (u) return u; }
  for (const m of String(html).matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const t = clean(m[2], 120); if (!/cjeni|price\s*-?list/i.test(m[1] + " " + t) || /dostav|isporuk|uslug|shipping|delivery|servis/i.test(m[1] + " " + t)) continue;
    const u = ok(m[1]); if (u) return u;
  }
  return null;
}
/* bajtovi → tekst: navedeno kodiranje, inače UTF-8, a kad to nije, Windows-1250 (čest izvoz iz domaćih programa) */
const CP1250 = "€\u0081‚\u0083„…†‡\u0088‰Š‹ŚŤŽŹ\u0090‘’“”•–—\u0098™š›śťžź\u00a0ˇ˘Ł¤Ą¦§¨©Ş«¬\u00ad®Ż°±˛ł´µ¶·¸ąş»Ľ˝ľżŔÁÂĂÄĹĆÇČÉĘËĚÍÎĎĐŃŇÓÔŐÖ×ŘŮÚŰÜÝŢßŕáâăäĺćçčéęëěíîďđńňóôőö÷řůúűüýţ˙";
export function decodeText(buf, type = "") {
  const cs = (String(type).match(/charset\s*=\s*["']?([\w-]+)/i) || [])[1] || "";
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  if (!/1250|8859-2/.test(cs)) { const t = new TextDecoder().decode(buf); const bad = t.indexOf("\uFFFD"); if (/utf-?8/i.test(cs) || bad < 0 || bad >= t.length - 3) return t; }
  try { return new TextDecoder("windows-1250").decode(buf); } catch (e) {}   /* okruženje bez tog kodiranja: vlastita tablica */
  const out = []; for (let i = 0; i < buf.length; i += 8192) out.push(String.fromCharCode(...buf.subarray(i, i + 8192)));
  return out.join("").replace(/[\u0080-\u00ff]/g, c => CP1250[c.charCodeAt(0) - 128]);
}
async function inflate(buf, format, max) {
  const r = new Blob([buf]).stream().pipeThrough(new DecompressionStream(format)).getReader(), parts = []; let n = 0;
  while (n < max) { const {done, value} = await r.read(); if (done) break; parts.push(value); n += value.length; }
  try { r.cancel().catch(() => {}); } catch (e) {}
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
/* cjenik smije biti i u arhivi .zip ili .gz (Pravilnik, NN 132/2026) → bajtovi datoteke; nije arhiva → isti bajtovi */
export async function unpack(buf, max = 8e6) {
  if (buf[0] === 0x1f && buf[1] === 0x8b) return inflate(buf, "gzip", max);
  if (!(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 3)) return buf;
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), files = [];
  let e = buf.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("zip");
  for (let p = v.getUint32(e + 16, true), i = v.getUint16(e + 10, true); i > 0 && v.getUint32(p, true) === 0x02014b50; i--) {
    const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl));
    if (/\.(csv|xml)$/i.test(name)) files.push({name, m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true), rank: fileRank("/" + encodeURIComponent(name)), key: fileKey(name)});
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  files.sort((a, b) => a.rank - b.rank || (b.key > a.key) - (b.key < a.key));
  const f = files[0]; if (!f) throw new Error("zip");
  const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), data = buf.subarray(s, s + f.size);
  return f.m === 0 ? data : inflate(data, "deflate-raw", max);
}
/* šifra s teksta stranice („Šifra: HPD605843”, „Šifra proizvoda: …”) kad je nema u schema.org */
export function skuFromText(html) {
  const t = clean(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " "), 400000);
  const m = t.match(/(?:^|[^\p{L}])(?:šifra|sifra)(?:\s+(?:proizvoda|artikla|robe))?\s*:?\s*([A-Z0-9][A-Z0-9._\/-]{2,39})(?![\p{L}\d])/iu);
  return m ? m[1] : null;
}
/* traženje po nazivu: udio riječi upita koje se nalaze u nazivu (brojevi s jedinicom spojeni: „8 kg” → „8kg”) */
export const tokens = s => nk(String(s || "").replace(/(\d)[\s,.]*(kg|g|ml|l|kom)\b/gi, "$1$2")).split("_").filter(w => w.length > 2 || /\d/.test(w));
export function nameScore(q, name) {
  const a = [...new Set(tokens(q))], b = new Set(tokens(name)); if (!a.length) return 0;
  return a.filter(w => b.has(w)).length / a.length;
}
