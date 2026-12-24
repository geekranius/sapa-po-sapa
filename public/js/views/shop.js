/* Kupnja i cijene: korisnik sam dodaje trgovine i proizvode (poveznica, uz barkod), a poslužitelj prati cijene
   i šalje obavijest kad cijena padne, proizvod je na akciji, padne ispod sidrene cijene ili se vrati na zalihu.
   Zapisi (sinkroniziraju se s kućanstvom): shop {name, url, host, platform, pricelist, saleAll},
   pwatch {name, url, host, tid, barcode, food, rule}. Na uređaju (local): pristanak, pretplata {sid, secret}, obavijesti, zadnje cijene.
   Na poslužitelj ide samo popis adresa s pravilima i (ako su uključene) push adresa uređaja; vidi privatnost.html. */
import { $, esc, list, get, save, bus, local, dHR, isEn } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { DEFAULT_RULE, normRule, isSale, pct, money, cleanUrl, hostOf } from "../price-core.js";
import { canScan, scanBarcode } from "../barcode.js";
import { DAY } from "../core.js";

const API = "/api/prices";
const LOCAL = location.hostname === "localhost";   /* razvoj i testovi: lažna trgovina na localhostu */
const consent = () => !!local.get("price.consent", 0);
const cache = () => local.get("price.cache", {});
const fmt = (v, c) => money(v, c, isEn);
async function api(path, opt = {}) {
  const r = await fetch(API + path, Object.assign({headers: {"content-type": "application/json"}}, opt, opt.body ? {body: JSON.stringify(opt.body)} : {}));
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error((j && j.error) || L("Poslužitelj nije dostupan", "Server unavailable"));
  return j;
}
const ERRS = () => ({robots: L("Trgovina u robots.txt ne dopušta automatsko praćenje.", "The shop’s robots.txt doesn’t allow automated tracking."),
  optout: L("Trgovina je zatražila da je ne pratimo.", "The shop asked not to be tracked."),
  blocked: L("Trgovina blokira automatske zahtjeve. Pratit ćemo je kad to omogući (npr. službenim cjenikom).", "The shop blocks automated requests. We’ll track it once it allows that (e.g. through its official price list)."),
  busy: L("Trgovina je zatražila stanku. Pokušat ćemo kasnije.", "The shop asked us to pause. We’ll try again later."),
  pause: L("Trgovina je zatražila stanku. Pokušat ćemo kasnije.", "The shop asked us to pause. We’ll try again later."),
  noprice: L("Na stranici nema cijene u obliku koji možemo pročitati (schema.org, Shopify, WooCommerce). Provjeri je li to stranica jednog proizvoda.", "The page has no price we can read (schema.org, Shopify, WooCommerce). Check that it’s a single product page."),
  notinlist: L("Proizvoda više nema u službenom cjeniku trgovine.", "The product is no longer in the shop’s official price list."),
  nolist: L("Službeni cjenik trgovine nije dostupan.", "The shop’s official price list isn’t available."), nofile: L("Na stranici cjenika nema CSV ni XML datoteke.", "The price list page has no CSV or XML file."),
  empty: L("Cjenik je prazan ili ga ne znamo pročitati.", "The price list is empty or we can’t read it."),
  url: L("Neispravna adresa. Zalijepi cijelu poveznicu (https://…).", "Invalid address. Paste the whole link (https://…)."),
  http: L("Stranica nije dostupna.", "The page isn’t available."), network: L("Stranica nije dostupna.", "The page isn’t available."), redirects: L("Previše preusmjeravanja.", "Too many redirects.")});
const errTxt = e => ERRS()[e] || L("Cijenu nije moguće pročitati.", "The price can’t be read.");
const REASON = () => ({drop: L("Cijena je pala", "Price dropped"), sale: L("Akcija", "On sale"), below: L("Ispod tvoje cijene", "Below your price"), anchor: L("Ispod sidrene cijene", "Below the anchor price"), back: L("Ponovno dostupno", "Back in stock"), cheapest: L("Najjeftinije među tvojim trgovinama", "Cheapest among your shops")});

/* skupina = isti proizvod u više trgovina (barkod, inače ručno odabrana skupina) */
const groupOf = w => w.g || (w.barcode ? String(w.barcode).replace(/^0+/, "") : null);

/* ---------- usklađivanje s poslužiteljem (samo uz pristanak) ---------- */
function items() {
  const shops = new Map(list("shop").map(s => [s.host, s]));
  return list("pwatch").filter(w => w.url).map(w => { const r = normRule(w.rule); if ((shops.get(w.host) || {}).saleAll) r.sale = true; return {url: w.url, rule: r, g: groupOf(w)}; });
}
let syncT = null, syncing = null;
export function syncSoon(ms = 1500) { if (!consent()) return; clearTimeout(syncT); syncT = setTimeout(() => sync().catch(() => {}), ms); }
export async function sync(force, endpoint) {
  if (!consent()) return null;
  if (syncing) await syncing.catch(() => {});
  const its = items(), sig = JSON.stringify(its), sub = local.get("price.sub", null);
  if (!force && endpoint === undefined && sub && local.get("price.sig", "") === sig && Date.now() - local.get("price.syncAt", 0) < 864e5) return sub;
  syncing = (async () => {
    const body = Object.assign({items: its}, sub ? {sid: sub.sid, secret: sub.secret} : {}, endpoint !== undefined ? {endpoint} : {});
    const j = await api("/watch", {method: "PUT", body});
    const s = {sid: j.sid, secret: j.secret || (sub && sub.sid === j.sid ? sub.secret : "")};
    local.set("price.sub", s); local.set("price.sig", sig); local.set("price.syncAt", Date.now());
    /* tid se računa na poslužitelju iz očišćene adrese */
    for (const it of j.items) for (const w of list("pwatch", x => x.url === it.url && x.tid !== it.id)) save(Object.assign({}, w, {tid: it.id}), true);
    await swCfg(); return s;
  })();
  try { return await syncing; } finally { syncing = null; }
}
bus.addEventListener("saved", e => { const c = e.detail && e.detail.c; if (c === "pwatch" || c === "shop") syncSoon(); });
bus.addEventListener("change", e => { if (e.detail && e.detail.remote) syncSoon(4000); });
export async function refreshPrices() {
  const ids = [...new Set(list("pwatch").map(w => w.tid).filter(Boolean))]; if (!ids.length) return cache();
  const j = await api("/t?ids=" + ids.join(",")), c = {};
  for (const it of j.items) c[it.id] = it;
  local.set("price.cache", c); return c;
}

/* ---------- obavijesti (Web Push bez sadržaja; service worker dohvaća /api/prices/inbox) ---------- */
const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function swCfg() {
  try { const c = await caches.open("sapa-cfg"), sub = local.get("price.sub", null);
    if (sub && local.get("price.push", false)) { const old = await c.match("/__pricesub"), o = old ? await old.json() : {};
      await c.put("/__pricesub", new Response(JSON.stringify({sid: sub.sid, secret: sub.secret, lang: isEn ? "en" : "hr", since: o.since || Date.now()}), {headers: {"content-type": "application/json"}})); }
    else await c.delete("/__pricesub");
  } catch (e) {}
}
const b64u = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushOn() {
  if (!pushOk()) throw new Error(L("Ovaj preglednik ne podržava obavijesti", "This browser doesn’t support notifications"));
  if (await Notification.requestPermission() !== "granted") throw new Error(L("Obavijesti nisu dopuštene u pregledniku", "Notifications aren’t allowed in the browser"));
  const reg = await navigator.serviceWorker.ready, {key} = await (await fetch("/api/track/vapid")).json();
  let s = await reg.pushManager.getSubscription(); if (!s) s = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u(key)});
  local.set("price.push", true); await sync(true, s.endpoint);
}
async function pushOff() {
  local.set("price.push", false); await sync(true, null).catch(() => {}); await swCfg();
  /* pretplatu preglednika ukloni samo ako je ne koristi ni praćenje psa */
  try { const c = await caches.open("sapa-cfg"); if (!(await c.match("/__tracksub"))) { const reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); } } catch (e) {}
}

/* ---------- zaliha hrane: pakiranje i potrošnja iz obroka (Hrana) ---------- */
export const kgTxt = g => { const v = String(Math.round(g / 100) / 10); return (isEn ? v : v.replace(".", ",")) + " kg"; };
export function stock(f) {
  if (!f || !(f.pack > 0) || !f.packAt) return null;
  const now = Date.now(), ms = list("meal", m => m.food === f.id && m.given > 0);
  const used = ms.filter(m => m.at >= f.packAt).reduce((a, m) => a + m.given, 0);
  const win = ms.filter(m => m.at > now - 14 * DAY);
  let perDay = 0;
  if (win.length) { const from = Math.min(...win.map(m => m.at)); perDay = win.reduce((a, m) => a + m.given, 0) / Math.max(1, (now - from) / DAY + 0.5); }
  else perDay = list("rem", r => r.kind === "feed" && r.food === f.id && r.active !== false).reduce((a, r) => a + (+r.grams || 0), 0);
  const left = Math.max(0, f.pack * 1000 - used);
  return {left, perDay, days: perDay > 0 ? Math.floor(left / perDay) : null};
}
const watchesFor = f => list("pwatch", w => w.food === f.id || (f.barcode && w.barcode && String(w.barcode).replace(/^0+/, "") === String(f.barcode).replace(/^0+/, "")));
function cheapestOf(ws) {
  const c = cache(); let best = null;
  for (const w of ws) { const it = c[w.tid]; if (it && it.price != null && it.avail !== false && (!best || it.price < best.it.price)) best = {w, it}; }
  return best;
}
const shopName = w => (get(w.shop) || {}).name || w.host;
function stockLine(f, st) {
  const best = cheapestOf(watchesFor(f));
  return `${esc((f.brand ? f.brand + " " : "") + f.name)}: ${st.days != null ? L(`još oko ${st.days} ${st.days % 10 === 1 && st.days % 100 !== 11 ? "dan" : "dana"}`, `about ${st.days} day${st.days === 1 ? "" : "s"} left`) : L(`još ${kgTxt(st.left)}`, `${kgTxt(st.left)} left`)}${best ? ` · ${L("najjeftinije", "cheapest")} ${fmt(best.it.price, best.it.cur)} (${esc(shopName(best.w))})` : ""}`;
}
/* kartica na Danas: hrana koja uskoro nestaje (7 dana ili manje) */
export function stockCardToday() {
  const low = list("food").map(f => [f, stock(f)]).filter(([f, st]) => st && st.days != null && st.days <= 7);
  if (!low.length) return "";
  return `<a class="card w" href="#kupnja" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;margin-top:12px">${ic("food")}<span class="grow"><b>${L("Hrana uskoro nestaje", "Food is running low")}</b><br><span class="small mute">${low.map(([f, st]) => stockLine(f, st)).join("<br>")}</span></span>${ic("next", "sp")}</a>`;
}

/* ---------- prikaz ---------- */
function priceLine(w, it) {
  if (!it || it.price == null) return `<span class="small mute">${it && it.err ? esc(errTxt(it.err)) : L("Cijena se dohvaća…", "Fetching the price…")}</span>`;
  const first = it.hist && it.hist[0] ? it.hist[0][1] : null, ch = first && first !== it.price ? pct(first, it.price) : 0;
  return `<b>${fmt(it.price, it.cur)}</b>${isSale(it) ? ` <span class="tag c">${L("Akcija", "Sale")}${it.reg > it.price ? ` −${pct(it.reg, it.price)} %` : ""}</span>` : ""}${it.avail === false ? ` <span class="tag a">${L("Nema na zalihi", "Out of stock")}</span>` : ""}${ch ? ` <span class="small mute">${ch > 0 ? "↓" : "↑"} ${Math.abs(ch)} % ${L("od početka praćenja", "since tracking began")}</span>` : ""}`;
}
/* usporedba: isti proizvod (barkod ili skupina) u više trgovina */
function compareHtml(ws) {
  const by = new Map(); for (const w of ws) { const g = groupOf(w); if (!g) continue; if (!by.has(g)) by.set(g, []); by.get(g).push(w); }
  const gs = [...by.values()].filter(a => a.length > 1); if (!gs.length) return "";
  const c = cache();
  return `<div class="card w" style="margin-top:14px"><h2>${L("Usporedba trgovina", "Shop comparison")}</h2><div class="list">${gs.map(a => { const best = cheapestOf(a);
    return `<div class="li" style="display:block"><b>${esc(a[0].name)}</b><br>${a.slice().sort((x, y) => ((c[x.tid] || {}).price ?? 1e9) - ((c[y.tid] || {}).price ?? 1e9)).map(w => { const it = c[w.tid] || {};
      return `<span class="small">${best && best.w.id === w.id ? "★ " : ""}${esc(shopName(w))}: ${it.price != null ? fmt(it.price, it.cur) : "…"}${isSale(it) ? " · " + L("akcija", "sale") : ""}${it.avail === false ? " · " + L("nema na zalihi", "out of stock") : ""}</span>`; }).join("<br>")}</div>`; }).join("")}</div></div>`;
}
function stockHtml() {
  const fs = list("food").map(f => [f, stock(f)]).filter(x => x[1]); if (!fs.length) return "";
  return `<div class="card w" style="margin-top:14px"><h2>${L("Zaliha hrane", "Food supply")}</h2><p class="small mute">${L("Prema obrocima iz Hrane i veličini pakiranja.", "Based on meals logged in Food and the bag size.")}</p><div class="list">${fs.map(([f, st]) => `<div class="li">${stockLine(f, st)}</div>`).join("")}</div></div>`;
}
export function vKupnja() {
  const ws = list("pwatch").sort((a, b) => (a.name || "").localeCompare(b.name || "")), shops = list("shop").sort((a, b) => (a.name || "").localeCompare(b.name || "")), c = cache();
  const intro = `<p class="mute" style="max-width:640px">${L("Dodaj trgovine u kojima kupuješ i proizvode koje želiš pratiti. Javit ćemo ti kad cijena padne, kad je proizvod na akciji ili se vrati na zalihu.", "Add the shops you buy from and the products you want to track. We’ll let you know when a price drops, a product goes on sale or is back in stock.")}</p><p class="small"><a href="#kartice">${L("Moje kartice vjernosti", "My loyalty cards")}</a></p>`;
  if (!consent()) return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>${L("Kupnja i cijene", "Shopping and prices")}</h1>${intro}
    <div class="card w" id="prConsent" style="margin-top:14px"><h3>${L("Prije uključivanja", "Before you turn it on")}</h3>
    <p class="small">${L("Cijene provjerava naš poslužitelj, jer aplikacija na mobitelu ne može sama čitati stranice trgovina. Zato na poslužitelj šaljemo adrese proizvoda koje pratiš, tvoja pravila obavijesti i, ako uključiš obavijesti, adresu za obavijesti ovog uređaja. Ne šaljemo ime, e-adresu ni podatke o psu. Kad isključiš praćenje, sve se briše s poslužitelja.", "Prices are checked by our server, because the app on your phone can’t read shop pages by itself. So we send the server the addresses of the products you track, your notification rules and, if you turn notifications on, this device’s notification address. We don’t send your name, email or anything about your dog. When you turn tracking off, everything is deleted from the server.")} <a href="${L("/privatnost.html", "/privacy.html")}">${L("Pravila privatnosti", "Privacy policy")}</a> · <a href="/bot">${L("Kako pratimo trgovine", "How we track shops")}</a></p>
    <button class="btn" id="prOn" style="margin-top:10px">${ic("check")}${L("Slažem se, uključi praćenje cijena", "I agree, turn on price tracking")}</button></div></div></section>`;
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>${L("Kupnja i cijene", "Shopping and prices")}</h1>${intro}
   <div class="card w" style="margin-top:14px"><div class="row wrapr"><h2>${L("Proizvodi koje pratim", "Products I track")}</h2><button class="btn sm sp" id="prAdd">${ic("plus")}${L("Dodaj proizvod", "Add product")}</button></div>
    <div class="list" id="prList">${ws.map(w => `<button data-pw="${w.id}">${ic("food")}<span>${esc(w.name || w.host)}<br><span class="small mute">${esc((get(w.shop) || {}).name || w.host)}</span><br>${priceLine(w, c[w.tid])}</span>${ic("next", "sp")}</button>`).join("") || `<p class="mute">${L("Još ništa ne pratiš. Dodaj proizvod poveznicom sa stranice trgovine.", "You’re not tracking anything yet. Add a product with a link from the shop’s page.")}</p>`}</div></div>
   ${compareHtml(ws)}${stockHtml()}
   <div class="card w" style="margin-top:14px"><div class="row wrapr"><h2>${L("Moje trgovine", "My shops")}</h2><button class="btn ghost sm sp" id="shopAdd">${ic("plus")}${L("Dodaj trgovinu", "Add shop")}</button></div>
    <div class="list">${shops.map(s => `<button data-shop="${s.id}">${ic("globe")}<span>${esc(s.name)}<br><span class="small mute">${esc(s.host)}${s.platform ? " · " + esc(s.platform) : ""}${s.saleAll ? " · " + L("javlja svaku akciju", "notifies every sale") : ""}</span></span>${ic("next", "sp")}</button>`).join("") || `<p class="mute">${L("Trgovine se dodaju same kad dodaš proizvod, a možeš ih dodati i ovdje.", "Shops are added automatically when you add a product, and you can add them here too.")}</p>`}</div></div>
   <div class="card w" style="margin-top:14px"><h3>${L("Obavijesti na ovom uređaju", "Notifications on this device")}</h3>
    <p class="small mute">${pushOk() ? (local.get("price.push", false) ? L("Uključene. Najviše jedna obavijest za isti proizvod dnevno.", "On. At most one notification per product a day.") : L("Isključene. Cijene i dalje vidiš ovdje.", "Off. You still see prices here.")) : L("Ovaj preglednik ne podržava obavijesti. Na iPhoneu najprije dodaj aplikaciju na početni zaslon.", "This browser doesn’t support notifications. On iPhone, add the app to your home screen first.")}</p>
    ${pushOk() ? `<button class="btn ${local.get("price.push", false) ? "ghost " : ""}sm" id="prPush" style="margin-top:8px">${ic("bell")}${local.get("price.push", false) ? L("Isključi obavijesti", "Turn notifications off") : L("Uključi obavijesti", "Turn notifications on")}</button>` : ""}</div>
   <p class="small mute" style="margin-top:14px">${L("Cijene su informativne, provjeri ih u trgovini prije kupnje. Pratimo samo trgovine koje to dopuštaju (robots.txt).", "Prices are for information only, check them in the shop before buying. We only track shops that allow it (robots.txt).")} <a href="/bot">${L("Kako pratimo trgovine", "How we track shops")}</a> · <button class="linkbtn" id="prOff">${L("Isključi praćenje i obriši podatke s poslužitelja", "Turn tracking off and delete data from the server")}</button></p>
  </div></section>`;
}
export function bindKupnja() {
  if ($("#prOn")) { $("#prOn").onclick = async () => { local.set("price.consent", Date.now()); try { await sync(true); } catch (e) {} window.APP.render(); }; return; }
  $("#prAdd").onclick = () => openAdd({});
  $("#shopAdd").onclick = openShopAdd;
  document.querySelectorAll("[data-pw]").forEach(b => b.onclick = () => openWatch(b.dataset.pw));
  document.querySelectorAll("[data-shop]").forEach(b => b.onclick = () => openShop(b.dataset.shop));
  if ($("#prPush")) $("#prPush").onclick = async () => { try { if (local.get("price.push", false)) await pushOff(); else await pushOn(); } catch (e) { toast("alert", e.message); } window.APP.render(); };
  $("#prOff").onclick = async () => {
    if (!(await confirmBox(L("Isključiti praćenje cijena? Popis proizvoda ostaje u aplikaciji, a s poslužitelja se briše sve.", "Turn price tracking off? Your product list stays in the app and everything is deleted from the server."), L("Isključi", "Turn off")))) return;
    const sub = local.get("price.sub", null); if (sub) await api("/watch", {method: "DELETE", body: sub}).catch(() => {});
    if (local.get("price.push", false)) await pushOff().catch(() => {});
    for (const k of ["price.consent", "price.sub", "price.sig", "price.syncAt", "price.push"]) local.set(k, null);
    await swCfg(); toast("check", L("Praćenje cijena je isključeno", "Price tracking is off")); window.APP.render();
  };
  sync().then(() => refreshPrices()).then(c => { const l = $("#prList"); if (!l) return; for (const w of list("pwatch")) { const b = l.querySelector(`[data-pw="${w.id}"] > span`); const it = c[w.tid]; if (b && it) b.innerHTML = `${esc(w.name || it.name || w.host)}<br><span class="small mute">${esc((get(w.shop) || {}).name || w.host)}</span><br>${priceLine(w, it)}`; } }).catch(() => {});
}

/* ---------- dodavanje proizvoda ---------- */
const ruleForm = (r = DEFAULT_RULE) => { r = normRule(r); return `<h3 style="margin-top:14px">${L("Javi mi kad", "Notify me when")}</h3>
  <div class="two"><div><label class="f" for="ruDrop">${L("Cijena padne za barem (%)", "The price drops by at least (%)")}</label><input type="number" inputmode="decimal" id="ruDrop" min="0" max="90" value="${r.drop ?? ""}"></div>
  <div><label class="f" for="ruBelow">${L("Cijena je ispod (€)", "The price is below (€)")}</label><input type="number" inputmode="decimal" id="ruBelow" min="0" step="0.01" value="${r.below ?? ""}"></div></div>
  <label class="chk"><input type="checkbox" id="ruSale" ${r.sale ? "checked" : ""}><span>${L("Proizvod je na akciji", "The product is on sale")}</span></label>
  <label class="chk"><input type="checkbox" id="ruAnchor" ${r.anchor ? "checked" : ""}><span>${L("Cijena padne ispod sidrene cijene (cijena na dan 2. 5. 2025., ako je trgovina navodi)", "The price falls below the anchor price (the price on 2 May 2025, if the shop shows it)")}</span></label>
  <label class="chk"><input type="checkbox" id="ruBack" ${r.back ? "checked" : ""}><span>${L("Proizvod se vrati na zalihu", "The product is back in stock")}</span></label>
  <label class="chk"><input type="checkbox" id="ruCheap" ${r.cheapest ? "checked" : ""}><span>${L("Postane najjeftiniji među mojim trgovinama (isti barkod)", "It becomes the cheapest among my shops (same barcode)")}</span></label>`; };
const readRule = () => normRule({drop: $("#ruDrop").value, below: $("#ruBelow").value, sale: $("#ruSale").checked, anchor: $("#ruAnchor").checked, back: $("#ruBack").checked, cheapest: $("#ruCheap").checked});
function shopFor(url, info = {}) {
  const host = hostOf(url); let s = list("shop", x => x.host === host)[0];
  if (!s) s = save({c: "shop", host, url: new URL(url).origin + "/", name: info.shopName || host, platform: info.platform || null});
  return s;
}
/* Open Pet Food Facts: naziv i marka za barkod (isto kao Hrana; preko /api/proxy ako preglednik blokira) */
async function offName(code) {
  const u = `https://world.openpetfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity`;
  let r; try { r = await fetch(u); } catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(u)); }
  const j = await r.json().catch(() => null), p = j && j.product; if (!p) return null;
  return {name: [p.product_name, p.quantity].filter(Boolean).join(" "), brand: (p.brands || "").split(",")[0].trim()};
}
const MATCH = () => ({barcode: L("isti barkod", "same barcode"), name: L("sličan naziv, provjeri", "similar name, check it")});
const FROM = () => ({cjenik: L("službeni cjenik", "official price list"), shopify: "Shopify", woocommerce: "WooCommerce"});
export function openAdd(pre = {}) {
  if (!consent()) { location.hash = "#kupnja"; return; }
  const startMode = pre.url ? "u" : pre.barcode || pre.mode === "b" ? "b" : "u";
  openSheet(L("Prati proizvod", "Track a product"), `<div class="seg" role="group"><button data-pm="u" aria-pressed="false">${L("Poveznica", "Link")}</button><button data-pm="b" aria-pressed="false">${L("Barkod u mojim trgovinama", "Barcode in my shops")}</button></div><div id="paBody" style="margin-top:14px"></div>`);
  const body = $("#paBody");
  const scanBtn = `${canScan() ? `<button class="btn ghost sm" type="button" id="paScan" aria-label="${L("Skeniraj barkod", "Scan barcode")}">${ic("camera")}</button>` : ""}`;
  const mode = m => {
    $("#sheetBody").querySelectorAll("[data-pm]").forEach(b => b.setAttribute("aria-pressed", b.dataset.pm === m));
    if (m === "u") {
      body.innerHTML = `<p class="small">${L("Otvori proizvod u trgovini, kopiraj poveznicu i zalijepi je ovdje.", "Open the product in the shop, copy the link and paste it here.")}</p>
       <label class="f" for="paUrl">${L("Poveznica na proizvod", "Product link")}</label><input type="url" id="paUrl" inputmode="url" placeholder="https://…" value="${esc(pre.url || "")}">
       <div class="two"><div><label class="f" for="paName">${L("Naziv (neobavezno)", "Name (optional)")}</label><input type="text" id="paName" value="${esc(pre.name || "")}"></div>
       <div><label class="f" for="paBc">${L("Barkod (neobavezno)", "Barcode (optional)")}</label><div class="row"><input type="text" inputmode="numeric" id="paBc" value="${esc(pre.barcode || "")}">${scanBtn}</div></div></div>
       <video id="paV" playsinline muted style="width:100%;border-radius:14px;display:none;margin-top:8px"></video>
       <button class="btn" id="paGo" style="margin-top:12px">${ic("search")}${L("Provjeri cijenu", "Check the price")}</button><div id="paRes" style="margin-top:12px"></div>`;
      if ($("#paScan")) $("#paScan").onclick = () => scanBarcode($("#paV"), code => { $("#paBc").value = code; });
      $("#paGo").onclick = () => byLink();
      if (pre.url) byLink();
    } else {
      const shops = list("shop");
      body.innerHTML = shops.length ? `<p class="small">${L("Skeniraj ili upiši barkod. Potražit ćemo proizvod u tvojim trgovinama (službeni cjenik, Shopify, WooCommerce), a ti potvrdi koje ponude pratiš.", "Scan or type the barcode. We’ll look for the product in your shops (official price list, Shopify, WooCommerce), and you confirm which offers to track.")}</p>
       <label class="f" for="pbBc">${L("Barkod", "Barcode")}</label><div class="row"><input type="text" inputmode="numeric" id="pbBc" value="${esc(pre.barcode || "")}">${scanBtn}</div>
       <video id="paV" playsinline muted style="width:100%;border-radius:14px;display:none;margin-top:8px"></video>
       <label class="f" for="pbName">${L("Naziv i marka (za traženje po nazivu)", "Name and brand (to search by name)")}</label><input type="text" id="pbName" value="${esc(pre.name || "")}">
       <button class="btn" id="pbGo" style="margin-top:12px">${ic("search")}${L("Traži u mojim trgovinama", "Search my shops")}</button><div id="paRes" style="margin-top:12px"></div>`
       : `<p>${L("Najprije dodaj barem jednu trgovinu (Kupnja i cijene → Dodaj trgovinu).", "First add at least one shop (Shopping and prices → Add shop).")}</p>`;
      if (!shops.length) return;
      const lookup = async code => { if (!/^\d{8,14}$/.test(code) || $("#pbName").value.trim()) return; const n = await offName(code).catch(() => null); if (n && !$("#pbName").value.trim()) $("#pbName").value = [n.brand, n.name].filter(Boolean).join(" "); };
      if ($("#paScan")) $("#paScan").onclick = () => scanBarcode($("#paV"), code => { $("#pbBc").value = code; lookup(code); });
      $("#pbBc").onchange = () => lookup($("#pbBc").value.trim());
      if (pre.barcode && !pre.name) lookup(pre.barcode);
      $("#pbGo").onclick = () => byBarcode();
    }
  };
  $("#sheetBody").querySelectorAll("[data-pm]").forEach(b => b.onclick = () => mode(b.dataset.pm));
  mode(startMode);

  async function byLink() {
    const url = cleanUrl($("#paUrl").value, LOCAL), R = $("#paRes"); if (!url) { toast("alert", errTxt("url")); return; }
    R.innerHTML = `<p class="mute">${L("Provjeravam…", "Checking…")}</p>`;
    let p; try { p = await api("/probe", {method: "POST", body: {url}}); } catch (e) { R.innerHTML = `<p class="mute">${esc(e.message)}</p>`; return; }
    if (p.err) { R.innerHTML = `<p>${esc(errTxt(p.err))}</p>`; return; }
    const bc = $("#paBc").value.replace(/\D/g, ""), mismatch = bc && p.gtin && p.gtin.replace(/^0+/, "") !== bc.replace(/^0+/, "");
    R.innerHTML = `<div class="card"><b>${esc(p.name || p.host)}</b><p>${priceLine({}, Object.assign({hist: []}, p))}</p>
     ${p.anchor ? `<p class="small mute">${L("Sidrena cijena", "Anchor price")}: ${fmt(p.anchor, p.cur)}${p.price < p.anchor ? " · " + L("sada je niža", "it’s lower now") : ""}</p>` : ""}
     ${p.src === "cjenik" ? `<p class="small mute">${L("Cijena iz službenog cjenika trgovine.", "Price from the shop’s official price list.")}</p>` : ""}
     ${mismatch ? `<p class="small">${ic("alert")}${L("Barkod na stranici je drukčiji od upisanog. Provjeri je li to isti proizvod.", "The barcode on the page differs from the one you entered. Check that it’s the same product.")}</p>` : ""}
     ${ruleForm()}<button class="btn" id="paSave" style="margin-top:12px">${ic("bell")}${L("Prati", "Track")}</button></div>`;
    $("#paSave").onclick = () => {
      const s = shopFor(p.url || url, {platform: p.platform, shopName: p.site});
      track([{p, url: p.url || url, shop: s.id}], {name: $("#paName").value.trim(), barcode: bc || p.gtin || "", rule: readRule()});
    };
  }
  async function byBarcode() {
    const code = $("#pbBc").value.replace(/\D/g, ""), name = $("#pbName").value.trim(), R = $("#paRes");
    if (!code && name.length < 3) { toast("alert", L("Upiši barkod ili naziv", "Enter a barcode or a name")); return; }
    R.innerHTML = `<p class="mute">${L("Tražim u tvojim trgovinama…", "Searching your shops…")}</p>`;
    let j; try { j = await api("/find", {method: "POST", body: {barcode: code, name, shops: list("shop").map(s => ({url: s.url, platform: s.platform}))}}); } catch (e) { R.innerHTML = `<p class="mute">${esc(e.message)}</p>`; return; }
    const shopBy = h => list("shop").find(s => s.host === h.replace(/^www\./, "")) || {name: h};
    const hits = j.shops.flatMap(sh => sh.hits.map(h => Object.assign({host: sh.host}, h)));
    const none = j.shops.filter(sh => !sh.hits.length).map(sh => shopBy(sh.host).name);
    if (!hits.length) { R.innerHTML = `<p>${L("Nismo ga pronašli ni u jednoj tvojoj trgovini. Dodaj ga poveznicom sa stranice trgovine.", "We didn’t find it in any of your shops. Add it with a link from the shop’s page.")}</p>`; return; }
    R.innerHTML = `<div class="card"><div class="list">${hits.map((h, i) => `<label class="chk" style="padding:8px 0"><input type="checkbox" data-hit="${i}" ${h.match === "barcode" ? "checked" : ""}><span><b>${esc(shopBy(h.host).name)}</b>: ${esc(h.name)}<br>${priceLine({}, Object.assign({hist: []}, h))}<br><span class="small mute">${esc(FROM()[h.from] || h.from)} · ${esc(MATCH()[h.match] || "")}</span></span></label>`).join("")}</div>
     ${none.length ? `<p class="small mute">${L("Nije pronađeno u", "Not found in")}: ${none.map(esc).join(", ")}</p>` : ""}
     ${ruleForm()}<button class="btn" id="pbSave" style="margin-top:12px">${ic("bell")}${L("Prati odabrane", "Track selected")}</button></div>`;
    $("#pbSave").onclick = () => {
      const sel = [...R.querySelectorAll("[data-hit]:checked")].map(x => hits[+x.dataset.hit]); if (!sel.length) { toast("alert", L("Odaberi barem jednu ponudu", "Pick at least one offer")); return; }
      track(sel.map(h => ({p: Object.assign({id: null}, h), url: h.url, shop: shopFor(h.url).id})), {name: name || sel[0].name, barcode: j.gtin || code, rule: readRule(), g: j.gtin ? null : "n:" + name.toLowerCase().slice(0, 60)});
    };
  }
  function track(offers, o) {
    const c = cache();
    for (const off of offers) {
      const p = off.p, ex = list("pwatch", w => w.url === off.url)[0];
      save(Object.assign({}, ex || {c: "pwatch"}, {name: o.name || p.name || p.host, url: off.url, host: hostOf(off.url), shop: off.shop, tid: p.id || (ex && ex.tid) || null, barcode: o.barcode || "", g: o.g || null, food: pre.food || (ex && ex.food) || null, rule: o.rule}));
      if (p.id) c[p.id] = Object.assign({hist: [[Date.now(), p.price, p.reg, p.avail === false ? 0 : 1]]}, p);
    }
    local.set("price.cache", c);
    toast("check", L("Pratim cijenu", "Tracking the price")); closeSheet(); sync(true).then(() => refreshPrices()).catch(() => {}); if (location.hash !== "#kupnja") location.hash = "#kupnja"; else window.APP.render();
  }
}

/* ---------- jedan proizvod: povijest, pravila, brisanje ---------- */
function chart(hist, cur) {
  const h = (hist || []).filter(x => x[1] != null); if (h.length < 2) return `<p class="small mute">${L("Graf se pojavi nakon prve promjene cijene.", "The chart appears after the first price change.")}</p>`;
  const pts = h.concat([[Date.now(), h[h.length - 1][1]]]), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) * .97, y1 = Math.max(...ys) * 1.03;
  const X = t => 40 + (t - x0) / Math.max(1, x1 - x0) * 270, Y = v => 150 - (v - y0) / Math.max(.01, y1 - y0) * 130;
  const d = pts.map((p, i) => (i ? `H${X(p[0]).toFixed(1)}V` : `M${X(p[0]).toFixed(1)} `) + Y(p[1]).toFixed(1)).join(" ");
  return `<svg class="track" viewBox="0 0 320 170" role="img" aria-label="${L("Graf cijene", "Price chart")}"><path d="${d}" fill="none" stroke="var(--coral)" stroke-width="3"/>
   <text x="2" y="${Y(Math.max(...ys)) + 4}" font-size="11" fill="currentColor">${fmt(Math.max(...ys), cur)}</text><text x="2" y="${Y(Math.min(...ys)) + 4}" font-size="11" fill="currentColor">${fmt(Math.min(...ys), cur)}</text></svg>`;
}
function openWatch(id) {
  const w = get(id); if (!w) return; const it = cache()[w.tid] || {};
  const low = it.hist && it.hist.length ? Math.min(...it.hist.map(x => x[1]).filter(x => x != null)) : null;
  openSheet(w.name || w.host, `<p>${priceLine(w, it)}</p>
   <p class="small mute">${[it.anchor ? L("Sidrena cijena", "Anchor price") + ": " + fmt(it.anchor, it.cur) : "", low != null ? L("Najniža zabilježena", "Lowest recorded") + ": " + fmt(low, it.cur) : "", it.ok ? L("Provjereno", "Checked") + " " + dHR(it.ok) : "", w.barcode ? L("Barkod", "Barcode") + " " + esc(w.barcode) : ""].filter(Boolean).join(" · ")}</p>
   ${chart(it.hist, it.cur)}
   <div class="row wrapr" style="margin-top:10px"><a class="btn ghost sm" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">${ic("ext")}${L("Otvori u trgovini", "Open in the shop")}</a></div>
   ${ruleForm(w.rule)}
   <div class="row wrapr" style="margin-top:14px"><button class="btn" id="pwSave">${L("Spremi", "Save")}</button><button class="btn ghost" id="pwDel">${ic("trash")}${L("Prestani pratiti", "Stop tracking")}</button></div>`);
  $("#pwSave").onclick = () => { save(Object.assign({}, w, {rule: readRule()})); toast("check", L("Spremljeno", "Saved")); closeSheet(); };
  $("#pwDel").onclick = () => { save(Object.assign({}, w, {x: true})); closeSheet(); };
}

/* ---------- trgovine ---------- */
function openShopAdd() {
  openSheet(L("Dodaj trgovinu", "Add a shop"), `<label class="f" for="saUrl">${L("Adresa trgovine", "Shop address")}</label><input type="url" id="saUrl" inputmode="url" placeholder="${L("npr. trgovina.hr", "e.g. shop.com")}">
   <label class="f" for="saPl">${L("Službeni cjenik (neobavezno, ako ga ne nađemo sami)", "Official price list (optional, if we don’t find it ourselves)")}</label><input type="url" id="saPl" inputmode="url" placeholder="https://…/cjenik">
   <button class="btn" id="saGo" style="margin-top:12px">${ic("search")}${L("Provjeri", "Check")}</button><div id="saRes" style="margin-top:12px"></div>`);
  $("#saGo").onclick = async () => {
    const url = cleanUrl($("#saUrl").value, LOCAL), R = $("#saRes"); if (!url) { toast("alert", errTxt("url")); return; }
    R.innerHTML = `<p class="mute">${L("Provjeravam…", "Checking…")}</p>`;
    const plu = $("#saPl").value.trim() ? cleanUrl($("#saPl").value, LOCAL) : null; if ($("#saPl").value.trim() && !plu) { toast("alert", errTxt("url")); return; }
    let s; try { s = await api("/shop", {method: "POST", body: Object.assign({url}, plu ? {pricelist: plu} : {})}); } catch (e) { R.innerHTML = `<p class="mute">${esc(e.message)}</p>`; return; }
    const st = s.ok ? (s.optout ? errTxt("optout") : L("Može se pratiti po poveznici proizvoda.", "Can be tracked by product link.")) : errTxt(s.err);
    R.innerHTML = `<div class="card"><b>${esc(s.name || s.host)}</b><p class="small">${esc(st)}</p>
     ${s.platform ? `<p class="small mute">${L("Platforma", "Platform")}: ${esc(s.platform)}</p>` : ""}
     ${s.pricelist ? `<p class="small">${s.list && s.list.rows ? L(`Službeni cjenik: ${s.list.rows} proizvoda, ${s.list.barcodes} s barkodom, ${s.list.sales} na akciji. Cijene ćemo čitati iz njega jednom dnevno.`, `Official price list: ${s.list.rows} products, ${s.list.barcodes} with a barcode, ${s.list.sales} on sale. We’ll read prices from it once a day.`) : esc(errTxt(s.list && s.list.err))} <a href="${esc(s.pricelist)}" target="_blank" rel="noopener noreferrer">${L("Cjenik", "Price list")}</a></p>` : `<p class="small mute">${L("Službeni cjenik nije pronađen. Ako ga trgovina ima, zalijepi njegovu adresu gore.", "No official price list found. If the shop has one, paste its address above.")}</p>`}
     <button class="btn" id="saSave" style="margin-top:10px">${ic("plus")}${L("Dodaj", "Add")}</button></div>`;
    $("#saSave").onclick = () => { const ex = list("shop", x => x.host === s.host)[0]; save(Object.assign({}, ex || {c: "shop"}, {host: s.host, url: s.url || url, name: s.name || s.host, platform: s.platform || null, pricelist: s.pricelist || null, listRows: s.list ? s.list.rows : 0})); toast("check", L("Trgovina dodana", "Shop added")); closeSheet(); };
  };
}
function openShop(id) {
  const s = get(id); if (!s) return; const ws = list("pwatch", w => w.host === s.host);
  openSheet(s.name, `<p class="small mute">${esc(s.host)}${s.platform ? " · " + esc(s.platform) : ""}${s.pricelist ? " · " + L("službeni cjenik", "official price list") : ""}</p>
   <label class="f" for="shName">${L("Naziv", "Name")}</label><input type="text" id="shName" value="${esc(s.name)}">
   <label class="chk" style="margin-top:10px"><input type="checkbox" id="shSale" ${s.saleAll ? "checked" : ""}><span>${L("Javi mi svaku akciju na proizvodima koje pratim u ovoj trgovini", "Notify me about every sale on the products I track in this shop")}</span></label>
   <div class="row wrapr" style="margin-top:10px"><a class="btn ghost sm" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${ic("ext")}${L("Otvori trgovinu", "Open the shop")}</a><button class="btn ghost sm" id="shAdd">${ic("plus")}${L("Dodaj proizvod", "Add product")}</button></div>
   <h3 style="margin-top:14px">${L("Proizvodi", "Products")} (${ws.length})</h3><div class="list">${ws.map(w => `<div class="li">${esc(w.name)}</div>`).join("")}</div>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" id="shSave">${L("Spremi", "Save")}</button><button class="btn ghost" id="shDel">${ic("trash")}${L("Ukloni trgovinu", "Remove shop")}</button></div>`);
  $("#shAdd").onclick = () => openAdd({url: ""});
  $("#shSave").onclick = () => { save(Object.assign({}, s, {name: $("#shName").value.trim() || s.host, saleAll: $("#shSale").checked})); toast("check", L("Spremljeno", "Saved")); closeSheet(); };
  $("#shDel").onclick = async () => {
    if (ws.length && !(await confirmBox(L("Ukloniti trgovinu i prestati pratiti njezine proizvode?", "Remove the shop and stop tracking its products?"), L("Ukloni", "Remove")))) return;
    for (const w of ws) save(Object.assign({}, w, {x: true}), true); save(Object.assign({}, s, {x: true})); closeSheet();
  };
}
