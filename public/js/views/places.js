/* Mjesta za pse (#mjesta): karta (OpenStreetMap) i popis ograđenih parkova, šetnji i plaža, s ocjenom gužve u 5 razina.
   Osnovni popis: public/data/places-hr.json (tools/places-data.mjs). Mjesta i ocjene korisnika: /api/places.
   Položaj uređaja koristi se samo na uređaju (udaljenost), a pri dodavanju se šalje jedino točka koju korisnik označi. */
import { $, esc, local, plural, fmtKm, dHR } from "../core.js";
import { L, isEn, APP_NAME } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { leaflet, baseMap } from "../track-api.js";
import { COUNTRIES, TYPES, TYPE, BIZ, typeName, slug, SLOTS, BARS, slotOf, levelOf, toneOf, fromRow, near, filter, isFenced, meters, checkNew } from "../places-core.js";

const CC = "hr", STEP = 30;
const TY = () => Object.fromEntries(TYPES.map(k => [k, [typeName(k, isEn, true), typeName(k, isEn), TYPE[k][4]]]));
/* javna stranica /mjesta (HR) i /places (EN): isti prikaz bez profila, a naslov i sadržaj za tražilice piše functions/api/places-page.js */
export const PUB = /^\/(mjesta|places)(\/|$)/.test(location.pathname);
const pageUrl = p => `${location.origin}/${isEn ? "places" : "mjesta"}/m/${p.id}`;
let started = false;
const LV = () => [L("Još nije ocijenjeno", "Not rated yet"), L("Skoro prazno", "Almost empty"), L("Malo ljudi i pasa", "A few people and dogs"), L("Umjereno", "Moderate"), L("Dosta gužve", "Quite busy"), L("Jako napučeno", "Very crowded")];
const SL = () => ({m: L("Ujutro", "Morning"), d: L("Danju", "Daytime"), e: L("Navečer", "Evening")});
const HEX = {g: "#3f9a3a", o: "#ee8a1d", r: "#d63a31", "": "#7a8499"};
const F = {type: "", q: "", lv: new Set(), fenced: false}; let base = null, extra = [], stat = {}, date = "", offline = false, me = null, shown = STEP, map = null, layer = null, view = null;

/* ---------- podaci ---------- */
const key = () => { let k = local.get("plkey", ""); if (!k) { k = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join(""); local.set("plkey", k); } return k; };
const ERR = () => ({rate: L("Previše izmjena odjednom. Pokušaj kasnije.", "Too many changes at once. Try again later."), private: L("Bez poveznica, e-adresa i telefonskih brojeva, molim: ovo vide svi.", "No links, emails or phone numbers please: everyone can see this."),
  where: L("Zasad se mogu dodati samo mjesta u Hrvatskoj. Označi točku na karti.", "Only places in Croatia can be added for now. Mark the spot on the map."), name: L("Upiši naziv mjesta.", "Enter the name of the place."), city: L("Upiši grad ili naselje.", "Enter the town."), exists: L("To mjesto je već na karti.", "This place is already on the map."), phone: L("Telefonski broj nije ispravan.", "The phone number isn’t valid."), web: L("Web adresa nije ispravna.", "The web address isn’t valid."), size: L("Slika je prevelika.", "The photo is too large."), image: L("Ova datoteka nije slika koju mogu poslati.", "This file isn’t a photo that can be sent."), full: L("Za ovo mjesto zasad ima dovoljno slika.", "There are enough photos of this place for now."), gone: L("Mjesto je u međuvremenu obrisano.", "This place has since been deleted.")});
async function send(method, path, body) {
  let r; try { r = await fetch("/api/places" + path, {method, headers: {"content-type": body instanceof Blob ? "image/jpeg" : "application/json", "x-place-key": key()}, body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined}); }
  catch (e) { throw new Error(L("Nema veze s internetom. Pokušaj ponovno kasnije.", "No internet connection. Try again later.")); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(ERR()[j.error] || L("Nije uspjelo. Pokušaj ponovno.", "That didn’t work. Please try again.")), {code: j.error, id: j.id}); return j;
}
async function load(fresh) {
  if (!base) { const j = await fetch(`/data/places-${CC}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); base = j.list.map(fromRow); date = j.date; }
  try { const r = await fetch("/api/places?cc=" + CC, {cache: fresh ? "reload" : "default"}); if (!r.ok) throw new Error(r.status); const j = await r.json(); extra = j.places.map(p => Object.assign({src: "user", hr: p.note, en: p.note, url: ""}, p)); stat = j.stat; offline = false; }
  catch (e) { offline = true; }
}
const all = () => (base || []).concat(extra), byId = id => all().find(p => p.id === id);
const nameOf = p => p.name || TY()[p.type][1];
const dist = p => me ? meters(me[0], me[1], p.lat, p.lon) : 0;
function found() { const r = filter(all(), F, stat); return me ? r.sort((a, b) => dist(a) - dist(b)) : r.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || a.city.localeCompare(b.city, "hr") || nameOf(a).localeCompare(nameOf(b), "hr")); }

/* ---------- prikaz ---------- */
/* crtice: 1 i 2 zelene, 3 i 4 narančaste, 5. crvena; razina se uvijek i napiše ili pročita čitaču */
const bars = (l, txt) => `<span class="plb" role="img" aria-label="${esc(L("Gužva", "Crowding") + ": " + LV()[l])}">${BARS.map((c, i) => `<i class="${i < l ? c : ""}"></i>`).join("")}</span>${txt ? ` <span class="small">${LV()[l]}</span>` : ""}`;
const fenceTag = p => { if (p.type !== "park") return ""; const f = isFenced(p, stat[p.id]); return f === 1 ? `<span class="tag b">${L("Ograđeno", "Fenced")}</span>` : f === 0 ? `<span class="tag">${L("Nije ograđeno", "Not fenced")}</span>` : `<span class="tag">${L("Ograda nije provjerena", "Fence not checked")}</span>`; };
const row = p => `<button data-place="${esc(p.id)}">${ic(TY()[p.type][2])}<span class="grow"><span translate="no">${esc(nameOf(p))}</span><br><span class="small mute"><span translate="no">${esc(p.city)}</span>${me ? " · " + fmtKm(dist(p)) : ""}${p.src === "user" && !p.ok ? " · " + L("dodao korisnik", "added by a user") : ""}</span>${p.type === "park" && isFenced(p, stat[p.id]) !== null ? "<br>" + fenceTag(p) : ""}</span>${bars(levelOf(stat[p.id]))}</button>`;

export function vMjesta() {
  const T = TY(), chip = (a, v, on, txt) => `<button class="chip" ${a}="${v}" aria-pressed="${!!on}">${txt}</button>`;
  return `<section class="sec"><div class="wrap"><div class="row wrapr"><h1>${L("Mjesta za pse", "Dog places")}</h1><span class="sp"><button class="btn" id="plAdd">${ic("plus")}${L("Dodaj mjesto", "Add a place")}</button></span></div>
  <p class="mute" style="max-width:680px">${L("Parkovi za pse, šetnje, plaže, veterinari, trgovine i druga mjesta u Hrvatskoj. Odaberi koliko gužve odgovara tvom psu, a nakon posjeta ocijeni kako je bilo.", "Dog parks, walks, beaches, vets, shops and other places in Croatia. Choose how busy a place suits your dog, and rate it after your visit.")}</p>
  ${PUB ? `<p class="small">${L("Kartu pokreće", "This map is powered by")} <a href="/"><b>${APP_NAME}</b></a>${L(", besplatna aplikacija za trening, šetnje i brigu o psu.", ", a free app for training, walking and caring for your dog.")}</p>` : ""}
  <div class="row wrapr plq"><input type="search" id="plQ" value="${esc(F.q)}" placeholder="${L("Grad ili naziv", "Town or name")}" aria-label="${L("Traži grad ili naziv mjesta", "Search by town or place name")}" autocomplete="off"><button class="btn ghost" id="plMe">${ic("pin")}${L("Blizu mene", "Near me")}</button></div>
  <div class="chips catrow" style="margin-top:12px" id="plT">${chip("data-plt", "", !F.type, L("Sve", "All"))}${TYPES.map(k => chip("data-plt", k, F.type === k, T[k][0])).join("")}${chip("data-plf", "1", F.fenced, L("Samo ograđeno", "Fenced only"))}</div>
  <p class="small" style="margin:14px 0 6px"><b>${L("Gužva (ljudi i psi)", "Crowding (people and dogs)")}</b> <span class="mute">${L("možeš odabrati više razina", "you can choose several levels")}</span></p>
  <div class="chips catrow" id="plL">${[1, 2, 3, 4, 5, 0].map(l => chip("data-pll", l, F.lv.has(l), l ? bars(l, true) : LV()[0])).join("")}</div>
  <div id="plMap" class="trkmap plmap" role="region" aria-label="${L("Karta mjesta za pse", "Map of dog places")}"></div>
  <div id="plOut" aria-live="polite"><p class="mute">${L("Učitavam…", "Loading…")}</p></div>
  <p class="small mute" id="plSrc" style="margin-top:18px"></p><button class="btn ghost sm" id="plForget">${ic("trash")}${L("Obriši moje ocjene i slike s poslužitelja", "Delete my ratings and photos from the server")}</button></div></section>`;
}
function draw(fit) {
  const box = $("#plOut"); if (!box || !base) return; const r = found(), unrated = r.every(p => !levelOf(stat[p.id]));
  box.innerHTML = `${offline ? `<p class="small mute">${L("Ocjene i mjesta korisnika trenutno nisu dostupni.", "Ratings and places from users aren’t available right now.")}</p>` : ""}<p class="small mute" id="plN">${r.length} ${plural(r.length, L("mjesto", "place"), L("mjesta", "places"), L("mjesta", "places"))}</p>
   ${r.length ? `<div class="list">${r.slice(0, shown).map(row).join("")}</div>${r.length > shown ? `<button class="btn ghost" id="plMore" style="margin-top:12px">${L("Prikaži još", "Show more")}</button>` : ""}`
    : `<div class="card"><b>${L("Nema mjesta za ovaj odabir.", "No places match this choice.")}</b><p class="small mute">${F.lv.size && !F.lv.has(0) ? L("Većina mjesta još nema ocjenu gužve. Uključi i „Još nije ocijenjeno”.", "Most places don’t have a crowding rating yet. Turn on “Not rated yet” too.") : L("Ako znaš neko, dodaj ga da ga nađu i drugi.", "If you know one, add it so others can find it too.")}</p></div>`}`;
  if (unrated && r.length) $("#plN").insertAdjacentHTML("afterend", `<p class="small">${L("Gužvu ocjenjuju korisnici, a ova mjesta još nitko nije ocijenio. Otvori mjesto koje poznaješ i dodaj prvu ocjenu.", "Crowding is rated by users, and nobody has rated these places yet. Open a place you know and add the first rating.")}</p>`);
  if ($("#plMore")) $("#plMore").onclick = () => { shown += STEP; draw(); };
  $("#plSrc").innerHTML = `${L("Podaci o mjestima", "Place data")}: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>${base.some(p => p.src === "zg") ? `, <a href="https://data.zagreb.hr/" target="_blank" rel="noopener">${L("Grad Zagreb", "City of Zagreb")}</a>` : ""} ${L("i korisnici aplikacije", "and app users")}${date ? ` (${dHR(date)})` : ""}. ${L("Pravila se mijenjaju: provjeri oznake na ulazu.", "Rules change: check the signs at the entrance.")}`;
  pins(r, fit);
}
function pins(r, fit) {
  if (!map) return; const LF = window.L; if (layer) layer.remove(); layer = LF.layerGroup().addTo(map); const rend = r.length > 300 ? {renderer: map._plc || (map._plc = LF.canvas({padding: .3}))} : {};
  const rad = map.getZoom() < 9 ? 5 : 9; layer.rad = rad;
  for (const p of r) LF.circleMarker([p.lat, p.lon], {...rend, radius: rad, weight: 2, color: "#fff", fillColor: HEX[toneOf(levelOf(stat[p.id]))], fillOpacity: .95}).bindTooltip(`${esc(nameOf(p))}<br>${LV()[levelOf(stat[p.id])]}`).on("click", () => openPlace(p.id)).addTo(layer);
  if (me) LF.circleMarker(me, {radius: 7, weight: 3, color: "#fff", fillColor: "#2f6fed", fillOpacity: 1, interactive: false}).addTo(layer);
  if (!fit) return;
  if (me && !F.q) map.setView(me, 13, {animate: false}); else if (r.length && (F.q || F.type || F.fenced || F.lv.size)) map.fitBounds(r.map(p => [p.lat, p.lon]), {padding: [36, 36], maxZoom: 15, animate: false}); else whole(map);
}
const whole = m => { const b = COUNTRIES[CC].box; m.fitBounds([[b[0], b[1]], [b[2], b[3]]], {animate: false}); };
export function bindMjesta() {
  if (map) { try { map.remove(); } catch (e) {} map = layer = null; }
  const press = () => { document.querySelectorAll("[data-plt]").forEach(b => b.setAttribute("aria-pressed", String(F.type === b.dataset.plt))); document.querySelectorAll("[data-pll]").forEach(b => b.setAttribute("aria-pressed", String(F.lv.has(+b.dataset.pll)))); $("[data-plf]").setAttribute("aria-pressed", String(F.fenced)); shown = STEP; draw(true); };
  document.querySelectorAll("[data-plt]").forEach(b => b.onclick = () => { F.type = b.dataset.plt; press(); });
  document.querySelectorAll("[data-pll]").forEach(b => b.onclick = () => { const l = +b.dataset.pll; F.lv.has(l) ? F.lv.delete(l) : F.lv.add(l); press(); });
  $("[data-plf]").onclick = () => { F.fenced = !F.fenced; press(); };
  let tm; $("#plQ").oninput = e => { clearTimeout(tm); tm = setTimeout(() => { F.q = e.target.value; shown = STEP; draw(true); }, 200); };
  $("#plMe").onclick = () => locate(p => { me = p; shown = STEP; draw(true); });
  $("#plAdd").onclick = () => addSheet();
  $("#plForget").hidden = !local.get("plkey", "");
  $("#plForget").onclick = async () => { if (!await confirmBox(L("Obrisati sve ocjene i slike poslane s ovog uređaja? Mjesta koja si dodao ostaju na karti, ali ih više nećeš moći obrisati.", "Delete all ratings and photos sent from this device? Places you added stay on the map, but you won’t be able to delete them any more."), L("Obriši", "Delete"))) return;
    try { await send("POST", "/forget"); ["plkey", "plv", "plmine"].forEach(k => localStorage.removeItem("sapa." + k)); await load(true); draw(); if ($("#plForget")) $("#plForget").hidden = true; toast("check", L("Obrisano", "Deleted")); } catch (e) { toast("alert", e.message); } };
  $("#plOut").onclick = e => { const b = e.target.closest("[data-place]"); if (b) openPlace(b.dataset.place); };
  /* /mjesta/<grad> i /mjesta/m/<id>: odabir iz adrese, samo pri prvom prikazu */
  const first = () => { if (!PUB || started) return; started = true; const [, , a, b] = decodeURIComponent(location.pathname).split("/"); if (a === "m" && byId(b)) { const p = byId(b); view = [[p.lat, p.lon], 15]; setTimeout(() => openPlace(b), 60); } else if (a) { const p = all().find(x => slug(x.city) === a); if (p) { F.q = p.city; $("#plQ").value = p.city; } } };
  const data = load().then(() => { first(); draw(!view); }).catch(() => { if ($("#plOut")) $("#plOut").innerHTML = `<p class="mute">${L("Popis se nije učitao. Provjeri vezu s internetom.", "The list didn’t load. Check your internet connection.")}</p>`; });
  leaflet().then(async LF => { const el = $("#plMap"); if (!el || el._leaflet_id) return; const c = COUNTRIES[CC];
    map = baseMap(LF, el, view ? view[0] : c.center, view ? view[1] : c.zoom); map.on("zoomend", () => { if (layer) { const x = map.getZoom() < 9 ? 5 : 9; if (x !== layer.rad) { layer.rad = x; layer.eachLayer(k => k.options.interactive !== false && k.setRadius(x)); } } }); map.on("moveend", () => { const x = map.getCenter(); view = [[x.lat, x.lng], map.getZoom()]; });
    const keep = view; await data; if (view && view !== keep && map) map.setView(view[0], view[1], {animate: false}); if (map) { map.invalidateSize(); draw(!keep && !(PUB && view)); } }).catch(e => { const el = $("#plMap"); if (el) el.innerHTML = `<p class="mute" style="padding:18px">${esc(e.message)}</p>`; });
}
function locate(cb) {
  if (!("geolocation" in navigator)) return toast("alert", L("Ovaj uređaj ne daje lokaciju", "This device doesn’t provide a location"));
  navigator.geolocation.getCurrentPosition(p => cb([p.coords.latitude, p.coords.longitude]), () => toast("alert", L("Lokacija nije dostupna. Provjeri dopuštenje u pregledniku.", "Location isn’t available. Check the permission in your browser.")), {enableHighAccuracy: true, timeout: 12000, maximumAge: 60000});
}

/* ---------- jedno mjesto ---------- */
const SRC = p => p.src === "user" ? (p.ok ? L("Dodao korisnik, provjereno", "Added by a user, checked") : L("Dodao korisnik, još nije provjereno", "Added by a user, not checked yet")) : p.src === "zg" ? L("Popis Grada Zagreba", "City of Zagreb list") : "OpenStreetMap";
export async function openPlace(id) {
  if (!base) await load().catch(() => {}); const p = byId(id); if (!p) return; const s = stat[id] || {n: 0, s: {}, f: [0, 0], gone: 0}, l = levelOf(s), mv = (local.get("plv", {})[id]) || {}, now = slotOf(new Date().getHours()), note = isEn ? p.en || p.hr : p.hr; let slot = now;
  openSheet(nameOf(p), `<h2 translate="no">${esc(nameOf(p))}</h2><p class="mute"><span translate="no">${esc(p.city)}</span> · ${TY()[p.type][1]} ${fenceTag(p)}</p>
   <div class="card"><div class="row wrapr"><b>${L("Gužva", "Crowding")}</b>${bars(l, true)}</div>${s.n ? `<p class="small mute" style="margin:8px 0 0">${s.n} ${plural(s.n, L("ocjena korisnika", "user rating"), L("ocjene korisnika", "user ratings"), L("ocjena korisnika", "user ratings"))} ${L("u zadnjih godinu dana", "in the last year")}</p><div class="plsl">${SLOTS.filter(k => s.s[k]).map(k => `<span class="small">${SL()[k]} ${bars(levelOf({a: s.s[k][0], n: 1}))}</span>`).join("")}</div>` : ""}</div>
   ${(s.ph || []).length ? `<div class="plph">${s.ph.map(x => `<a href="/api/places/photo/${esc(x)}" target="_blank" rel="noopener"><img src="/api/places/photo/${esc(x)}" loading="lazy" alt="${esc(nameOf(p))}"></a>`).join("")}</div>` : ""}
   ${note ? `<p ${p.src === "user" ? 'translate="no"' : ""}>${esc(note)}</p>` : ""}
   ${p.addr || p.phone || p.web ? `<p class="small">${[p.addr && `${ic("pin")} <span translate="no">${esc(p.addr)}</span>`, p.phone && `${ic("phone")} <a href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}" translate="no">${esc(p.phone)}</a>`, /^https?:\/\//i.test(p.web || "") && `${ic("ext")} <a href="${esc(p.web)}" target="_blank" rel="noopener nofollow ugc" translate="no">${esc(p.web.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "").slice(0, 40))}</a>`].filter(Boolean).join("<br>")}</p>` : ""}
   <div class="row wrapr" style="margin-top:12px"><a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}" target="_blank" rel="noopener">${ic("pin")}${L("Upute do mjesta", "Directions")}</a><a class="btn ghost" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}" target="_blank" rel="noopener">${ic("map")}OpenStreetMap</a><button class="btn ghost" id="plShare">${ic("share")}${L("Podijeli", "Share")}</button></div>
   <h3 style="margin-top:20px">${L("Kakva je bila gužva?", "How busy was it?")}</h3><div class="chips" id="plS">${SLOTS.map(k => `<button class="chip" data-pls="${k}" aria-pressed="${k === now}">${SL()[k]}</button>`).join("")}</div>
   <div class="plvote" id="plV">${[1, 2, 3, 4, 5].map(i => `<button data-plv="${i}" aria-pressed="false">${bars(i)}<span>${LV()[i]}</span></button>`).join("")}</div>
   ${p.type === "park" ? `<h3 style="margin-top:20px">${L("Je li park ograđen?", "Is the park fenced?")}</h3><div class="row"><button class="btn ghost" data-plfence="1">${L("Da", "Yes")}</button><button class="btn ghost" data-plfence="0">${L("Ne", "No")}</button></div>` : ""}
   <h3 style="margin-top:20px">${L("Slike", "Photos")}</h3><p class="small mute">${L("Dodaj svoju sliku mjesta. Javna je tek kad je pregledamo. Bez lica drugih ljudi i registracija.", "Add your own photo of the place. It’s public only after we review it. No other people’s faces or number plates, please.")}</p><label class="btn ghost" id="plPhL">${ic("camera")}${L("Dodaj sliku", "Add a photo")}<input type="file" id="plPh" accept="image/*" hidden></label>
   <p class="small mute" style="margin-top:18px">${L("Izvor", "Source")}: ${SRC(p)}${p.url ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener">${L("pravila i podaci", "rules and details")}</a>` : ""}. ${L("Ocjene se šalju bez imena i bez tvoje lokacije.", "Ratings are sent without your name or location.")}</p>
   <div class="row wrapr">${(local.get("plmine", [])).includes(id) ? `<button class="btn ghost sm" id="plDel">${ic("trash")}${L("Obriši moje mjesto", "Delete my place")}</button>` : `<button class="btn ghost sm" id="plGone">${ic("alert")}${L("Mjesto ne postoji ili je krivo", "This place is gone or wrong")}</button>`}</div>`);
  const mark = () => { document.querySelectorAll("[data-pls]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pls === slot))); document.querySelectorAll("[data-plv]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.plv === mv[slot]))); }; mark();
  document.querySelectorAll("[data-pls]").forEach(b => b.onclick = () => { slot = b.dataset.pls; mark(); });
  const act = async (fn, msg) => { try { await fn(); toast("check", msg); await load(true); draw(); return true; } catch (e) { toast("alert", e.message); return false; } };
  const thanks = L("Hvala! Pomaže i drugima.", "Thank you! This helps others too.");
  document.querySelectorAll("[data-plv]").forEach(b => b.onclick = async () => { const lv = +b.dataset.plv, k = slot; if (!await act(() => send("PUT", `/${id}/vote`, {level: lv, slot: k}), thanks)) return; const m = local.get("plv", {}); m[id] = Object.assign({}, m[id], {[k]: lv}); local.set("plv", m); if ($("#plV")) openPlace(id); });
  document.querySelectorAll("[data-plfence]").forEach(b => b.onclick = async () => { if (await act(() => send("PUT", `/${id}/fence`, {v: b.dataset.plfence === "1"}), thanks) && $("#plV")) openPlace(id); });
  $("#plShare").onclick = async () => { const u = pageUrl(p); try { if (navigator.share) return await navigator.share({title: nameOf(p), url: u}); await navigator.clipboard.writeText(u); toast("check", L("Poveznica kopirana", "Link copied")); } catch (e) { if (e.name !== "AbortError") toast("alert", u); } };
  $("#plPh").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const b = await shrink(f); if (!b) return toast("alert", ERR().image); toast("camera", L("Šaljem sliku…", "Sending the photo…")); act(() => send("POST", `/${id}/photo`, b), L("Hvala! Slika će biti javna nakon pregleda.", "Thank you! The photo will be public after review.")); };
  if ($("#plGone")) $("#plGone").onclick = async () => { if (await confirmBox(L("Prijaviti da mjesto ne postoji ili je krivo označeno?", "Report that this place is gone or marked wrongly?"), L("Prijavi", "Report"))) act(() => send("PUT", `/${id}/gone`, {v: true}), thanks); };
  if ($("#plDel")) $("#plDel").onclick = async () => { if (!await confirmBox(L("Obrisati mjesto s karte za sve korisnike?", "Delete this place from the map for all users?"), L("Obriši", "Delete"))) return; if (await act(() => send("DELETE", "/" + id), L("Obrisano", "Deleted"))) { local.set("plmine", local.get("plmine", []).filter(x => x !== id)); closeSheet(); } };
}

/* smanjena slika bez metapodataka (crta se iznova, pa nema EXIF lokacije) */
async function shrink(file) {
  try { const im = await createImageBitmap(file); for (const [max, q] of [[1400, .8], [1100, .7], [800, .6]]) { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg", q)); if (b && b.size < 390000) return b; } } catch (e) {} return null;
}
/* ---------- novo mjesto ---------- */
function addSheet() {
  let at = null, m = null, pin = null, fenced = null, level = 0;
  openSheet(L("Novo mjesto", "New place"), `<form id="plF"><p>${L("Dodirni kartu točno na mjestu. Približi je da točka bude precizna.", "Tap the map exactly at the spot. Zoom in to be precise.")}</p>
   <div id="plPick" class="trkmap plmap" role="region" aria-label="${L("Karta za označavanje mjesta", "Map for marking the place")}"></div>
   <div class="row wrapr" style="margin-top:10px"><button type="button" class="btn ghost sm" id="plHere">${ic("pin")}${L("Ovdje sam", "I’m here")}</button><a class="btn ghost sm" id="plG" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(L("park za pse", "dog park"))}" target="_blank" rel="noopener">${ic("search")}${L("Potraži na Google Mapsu", "Look it up on Google Maps")}</a><span class="small mute" id="plAt">${L("Točka još nije označena", "No spot marked yet")}</span></div>
   <label class="f" for="plTy">${L("Vrsta", "Type")}</label><select id="plTy">${TYPES.map(k => `<option value="${k}">${TY()[k][1]}</option>`).join("")}</select>
   <label class="f" for="plNa">${L("Naziv", "Name")}</label><input type="text" id="plNa" maxlength="60" required placeholder="${L("npr. Park za pse uz rijeku", "e.g. Dog park by the river")}">
   <label class="f" for="plCi">${L("Grad ili naselje", "Town")}</label><input type="text" id="plCi" maxlength="40" required>
   <div id="plFeW"><p class="f" style="font-weight:800;margin:14px 0 6px">${L("Je li park ograđen?", "Is the park fenced?")}</p><div class="chips">${[["1", L("Da", "Yes")], ["0", L("Ne", "No")], ["", L("Ne znam", "I don’t know")]].map(([v, x]) => `<button type="button" class="chip" data-plnf="${v}" aria-pressed="${v === ""}">${x}</button>`).join("")}</div></div>
   <p style="font-weight:800;margin:14px 0 6px">${L("Kakva je obično gužva? (po želji)", "How busy is it usually? (optional)")}</p><div class="plvote">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-plnl="${i}" aria-pressed="false">${bars(i)}<span>${LV()[i]}</span></button>`).join("")}</div>
   <div id="plBiz" hidden><label class="f" for="plPhone">${L("Telefon (po želji)", "Phone (optional)")}</label><input type="tel" id="plPhone" maxlength="30"><label class="f" for="plWeb">${L("Web stranica (po želji)", "Website (optional)")}</label><input type="text" inputmode="url" id="plWeb" maxlength="120"></div>
   <label class="f" for="plNo">${L("Opis (po želji)", "Description (optional)")}</label><textarea id="plNo" maxlength="500" rows="3" placeholder="${L("npr. ima vode i hlada, dvoja vrata, podloga je šljunak", "e.g. water and shade, double gate, gravel surface")}"></textarea>
   <p class="small mute">${L("Mjesto odmah vide svi. Slike dodaješ nakon toga, u prikazu mjesta. Ne upisuj osobne podatke ni kućnu adresu.", "Everyone can see the place right away. You can add photos afterwards, on the place’s page. Don’t enter personal details or a home address.")}</p>
   <button class="btn" type="submit" id="plSend">${ic("check")}${L("Dodaj na kartu", "Add to the map")}</button></form>`, {onClose: () => { if (m) { try { m.remove(); } catch (e) {} m = null; } }});
  const put = (p, zoom) => { at = p; $("#plAt").textContent = L("Točka je označena", "Spot marked"); if (!m) return; if (pin) pin.setLatLng(p); else pin = window.L.circleMarker(p, {radius: 11, weight: 3, color: "#fff", fillColor: "#ff684f", fillOpacity: 1}).addTo(m); if (zoom) m.setView(p, 17, {animate: false}); };
  leaflet().then(LF => { const el = $("#plPick"); if (!el) return; m = baseMap(LF, el, view ? view[0] : COUNTRIES[CC].center, view ? view[1] : COUNTRIES[CC].zoom); m.on("click", e => put([e.latlng.lat, e.latlng.lng])); if (at) put(at, true); setTimeout(() => m && m.invalidateSize(), 250); }).catch(e => toast("alert", e.message));
  $("#plHere").onclick = () => locate(p => { if ($("#plAt")) put(p, true); });
  $("#plTy").onchange = e => { $("#plFeW").hidden = e.target.value !== "park"; $("#plBiz").hidden = !BIZ.includes(e.target.value); };
  $("#plCi").oninput = e => { $("#plG").href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(L("park za pse", "dog park") + " " + e.target.value.trim()); };
  document.querySelectorAll("[data-plnf]").forEach(b => b.onclick = () => { fenced = b.dataset.plnf === "" ? null : +b.dataset.plnf; document.querySelectorAll("[data-plnf]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); });
  document.querySelectorAll("[data-plnl]").forEach(b => b.onclick = () => { level = level === +b.dataset.plnl ? 0 : +b.dataset.plnl; document.querySelectorAll("[data-plnl]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.plnl === level))); });
  $("#plF").onsubmit = async e => { e.preventDefault(); const type = $("#plTy").value, c = checkNew({type, name: $("#plNa").value, city: $("#plCi").value, note: $("#plNo").value, phone: $("#plPhone").value, web: $("#plWeb").value, lat: at && at[0], lon: at && at[1], fenced: type === "park" ? fenced : null});
    if (!c.ok) return toast("alert", ERR()[c.error] || c.error); const dup = near(all(), c.place); if (dup) { toast("alert", ERR().exists); return openPlace(dup.id); }
    const btn = $("#plSend"); btn.disabled = true;
    try { const r = await send("POST", "", c.place); local.set("plmine", local.get("plmine", []).concat(r.id)); if (level) await send("PUT", `/${r.id}/vote`, {level, slot: slotOf(new Date().getHours())}).catch(() => {}); await load(true); toast("check", L("Dodano na kartu. Hvala!", "Added to the map. Thank you!")); view = [at, 15]; closeSheet(); }
    catch (x) { btn.disabled = false; toast("alert", x.message); if (x.code === "exists" && x.id && byId(x.id)) openPlace(x.id); } };
}
