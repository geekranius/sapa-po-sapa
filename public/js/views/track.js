/* Praćenje psa: karta uživo, povijest kretanja, zone (geofence), obavijesti, uređaji i način „pas se izgubio”.
   Uređaji: Meshtastic (automatsko postavljanje), Google Find Hub (FindHub Guard / GoogleFindMyTools), PawTrack, Traccar/OsmAnd, mobitel. */
import { $, esc, list, get, save, remove, dog, dogs, setDog, uid, dHR, hm, DAY, local } from "../core.js";
import { ic, toast, openSheet, closeSheet, sheetOpen, confirmBox } from "../ui.js";
import { L, isEn, LOCALE, breedName } from "../i18n.js";
import { api, osmandUrl, osmandBase, leaflet, baseMap, pawIcon, drawFence, pushSupported, pushState, pushSubscribe, pushUnsubscribe } from "../track-api.js";
import { evalFences, analyse, simplify, dist, validFence } from "../track-core.js";
import { tgCfg } from "../share.js";
import { fhOkUrl, fhIsHub, fhParse, fhMatch } from "../findhub.js";

const KINDS = {
  mesh: ["radar", "Meshtastic", L("LoRa ogrlica: radi bez SIM kartice, i do nekoliko kilometara preko postojeće Meshtastic mreže", "LoRa collar: works without a SIM card, up to several kilometres over the existing Meshtastic network")],
  findhub: ["pin", "Google Find Hub", L("Google oznaka na ogrlici: lokaciju vidiš u Find Hubu, a kad pas nestane, njegovu poveznicu dijeliš ukućanima i pomagačima", "A Google tag on the collar: you see its location in Find Hub, and if the dog goes missing you share its link with your household and helpers")],
  pawtrack: ["wifi", "PawTrack", L("Tvoj PawTrack poslužitelj prosljeđuje svaku poziciju ljubimca", "Your PawTrack server forwards every pet position")],
  traccar: ["map", "Traccar / OsmAnd", L("GPS tragač ili aplikacija koja šalje OsmAnd protokolom (npr. Traccar Client na starom mobitelu)", "A GPS tracker or app that sends via the OsmAnd protocol (e.g. Traccar Client on an old phone)")],
  phone: ["walk", L("Ovaj mobitel", "This phone"), L("Lokacija ovog mobitela dok je aplikacija otvorena (npr. tko vodi psa)", "This phone’s location while the app is open (e.g. whoever walks the dog)")]
};
const trackers = d => list("tracker", r => r.dog === (d || dog()).id).sort((a, b) => (a.created || 0) - (b.created || 0));
/* Google Find Hub nema javni API: aplikacija otvara Find Hub i čuva poveznicu „Podijeli lokaciju predmeta” (vrijedi 7 dana) za potragu */
const FH_DAYS = 7, FH_WEB = "https://www.google.com/android/find";
const fhOpen = () => /Android/i.test(navigator.userAgent) ? "intent://www.google.com/android/find#Intent;scheme=https;package=com.google.android.apps.adm;S.browser_fallback_url=" + encodeURIComponent(FH_WEB) + ";end" : FH_WEB;
const fhTtl = r => r && r.fhKind === "own" ? DAY : FH_DAYS * DAY;
const fhLeft = r => r && r.fhLink && r.fhAt ? Math.max(0, r.fhAt + fhTtl(r) - Date.now()) : 0;
const fhDays = r => Math.ceil(fhLeft(r) / DAY);
const fhLeftTxt = r => r.fhKind === "own" ? (h => L(`vrijedi još ${h} h`, `valid for another ${h} h`))(Math.max(1, Math.ceil(fhLeft(r) / 3600e3))) : L(`vrijedi još ${fhDays(r)} ${fhDays(r) === 1 ? "dan" : "dana"}`, `valid for ${fhDays(r)} more ${fhDays(r) === 1 ? "day" : "days"}`);
const fmtD = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", isEn ? "." : ",") + " km" : Math.round(m) + " m";
const ago = t => { if (!t) return "–"; const s = Math.max(0, (Date.now() - t) / 1000); if (s < 60) return L("upravo", "just now"); if (s < 3600) return L(`prije ${Math.round(s / 60)} min`, `${Math.round(s / 60)} min ago`); if (s < 86400) return L(`prije ${Math.round(s / 3600)} h`, `${Math.round(s / 3600)} h ago`); const d = Math.round(s / 86400); return L(`prije ${d} ${d === 1 ? "dan" : "dana"}`, `${d} ${d === 1 ? "day" : "days"} ago`); };
const when = t => new Date(t).toLocaleString(LOCALE, {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
let tab = local.get("trkTab", "live"), map = null, layers = [], poll = null, info = {}, meshDock = null, phoneWatch = null, histPts = [], replay = null;
let bridgeInfo = null, bridgePoll = null;

/* ---------- ekran ---------- */
export function vPracenje() {
  const d = dog(), T = trackers(d);
  const head = `<div class="row wrapr"><h1 style="margin:0">${L("Praćenje", "Tracking")}</h1>${T.length ? `<button class="btn sm sp" id="lostBtn" style="background:#e5484d;color:#fff">${ic("alert")}${L("Pas se izgubio", "Dog is lost")}</button>` : ""}</div>`;
  if (!T.length) return `<section class="sec"><div class="wrap" style="max-width:900px">${head}
    <p class="mute" style="margin-top:14px">${L(`Dodaj uređaj za praćenje za psa ${esc(d.name)}: vidjet ćeš ga na karti uživo, povijest kretanja, a obavijest stiže kad izađe iz sigurne zone ili uđe u zabranjenu.`, `Add a tracking device for ${esc(d.name)}: you'll see them live on the map with their movement history, and get a notification when they leave a safe zone or enter a no-go zone.`)}</p>
    <div class="list card w" style="margin-top:14px">${Object.entries(KINDS).map(([k, v]) => `<button data-addkind="${k}">${ic(v[0])}<span><b>${esc(v[1])}</b><br><span class="small mute">${esc(v[2])}</span></span>${ic("next", "sp")}</button>`).join("")}</div>
    <div id="fhCard" style="margin-top:14px">${fhCardHtml()}</div>
    ${honest()}</div></section>`;
  const segs = [["live", L("Uživo", "Live")], ["hist", L("Povijest", "History")], ["zones", L("Zone", "Zones")], ["alerts", L("Obavijesti", "Alerts")], ["dev", L("Uređaji", "Devices")]];
  return `<section class="sec"><div class="wrap" style="max-width:980px">${head}
    ${bridgeRec() ? `<div id="fhCard" style="margin-top:12px">${fhCardHtml()}</div>` : ""}
    <div class="card w trkmapw" style="margin-top:12px;padding:0;overflow:hidden"><div id="trkMap" class="trkmap" role="region" aria-label="${L("Karta", "Map")}"></div></div>
    <div id="trkCards" class="trkcards">${T.map(trkCard).join("")}</div>
    <div class="seg" role="group" aria-label="${L("Praćenje", "Tracking")}" style="margin-top:12px">${segs.map(s => `<button data-ttab="${s[0]}" aria-pressed="${tab === s[0]}">${s[1]}</button>`).join("")}</div>
    <div id="trkPane" style="margin-top:12px"></div></div></section>`;
}
function honest() {
  return `<details class="card w" style="margin-top:14px"><summary><b>${L("Što možeš očekivati", "What to expect")}</b></summary><ul class="small">
    <li>${L("<b>Meshtastic</b>: ogrlica šalje lokaciju svakih 1–15 minuta (ovisno o profilu baterije) preko LoRa mreže. Uživo preko tvog Meshtastic uređaja radi dok je aplikacija otvorena; obavijesti i povijest rade stalno ako tvoj uređaj ili neki Meshtastic gateway prosljeđuje lokacije.", "<b>Meshtastic</b>: the collar sends its location every 1–15 minutes (depending on the battery profile) over the LoRa network. Live via your Meshtastic device works while the app is open; alerts and history work all the time if your device or a Meshtastic gateway forwards the locations.")}</li>
    <li>${L("<b>Google Find Hub</b>: Google nema javni API, pa lokaciju oznake vidiš u aplikaciji Find Hub (lokacija stiže kad je oznaka blizu nečijeg Android mobitela, s kašnjenjem). Kad pas nestane, Find Hub napravi poveznicu koja vrijedi 7 dana, a Paw to Paw je dijeli ukućanima i pomagačima. Za prikaz na ovoj karti treba dodatni program (FindHub Guard).", "<b>Google Find Hub</b>: Google has no public API, so you see the tag’s location in the Find Hub app (it updates when the tag is near someone’s Android phone, with a delay). If the dog goes missing, Find Hub creates a link valid for 7 days, and Paw to Paw shares it with your household and helpers. Showing it on this map needs an additional app (FindHub Guard).")}</li>
    <li>${L("<b>Zone i obavijesti</b> računaju se na poslužitelju čim lokacija stigne, uz toleranciju za nepreciznost GPS-a (nema lažnih uzbuna na rubu zone).", "<b>Zones and alerts</b> are calculated on the server as soon as a location arrives, with a tolerance for GPS inaccuracy (no false alarms at the zone edge).")}</li>
    <li>${L("Lokacije se na poslužitelju čuvaju 30 dana. Pristup imaju samo ukućani (tajni ključ uređaja je u vašem Google Driveu).", "Locations are kept on the server for 30 days. Only your household has access (the device’s secret key is in your Google Drive).")}</li></ul></details>`;
}
function trkCard(r) {
  const i = info[r.id] || {}, last = i.last, k = KINDS[r.kind] || KINDS.traccar, old = last && Date.now() - last.t > 3600e3;
  return `<button class="card w trkcard" data-trk="${r.id}"><span class="trkic">${ic(k[0])}</span><span class="grow"><b>${esc(r.name)}</b><br><span class="small mute">${esc(k[1])}${i.err ? " · " + esc(i.err) : ""}</span></span>
    <span class="trkstat"><span class="tag ${!last ? (r.kind === "findhub" && fhLeft(r) ? "b" : "") : old ? "c" : "b"}">${last ? ago(last.t) : r.kind === "findhub" ? (fhLeft(r) ? L("poveznica dijeljena", "link shared") : L("u Find Hubu", "in Find Hub")) : L("još nema lokacije", "no location yet")}</span>${last && last.batt != null ? `<span class="small">${ic("battery")}${Math.round(last.batt)} %</span>` : ""}${last && last.acc ? `<span class="small mute">±${Math.round(last.acc)} m</span>` : ""}</span></button>`;
}

export function bindPracenje() {
  const d = dog(), T = trackers(d);
  stopAll(); window.addEventListener("hashchange", stopAll, {once: true});
  bindFhBridge();
  document.querySelectorAll("[data-addkind]").forEach(b => b.onclick = () => addDevice(b.dataset.addkind));
  if (!T.length) return;
  $("#lostBtn").onclick = lostMode;
  document.querySelectorAll("[data-ttab]").forEach(b => b.onclick = () => { tab = b.dataset.ttab; local.set("trkTab", tab); document.querySelectorAll("[data-ttab]").forEach(x => x.setAttribute("aria-pressed", x.dataset.ttab === tab)); pane(); });
  document.querySelectorAll("[data-trk]").forEach(b => b.onclick = () => deviceSheet(get(b.dataset.trk)));
  initMap().then(() => { refresh(true); pane(); });
  poll = setInterval(() => { if (!document.hidden) refresh(false); }, 20000);
}
function stopAll() {
  if (poll) clearInterval(poll); poll = null;
  if (bridgePoll) clearInterval(bridgePoll); bridgePoll = null;
  if (replay) clearInterval(replay); replay = null;
  if (phoneWatch !== null) { try { navigator.geolocation.clearWatch(phoneWatch); } catch (e) {} phoneWatch = null; }
  if (draftEnd) { try { draftEnd(); } catch (e) {} draftEnd = null; }
  if (map) { try { map.remove(); } catch (e) {} } map = null; layers = [];
}

async function initMap() {
  try {
    const LF = await leaflet(), el = $("#trkMap"); if (!el) return;
    const d = dog(), f = fencesOf(d)[0];
    map = baseMap(LF, el, f ? [f.lat || f.pts[0][0], f.lon || f.pts[0][1]] : [45.815, 15.982], f ? 15 : 12);
    setTimeout(() => map && map.invalidateSize(), 200);
  } catch (e) { const el = $("#trkMap"); if (el) el.innerHTML = `<p class="mute" style="padding:18px">${esc(e.message)}</p>`; }
}
/* zone psa: svi uređaji dijele iste zone, pa se spajaju po id-u (prvi uređaj koji ima zonu je mjerodavan) */
const fencesOf = d => { const out = new Map(); trackers(d).forEach(r => (r.fences || []).forEach(f => { if (f && f.id && !out.has(f.id)) out.set(f.id, f); })); return [...out.values()]; };

/* osvježi stanje svih uređaja psa i nacrtaj kartu */
async function refresh(fit) {
  const d = dog(), T = trackers(d);
  await Promise.all(T.map(async r => { if (!r.srv) return; try { const j = await api.info(r.srv), was = (info[r.id] || {}).last; if (was && (!j.last || was.t > j.last.t)) j.last = was; info[r.id] = j; } catch (e) { info[r.id] = Object.assign(info[r.id] || {}, {err: e.message}); } }));
  const box = $("#trkCards"); if (box) { box.innerHTML = T.map(trkCard).join(""); box.querySelectorAll("[data-trk]").forEach(b => b.onclick = () => deviceSheet(get(b.dataset.trk))); }
  if (tab === "live") drawLive(fit);
  if (tab === "live" && $("#trkLive")) $("#trkLive").innerHTML = liveList();
}
async function drawLive(fit) {
  if (!map) return; const LF = await leaflet(), d = dog(), T = trackers(d);
  clearLayers();
  fencesOf(d).forEach(f => layers.push(drawFence(LF, map, f)));
  const pts = [];
  T.forEach((r, n) => { const l = info[r.id] && info[r.id].last; if (!l) return; const col = ["#ff6b4a", "#3b82f6", "#a855f7", "#16a34a", "#f59e0b"][n % 5];
    if (l.acc && l.acc > 15) layers.push(LF.circle([l.lat, l.lon], {radius: Math.min(l.acc, 5000), color: col, weight: 1, fillOpacity: .08}).addTo(map));
    layers.push(LF.marker([l.lat, l.lon], {icon: pawIcon(LF, col), title: r.name}).bindPopup(`<b>${esc(d.name)}</b> · ${esc(r.name)}<br>${when(l.t)} (${ago(l.t)})${l.batt != null ? `<br>🔋 ${Math.round(l.batt)} %` : ""}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lon}" target="_blank" rel="noopener">${L("Navigiraj", "Navigate")}</a>`).addTo(map));
    pts.push([l.lat, l.lon]); });
  // trag zadnja 2 sata (prvi uređaj s lokacijom)
  const r0 = T.find(r => info[r.id] && info[r.id].last && r.srv);
  if (r0) { try { const j = await api.pos(r0.srv, Date.now() - 2 * 3600e3, Date.now() + 60000, 1500); const p = simplify(j.pos.filter(x => !(x.acc > 300)), 6); if (p.length > 1 && map) { layers.push(LF.polyline(p.map(x => [x.lat, x.lon]), {color: "#ff6b4a", weight: 3, opacity: .7}).addTo(map)); } } catch (e) {} }
  if (fit && map) { if (pts.length === 1) map.setView(pts[0], 16); else if (pts.length > 1) map.fitBounds(pts, {padding: [40, 40]}); }
}
function clearLayers() { layers.forEach(l => { try { map.removeLayer(l); } catch (e) {} }); layers = []; }

/* ---------- kartice ispod karte ---------- */
function pane() {
  const el = $("#trkPane"); if (!el) return;
  if (replay) { clearInterval(replay); replay = null; }
  if (tab === "live") { el.innerHTML = paneLive(); bindLive(); drawLive(false); }
  else if (tab === "hist") { el.innerHTML = paneHist(); bindHist(); }
  else if (tab === "zones") { el.innerHTML = paneZones(); bindZones(); drawLive(false); }
  else if (tab === "alerts") { el.innerHTML = paneAlerts(); bindAlerts(); }
  else { el.innerHTML = paneDev(); bindDev(); }
}
function liveList() {
  const all = []; trackers().forEach(r => ((info[r.id] || {}).alerts || []).forEach(a => all.push(Object.assign({who: r.name}, a))));
  all.sort((a, b) => b.t - a.t);
  return all.length ? `<div class="list">${all.slice(0, 12).map(a => `<div class="li" style="display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><span class="small mute" style="min-width:5.5em">${when(a.t)}</span><span>${esc(a.msg)}</span></div>`).join("")}</div>` : `<p class="mute small">${L("Još nema obavijesti.", "No alerts yet.")}</p>`;
}
function paneLive() {
  const T = trackers(), mesh = T.find(r => r.kind === "mesh" && r.mesh && r.mesh.dogNum) || T.find(r => r.kind === "mesh"), phone = T.find(r => r.kind === "phone");
  return `<div class="card w"><div class="row wrapr"><h3 style="margin:0">${L("Zadnji događaji", "Latest events")}</h3><button class="btn ghost sm sp" id="tRefresh">${ic("sync")}${L("Osvježi", "Refresh")}</button></div><div id="trkLive" style="margin-top:8px">${liveList()}</div></div>
   ${mesh ? `<div class="card w" style="margin-top:12px"><h3>${ic("radar")}${L("Uživo preko Meshtastica", "Live via Meshtastic")}</h3><p class="small mute">${L("Spoji Meshtastic uređaj koji nosiš i lokacije s ogrlice stižu odmah, i bez interneta. Povijest i obavijesti ukućanima dopune se čim interneta ima. Veza ostaje otvorena dok koristiš druge dijelove aplikacije.", "Connect the Meshtastic device you carry and the collar’s locations arrive instantly, even without internet. History and household alerts catch up once you’re online. The connection stays open while you use other parts of the app.")}</p>
     <div class="row wrapr" id="meshLiveBox">${meshDock ? `<span class="tag b">${L("Veza je otvorena na dnu ekrana", "The connection is open at the bottom of the screen")}</span>` : mesh.mesh && mesh.mesh.dogNum ? `<button class="btn" id="meshLiveOpen">${ic("radar")}${L("Spoji uređaj", "Connect device")}</button>` : `<button class="btn" id="meshSetup" data-id="${mesh.id}">${ic("radar")}${L("Postavi ogrlicu", "Set up the collar")}</button>`}</div></div>` : ""}
   ${phone ? `<div class="card w" style="margin-top:12px"><h3>${ic("walk")}${L("Ovaj mobitel", "This phone")}</h3><div class="row wrapr"><button class="btn ${phoneWatch ? "ghost" : ""}" id="phoneTrack">${phoneWatch ? L("Zaustavi slanje lokacije", "Stop sending location") : L("Šalji lokaciju dok je aplikacija otvorena", "Send location while the app is open")}</button><button class="btn ghost" id="phoneOnce">${L("Pošalji jednom", "Send once")}</button></div></div>` : ""}`;
}
function bindLive() {
  if ($("#tRefresh")) $("#tRefresh").onclick = () => refresh(true);
  if ($("#meshSetup")) $("#meshSetup").onclick = e => deviceSheet(get(e.currentTarget.dataset.id));
  if ($("#meshLiveOpen")) $("#meshLiveOpen").onclick = () => openMeshDock();
  if ($("#phoneTrack")) $("#phoneTrack").onclick = () => { if (phoneWatch) { navigator.geolocation.clearWatch(phoneWatch); phoneWatch = null; pane(); return; } const r = trackers().find(x => x.kind === "phone"); phoneWatch = navigator.geolocation.watchPosition(p => sendPhone(r, p), e => toast("alert", e.message), {enableHighAccuracy: true, maximumAge: 15000}); pane(); };
  if ($("#phoneOnce")) $("#phoneOnce").onclick = () => { const r = trackers().find(x => x.kind === "phone"); navigator.geolocation.getCurrentPosition(p => sendPhone(r, p, true), e => toast("alert", e.message), {enableHighAccuracy: true, timeout: 20000}); };
}
let lastPhone = 0;
async function sendPhone(r, p, force) {
  if (!r || !r.srv || (!force && Date.now() - lastPhone < 15000)) return; lastPhone = Date.now();
  const c = p.coords; try { await api.ingest(r.srv.ingest, [{lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude, spd: c.speed != null ? c.speed * 3.6 : null, brg: c.heading, t: p.timestamp, src: "phone"}]); if (force) toast("check", L("Lokacija poslana", "Location sent")); refresh(false); } catch (e) { toast("alert", e.message); }
}

/* Meshtastic je zaseban program (GPL-3.0, /mesh/), ne dio ove aplikacije: ugrađuje se kao iframe i s njim se razgovara
   samo JSON porukama (postMessage, ista adresa). Opis poruka: public/mesh/connector.js. */
function meshFrame(box, op, data, on) {
  const f = document.createElement("iframe");
  f.src = "/mesh/"; f.title = "Meshtastic"; f.className = "meshframe"; f.setAttribute("allow", "bluetooth; serial");
  const h = e => {
    if (!f.isConnected) { window.removeEventListener("message", h); return; }
    if (e.origin !== location.origin || e.source !== f.contentWindow || !e.data || e.data.src !== "paw-mesh") return;
    const m = e.data;
    if (m.type === "ready") f.contentWindow.postMessage({src: "paw-app", type: "init", op, lang: isEn ? "en" : "hr", data}, location.origin);
    else if (m.type === "height") f.style.height = Math.max(48, Math.min(1400, Number(m.h) || 0)) + "px";
    else if (on) on(m);
  };
  window.addEventListener("message", h);
  box.innerHTML = ""; box.appendChild(f); return f;
}
const num = v => typeof v === "number" && isFinite(v) ? v : null;
/* lokacija iz konektora: samo poznata polja i brojevi */
function meshFix(x) {
  if (!x || !isFinite(x.lat) || !isFinite(x.lon) || Math.abs(x.lat) > 90 || Math.abs(x.lon) > 180) return null;
  const f = {lat: +x.lat, lon: +x.lon, t: num(x.t) || Date.now()};
  for (const k of ["acc", "alt", "spd", "brg", "batt", "hops", "sats"]) if (num(x[k]) != null) f[k] = x[k];
  return f;
}
/* sve postavljene ogrlice kućanstva na istom privatnom kanalu kao ogrlica r: jedan uređaj ih prati odjednom */
const meshGroup = r => list("tracker", x => x.kind === "mesh" && x.mesh && x.mesh.dogNum && x.mesh.psk === r.mesh.psk).sort((a, b) => (b.id === r.id) - (a.id === r.id));
const meshSet = (id, v) => { const r = get(id); if (r && r.mesh) save(Object.assign({}, r, {mesh: Object.assign({}, r.mesh, v)})); };
/* lokacije koje nisu stigle do poslužitelja (šetnja bez interneta) čekaju na uređaju i šalju se sa sljedećom */
const meshQ = id => local.get("meshQ_" + id, []);
const meshBusy = {};
function meshSend(r, f) {
  if (f) local.set("meshQ_" + r.id, meshQ(r.id).concat(Object.assign({}, f, {src: "mesh"})).slice(-400));
  return meshBusy[r.id] = (meshBusy[r.id] || Promise.resolve()).catch(() => {}).then(async () => {   // redom, da se ista lokacija ne pošalje dvaput
    const q = meshQ(r.id); if (!r.srv || !q.length) return;
    await api.ingest(r.srv.ingest, q);
    local.set("meshQ_" + r.id, meshQ(r.id).slice(q.length));
  });
}
const meshState = {};   // zone i baterija po ogrlici, dok je stranica otvorena
function meshTake(r, fix) {
  const f = meshFix(fix); if (!f) return; const s = meshState[r.id] || (meshState[r.id] = {fence: {}});
  if (f.batt == null && s.batt != null) f.batt = s.batt;
  const last = (info[r.id] || {}).last, again = () => { if ($("#trkCards")) refresh(false).catch(() => {}); };
  if (!last || f.t >= last.t) {   // vlasnikov uređaj pri spajanju javi i zadnju poznatu, možda stariju lokaciju
    info[r.id] = Object.assign(info[r.id] || {}, {last: f});
    const ev = evalFences(f, r.fences || [], s.fence); s.fence = ev.state; ev.events.forEach(e => notifyLocal(r, e, f));
  }
  meshSend(r, f).then(again, again);
}
function openMeshDock() {
  const r = trackers().find(x => x.kind === "mesh" && x.mesh && x.mesh.dogNum);
  if (!r) { toast("alert", L("Ogrlica još nije postavljena. Otvori uređaj i pokreni postavljanje.", "The collar isn’t set up yet. Open the device and start the setup.")); return; }
  if (meshDock) return;
  const old = $("#meshBox iframe"); if (old) old.remove();   // postavljanje više ne drži uređaj
  const G = meshGroup(r), dogName = x => (get(x.dog) || {}).name || x.name;
  meshDock = document.createElement("div"); meshDock.className = "meshdock card w"; meshDock.setAttribute("role", "region"); meshDock.setAttribute("aria-label", L("Meshtastic uživo", "Meshtastic live"));
  meshDock.innerHTML = `<div class="row"><b>${ic("radar")} ${L("Meshtastic uživo", "Meshtastic live")} · ${esc(G.map(dogName).join(", "))}</b><button class="iconbtn sp" id="mdClose" aria-label="${L("Zatvori vezu", "Close the connection")}">${ic("x")}</button></div><div id="mdBody"></div>`;
  document.body.appendChild(meshDock);
  G.forEach(x => meshSend(x).catch(() => {}));
  meshFrame(meshDock.querySelector("#mdBody"), "live", {ownerNum: r.mesh.ownerNum, ownerKey: r.mesh.ownerKey, dogs: G.map(x => ({num: x.mesh.dogNum, key: x.mesh.dogKey, name: dogName(x), canRing: !!x.mesh.canRing, profile: x.mesh.profile, lost: !!x.mesh.lost}))}, m => {
    const x = m.num == null ? get(r.id) : G.map(y => get(y.id)).find(y => y && y.mesh && y.mesh.dogNum === m.num); if (!x) return;
    if (m.type === "battery" && num(m.b) != null) (meshState[x.id] || (meshState[x.id] = {fence: {}})).batt = Math.max(0, Math.min(100, m.b));
    else if (m.type === "num" && Number.isInteger(m.now) && m.now > 0) meshSet(x.id, {dogNum: m.now});
    else if (m.type === "profile") meshSet(x.id, {lost: !!m.lost});
    else if (m.type === "fix") meshTake(x, m.fix);
  });
  meshDock.querySelector("#mdClose").onclick = closeMeshDock;
  if ($("#meshLiveBox")) pane();
}
function closeMeshDock() {
  if (!meshDock) return; const d = meshDock, fr = d.querySelector("iframe"); meshDock = null;
  try { fr.contentWindow.postMessage({src: "paw-app", type: "stop"}, location.origin); } catch (e) {}
  setTimeout(() => d.remove(), 600); if ($("#meshLiveBox")) pane();
}
function notifyLocal(r, e, f) {
  const d = dog(), name = (r.fences || []).find(x => x.id === e.fence);
  const msg = {exit: L(`⚠️ ${d.name} je izašao iz zone „${e.name}”`, `⚠️ ${d.name} has left the zone “${e.name}”`), back: L(`✅ ${d.name} se vratio u zonu „${e.name}”`, `✅ ${d.name} is back in the zone “${e.name}”`), enter: L(`⛔ ${d.name} je ušao u zabranjenu zonu „${e.name}”`, `⛔ ${d.name} has entered the no-go zone “${e.name}”`), left: L(`✅ ${d.name} je izašao iz zabranjene zone „${e.name}”`, `✅ ${d.name} has left the no-go zone “${e.name}”`)}[e.type];
  if (!msg) return; toast("alert", msg);
  try { if (Notification.permission === "granted") navigator.serviceWorker.getRegistration().then(reg => reg && reg.showNotification(msg, {body: when(f.t), tag: "trk-" + r.id, data: {url: "/#pracenje"}, icon: "/icons/icon-192.png"})); } catch (err) {}
  if (name) {} // ime zone već je u poruci
}

/* ---------- povijest (vremenska crta) ---------- */
function paneHist() {
  const today = new Date().toISOString().slice(0, 10);
  return `<div class="card w"><div class="row wrapr"><label class="f" for="hDay" style="margin:0">${L("Dan", "Day")}</label><input type="date" id="hDay" value="${today}" max="${today}" style="max-width:12em"><select id="hDev" aria-label="${L("Uređaj", "Device")}">${trackers().map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join("")}</select></div>
    <div id="hOut" style="margin-top:10px"><p class="mute">${L("Učitavam…", "Loading…")}</p></div></div>`;
}
function bindHist() { $("#hDay").onchange = loadHist; $("#hDev").onchange = loadHist; loadHist(); }
async function loadHist() {
  const out = $("#hOut"), r = get($("#hDev").value), day = $("#hDay").value; if (!r || !r.srv) return;
  const from = new Date(day + "T00:00:00").getTime(), to = from + DAY;
  try {
    const j = await api.pos(r.srv, from, to, 5000), pts = j.pos;
    const LF = await leaflet(); clearLayers(); if (!map) return;
    fencesOf(dog()).forEach(f => layers.push(drawFence(LF, map, f)));
    if (!pts.length) { out.innerHTML = `<p class="mute">${L("Za taj dan nema lokacija.", "No locations for that day.")}</p>`; return; }
    const home = fencesOf(dog()).find(f => f.mode !== "nogo" && f.kind === "circle"), a = analyse(pts, {home: home ? {lat: home.lat, lon: home.lon} : null});
    histPts = simplify(pts.filter(x => !(x.acc > 300)), 5);
    layers.push(LF.polyline(histPts.map(x => [x.lat, x.lon]), {color: "#ff6b4a", weight: 4, opacity: .85}).addTo(map));
    a.stays.forEach(s => layers.push(LF.circleMarker([s.lat, s.lon], {radius: 7, color: "#16213a", fillColor: "#ff684f", fillOpacity: 1, weight: 2}).bindTooltip(`${hm(s.from)}–${hm(s.to)}`).addTo(map)));
    const mk = LF.marker([histPts[0].lat, histPts[0].lon], {icon: pawIcon(LF)}).addTo(map); layers.push(mk);
    map.fitBounds(histPts.map(x => [x.lat, x.lon]), {padding: [30, 30]});
    out.innerHTML = `<div class="stats"><div class="stat card"><b>${fmtD(a.dist)}</b><span class="small mute">${L("prijeđeno", "travelled")}</span></div><div class="stat card"><b>${pts.length}</b><span class="small mute">${L("lokacija", "locations")}</span></div><div class="stat card"><b>${a.stays.length}</b><span class="small mute">${L("zadržavanja", "stops")}</span></div>${home ? `<div class="stat card"><b>${fmtD(a.maxHome)}</b><span class="small mute">${L("najdalje od doma", "furthest from home")}</span></div>` : ""}</div>
      <label class="f" for="hSl" style="margin-top:12px">${L("Reprodukcija", "Playback")}: <span id="hT">${hm(histPts[0].t)}</span></label><div class="row"><button class="btn ghost sm" id="hPlay">${ic("play")}</button><input type="range" id="hSl" min="0" max="${histPts.length - 1}" value="0" style="flex:1"></div>
      ${a.stays.length ? `<h3 style="margin-top:12px">${L("Gdje se zadržao", "Where they stopped")}</h3><div class="list">${a.stays.map(s => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${hm(s.from)}–${hm(s.to)}</b> · ${Math.round((s.to - s.from) / 60000)} min</div>`).join("")}</div>` : ""}`;
    const set = i => { const p = histPts[i]; mk.setLatLng([p.lat, p.lon]); $("#hT").textContent = hm(p.t); };
    $("#hSl").oninput = e => set(+e.target.value);
    $("#hPlay").onclick = () => { if (replay) { clearInterval(replay); replay = null; return; } let i = +$("#hSl").value; replay = setInterval(() => { if (!$("#hSl")) { clearInterval(replay); replay = null; return; } i = (i + 1) % histPts.length; $("#hSl").value = i; set(i); if (i === histPts.length - 1) { clearInterval(replay); replay = null; } }, 120); };
  } catch (e) { out.innerHTML = `<p class="mute">${esc(e.message)}</p>`; }
}

/* ---------- zone ---------- */
let draft = null, draftEnd = null;
function paneZones() {
  const F = fencesOf(dog());
  return `<div class="card w"><p class="small mute">${L("Sigurna zona: obavijest kad pas izađe. Zabranjena zona: obavijest kad uđe (npr. cesta, susjedovo dvorište). Rub ima toleranciju za nepreciznost GPS-a.", "Safe zone: alert when the dog leaves. No-go zone: alert when it enters (e.g. a road, the neighbour’s yard). The edge has a tolerance for GPS inaccuracy.")}</p>
    <div class="list">${F.map(f => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="tag ${f.mode === "nogo" ? "c" : "b"}">${f.mode === "nogo" ? L("zabranjena", "no-go") : L("sigurna", "safe")}</span><b class="grow">${esc(f.name)}</b><span class="small mute">${f.kind === "circle" ? fmtD(f.r) : f.pts.length + " " + L("točaka", "points")}</span><label class="small"><input type="checkbox" data-zon="${f.id}" ${f.on !== false ? "checked" : ""}> ${L("uključena", "on")}</label><button class="btn ghost sm" data-zedit="${f.id}" aria-label="${L("Uredi", "Edit")}">${ic("gear")}</button><button class="btn ghost sm" data-zdel="${f.id}" aria-label="${L("Obriši", "Delete")}">${ic("trash")}</button></div>`).join("") || `<p class="mute">${L("Još nema zona.", "No zones yet.")}</p>`}</div>
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="zCircle">${ic("plus")}${L("Krug", "Circle")}</button><button class="btn ghost" id="zPoly">${ic("plus")}${L("Poligon", "Polygon")}</button></div>
    <div id="zDraft"></div></div>`;
}
function bindZones() {
  document.querySelectorAll("[data-zon]").forEach(c => c.onchange = () => saveFences(fencesOf(dog()).map(f => f.id === c.dataset.zon ? Object.assign({}, f, {on: c.checked}) : f)));
  document.querySelectorAll("[data-zdel]").forEach(b => b.onclick = async () => { if (await confirmBox(L("Obrisati zonu?", "Delete the zone?"), L("Obriši", "Delete"))) saveFences(fencesOf(dog()).filter(f => f.id !== b.dataset.zdel)); });
  document.querySelectorAll("[data-zedit]").forEach(b => b.onclick = () => { const f = fencesOf(dog()).find(x => x.id === b.dataset.zedit); if (f) startDraft(f.kind, f); });
  $("#zCircle").onclick = () => startDraft("circle"); $("#zPoly").onclick = () => startDraft("poly");
}
async function startDraft(kind, edit) {
  const LF = await leaflet(); if (!map) return;
  if (draftEnd) draftEnd();
  const c = map.getCenter(), circle = kind === "circle";
  draft = edit
    ? Object.assign({}, edit, {pts: (edit.pts || []).map(p => p.slice()), lay: null, mk: []})
    : {kind, id: uid("z"), name: "", mode: "safe", on: true, lat: c.lat, lon: c.lng, r: 80, pts: [], lay: null, mk: []};
  draft.pts = draft.pts || [];
  const box = $("#zDraft");
  box.innerHTML = `<div class="card" style="margin-top:12px"><p class="small"><b>${edit ? L("Uredi zonu: dodirni kartu za novi položaj (krug) ili dodaj točke (poligon), pa spremi.", "Edit the zone: tap the map for a new position (circle) or add points (polygon), then save.") : circle ? L("Dodirni kartu za središte kruga i podesi polumjer.", "Tap the map for the circle’s centre and adjust the radius.") : L("Dodiruj kartu za kutove zone (barem 3).", "Tap the map for the zone’s corners (at least 3).")}</b></p>
    <label class="f" for="zName">${L("Naziv", "Name")}</label><input id="zName" placeholder="${L("npr. Dvorište", "e.g. Garden")}" maxlength="40" value="${esc(draft.name || "")}">
    <div class="chips" style="margin-top:8px"><button type="button" class="chip" data-zmode="safe" aria-pressed="${draft.mode !== "nogo"}">${L("Sigurna", "Safe")}</button><button type="button" class="chip" data-zmode="nogo" aria-pressed="${draft.mode === "nogo"}">${L("Zabranjena", "No-go")}</button></div>
    ${circle ? `<label class="f" for="zR">${L("Polumjer", "Radius")}: <span id="zRv">${fmtD(draft.r)}</span></label><input type="range" id="zR" min="10" max="5000" step="10" value="${Math.min(5000, Math.max(10, draft.r))}">` : `<div class="row" style="margin-top:8px"><button type="button" class="btn ghost sm" id="zUndo">${ic("undo")}${L("Poništi točku", "Undo point")}</button><span class="small mute" id="zN">${draft.pts.length}</span></div>`}
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="zSave">${L("Spremi zonu", "Save zone")}</button><button class="btn ghost" id="zCancel">${L("Odustani", "Cancel")}</button></div></div>`;
  const redraw = () => { if (draft.lay) map.removeLayer(draft.lay); draft.mk.forEach(m => map.removeLayer(m)); draft.mk = [];
    const st = {color: draft.mode === "nogo" ? "#e5484d" : "#2f9e6b", weight: 2, fillOpacity: .15};
    if (draft.kind === "circle") draft.lay = LF.circle([draft.lat, draft.lon], Object.assign({radius: draft.r}, st)).addTo(map);
    else { draft.lay = draft.pts.length > 1 ? LF.polygon(draft.pts, st).addTo(map) : null; draft.mk = draft.pts.map(p => LF.circleMarker(p, {radius: 5, color: st.color}).addTo(map)); if ($("#zN")) $("#zN").textContent = draft.pts.length; } };
  const click = e => { if (!draft) return; if (draft.kind === "circle") { draft.lat = e.latlng.lat; draft.lon = e.latlng.lng; } else draft.pts.push([e.latlng.lat, e.latlng.lng]); redraw(); };
  map.on("click", click); redraw();
  document.querySelectorAll("[data-zmode]").forEach(b => b.onclick = () => { draft.mode = b.dataset.zmode; document.querySelectorAll("[data-zmode]").forEach(x => x.setAttribute("aria-pressed", x === b)); redraw(); });
  if ($("#zR")) $("#zR").oninput = e => { draft.r = +e.target.value; $("#zRv").textContent = fmtD(draft.r); redraw(); };
  if ($("#zUndo")) $("#zUndo").onclick = () => { draft.pts.pop(); redraw(); };
  const end = () => { map && map.off("click", click); if (draft) { if (draft.lay && map) map.removeLayer(draft.lay); draft.mk.forEach(m => map && map.removeLayer(m)); } draft = null; box.innerHTML = ""; draftEnd = null; };
  draftEnd = end;
  $("#zCancel").onclick = end;
  $("#zSave").onclick = () => {
    const f = {id: draft.id, name: $("#zName").value.trim() || (draft.mode === "nogo" ? L("Zabranjena zona", "No-go zone") : L("Sigurna zona", "Safe zone")), kind: draft.kind, mode: draft.mode, on: draft.on !== false};
    if (draft.kind === "circle") Object.assign(f, {lat: +draft.lat.toFixed(6), lon: +draft.lon.toFixed(6), r: draft.r}); else f.pts = draft.pts.map(p => [+p[0].toFixed(6), +p[1].toFixed(6)]);
    if (!validFence(f)) { toast("alert", L("Zona nije ispravna (poligon treba barem 3 točke).", "The zone isn’t valid (a polygon needs at least 3 points).")); return; }
    const rest = fencesOf(dog()).filter(x => x.id !== f.id);
    end(); saveFences(rest.concat(f));
  };
}
async function saveFences(F) {
  const T = trackers();
  T.forEach(r => save(Object.assign({}, r, {fences: F})));
  try { await Promise.all(T.filter(r => r.srv).map(r => api.fences(r.srv, F))); toast("check", L("Zone spremljene", "Zones saved")); } catch (e) { toast("alert", e.message); }
  pane();
}

/* ---------- FindHub Guard bridge (zasebna Android aplikacija) ---------- */
const FH_STALE = 12 * 3600e3;   // toliko bez javljanja = upozori da FindHub Guard možda ne radi
let bridgeAt = 0;
/* uređaj koji pripada tagu; nakon ponovnog povezivanja (novi most) isti tag nastavlja na postojećem uređaju */
const fhTrk = tag => list("tracker").find(r => r.bridge && r.bridge.tag === tag);
const bridgeRec = () => { const r = get("fh_bridge"); return r && r.bridgeId && r.key ? r : null; };
const randBridgeKey = () => { const a = new Uint8Array(32); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
function fhCardHtml() {
  const rec = bridgeRec(), iv = bridgeInfo || {};
  if (!rec) return `<div class="card w fhcard"><div class="row"><span class="trkic">${ic("radar")}</span><span class="grow"><b>FindHub Guard</b><br><span class="small mute">${L("Poveži zasebnu Android aplikaciju i svi Find Hub tagovi s tvog računa automatski stižu ovdje — bez ručnih poveznica. U aplikaciji odabereš koji tagovi pripadaju kojem psu.", "Connect the standalone Android app and all Find Hub tags from your account arrive here automatically — no manual links. Choose which tags belong to which dog in the app.")}</span></span></div><div class="row wrapr" style="margin-top:10px"><button class="btn" id="fhConnect">${ic("plus")}${L("Poveži FindHub Guard", "Connect FindHub Guard")}</button></div></div>`;
  const paired = !!iv.paired || (rec.paired && !iv.err && !Array.isArray(iv.tags));
  if (!paired) {
    const exp = +rec.exp || +iv.codeExp || 0, left = exp ? Math.max(0, Math.ceil((exp - Date.now()) / 60000)) : 0, expired = exp && exp < Date.now(), code = rec.code || iv.code || "";
    return `<div class="card w fhcard"><div class="row"><span class="trkic">${ic("radar")}</span><span class="grow"><b>FindHub Guard · ${L("povezivanje", "pairing")}</b><br><span class="small mute">${expired || !code ? L("Kod je istekao. Napravi novi kod i upiši ga u FindHub Guard.", "The code has expired. Make a new code and enter it in FindHub Guard.") : L(`Kod vrijedi još ${left} min. Otvori FindHub Guard → Paw to Paw i upiši ga.`, `The code is valid for ${left} more min. Open FindHub Guard → Paw to Paw and enter it.`)}</span></span></div>
      ${code && !expired ? `<div style="text-align:center;margin:12px 0"><div style="font:900 36px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.22em;user-select:all" translate="no" id="fhCode">${esc(code)}</div></div>` : ""}
      <div class="row wrapr"><button class="btn" id="fhNewCode">${ic("sync")}${L("Novi kod", "New code")}</button>${code && !expired ? `<button class="btn ghost sm" id="fhCopy">${ic("doc")}${L("Kopiraj kod", "Copy code")}</button>` : ""}<button class="btn ghost sm" id="fhRefresh">${L("Osvježi", "Refresh")}</button><button class="btn ghost sm" id="fhOff">${L("Odustani", "Cancel")}</button></div>
      ${iv.err ? `<p class="small" style="color:#e5484d">${esc(iv.err)}</p>` : ""}<p class="small mute" style="margin-top:8px">${L("Ekran se sam osvježi kad FindHub Guard prihvati kod.", "This screen refreshes by itself when FindHub Guard accepts the code.")}</p></div>`;
  }
  const tags = Array.isArray(iv.tags) ? iv.tags : [], sel = tags.filter(x => x.selected).length, evs = Array.isArray(iv.events) ? iv.events : [], quiet = iv.lastSeen && Date.now() - iv.lastSeen > FH_STALE;
  const warn = iv.err ? esc(iv.err) : quiet ? L(`FindHub Guard se ne javlja (${ago(iv.lastSeen)}), pa nove lokacije ne stižu. Otvori ga na mobitelu na kojem je instaliran i provjeri da mu Android ne gasi rad u pozadini.`, `FindHub Guard hasn’t reported (${ago(iv.lastSeen)}), so new locations aren’t arriving. Open it on the phone where it’s installed and check that Android isn’t stopping it in the background.`) : tags.length && !sel ? L("Još samo odaberi koji tag nosi koji pas.", "One last step: choose which dog wears which tag.") : "";
  return `<div class="card w fhcard"><div class="row"><span class="trkic">${ic("radar")}</span><span class="grow"><b>FindHub Guard</b> <span class="tag ${quiet || iv.err ? "c" : "b"}">${quiet || iv.err ? L("provjeri", "check") : L("povezano", "connected")}</span><br><span class="small mute">${iv.lastSeen ? L(`Zadnja provjera: ${ago(iv.lastSeen)}`, `Last check: ${ago(iv.lastSeen)}`) : L("Povezano", "Connected")}${iv.companion ? " · " + esc(iv.companion) : ""}${sel ? ` · ${sel} ${L(sel === 1 ? "tag odabran" : "tagova odabrano", sel === 1 ? "tag selected" : "tags selected")}` : ""}</span></span></div>
    ${warn ? `<div class="alert" id="fhWarn" style="margin-top:10px">${ic("alert")}<div>${warn}</div></div>` : ""}
    <div class="row wrapr" style="margin-top:10px"><button class="btn ${sel ? "ghost sm" : ""}" id="fhTags">${ic("pin")}${L("Odaberi tagove", "Choose tags")}</button><a class="btn ghost sm" href="${fhOpen()}" target="_blank" rel="noopener">${ic("ext")}${L("Otvori Find Hub", "Open Find Hub")}</a><button class="btn ghost sm" id="fhRefresh">${ic("sync")}${L("Osvježi", "Refresh")}</button><button class="btn ghost sm" id="fhOff">${L("Odspoji", "Disconnect")}</button></div>
    ${tags.length ? "" : `<p class="small mute" style="margin-top:8px">${L("FindHub Guard još nije poslao popis tagova. Otvori ga na mobitelu i pričekaj nekoliko sekundi.", "FindHub Guard hasn't sent the list of tags yet. Open it on your phone and wait a few seconds.")}</p>`}
    ${evs.length ? `<details style="margin-top:10px"><summary class="small"><b>${L("Find Hub obavijesti", "Find Hub notifications")} (${Math.min(5, evs.length)})</b></summary>${evs.slice(0, 5).map(e => `<div class="small" style="padding:6px 0;border-top:1px solid var(--line)"><span class="mute">${esc(dHR(e.t))} ${esc(hm(e.t))}</span> · ${esc(e.title || "")}${e.body ? " — " + esc(e.body) : ""}</div>`).join("")}</details>` : ""}</div>`;
}
function bindFhCard() {
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on("#fhConnect", async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try { const key = randBridgeKey(), j = await api.fhStart(key, "Kućanstvo"); save({id: "fh_bridge", c: "fhbridge", bridgeId: j.id, key, code: j.code, exp: j.exp, paired: false, created: Date.now()}); bridgeInfo = null; toast("check", L("Kod je spreman. Upiši ga u FindHub Guard.", "The code is ready. Enter it in FindHub Guard.")); fhRenderCard(); }
    catch (err) { btn.disabled = false; toast("alert", err.message); }
  });
  on("#fhNewCode", async () => { const rec = bridgeRec(); if (!rec) return; try { const j = await api.fhCode(rec); save(Object.assign({}, rec, {code: j.code, exp: j.exp}), true); toast("check", L("Novi kod je spreman", "A new code is ready")); fhRenderCard(); } catch (err) { toast("alert", err.message); } });
  on("#fhRefresh", () => refreshBridge(false));
  on("#fhTags", () => openFhTags());
  on("#fhCopy", () => { const rec = bridgeRec(); if (rec) navigator.clipboard.writeText(rec.code).then(() => toast("check", L("Kopirano", "Copied"))).catch(() => {}); });
  on("#fhOff", async () => {
    const rec = bridgeRec(); if (!rec) return;
    if (rec.paired && !await confirmBox(L("Odspojiti FindHub Guard? Nove lokacije više neće stizati. Uređaji i dosadašnje lokacije ostaju, a ponovno ga možeš povezati bilo kad, i s drugog mobitela.", "Disconnect FindHub Guard? New locations will stop arriving. Devices and past locations stay, and you can connect again at any time, also from another phone."), L("Odspoji", "Disconnect"))) return;
    try { await api.fhDel(rec); } catch (e) { if (e.status !== 401) { toast("alert", e.message); return; } }   // 401 = poslužitelj ga više nema
    remove(rec.id); bridgeInfo = null; window.APP.render();
  });
}
function fhRenderCard() { const el = $("#fhCard"); if (!el) return; const open = !!el.querySelector("details[open]"); el.innerHTML = fhCardHtml(); const dt = el.querySelector("details"); if (dt && open) dt.open = true; bindFhCard(); }
async function refreshBridge(quiet) {
  const rec = bridgeRec(); if (!rec) return;
  bridgeAt = Date.now();
  try {
    const j = await api.fhState(rec); bridgeInfo = j;
    if (!!j.paired !== !!rec.paired) save(Object.assign({}, rec, {paired: !!j.paired}), true);
    /* tek povezano i tagovi su stigli: odmah ponudi odabir (samo jednom, i samo ako ništa drugo nije otvoreno) */
    const now = bridgeRec();
    if (now && j.paired && (j.tags || []).length && !now.asked && $("#fhCard") && !sheetOpen()) { save(Object.assign({}, now, {asked: true}), true); if (!j.tags.some(t => t.selected)) openFhTags(); }
  } catch (e) { if (!bridgeInfo) bridgeInfo = {}; bridgeInfo.err = e.message; if (!quiet) toast("alert", e.message); }
  fhRenderCard();
}
function bindFhBridge() {
  if (!$("#fhCard")) return;
  bindFhCard();
  if (bridgeRec()) refreshBridge(true);
  if (bridgePoll) clearInterval(bridgePoll);
  bridgePoll = setInterval(() => { if (!document.hidden && $("#fhCard") && Date.now() - bridgeAt > (bridgeInfo && bridgeInfo.paired && (bridgeInfo.tags || []).length ? 60000 : 7000)) refreshBridge(true); }, 8000);
}
async function openFhTags() {
  const rec = bridgeRec(); if (!rec) return;
  let iv = bridgeInfo; if (!iv || !Array.isArray(iv.tags)) { try { iv = bridgeInfo = await api.fhState(rec); } catch (e) { toast("alert", e.message); return; } }
  const tags = iv.tags || [];
  if (!tags.length) { toast("alert", L("FindHub Guard još nije poslao popis tagova. Otvori ga i pričekaj trenutak.", "FindHub Guard hasn't sent the list of tags yet. Open it and wait a moment.")); return; }
  const first = !tags.some(t => t.selected || fhTrk(t.tag));
  const rows = tags.map(t => {
    const loc = fhTrk(t.tag), guess = fhMatch(t.name, dogs());   // prvi put: predloži psa po imenu taga
    const on = !!(loc || t.selected || (first && (guess || tags.length === 1))), curDog = loc && get(loc.dog) ? loc.dog : (guess || dog()).id;
    return `<div class="card w" data-fhrow data-tag="${esc(t.tag)}" data-name="${esc(t.name || t.tag)}" style="margin-top:8px"><label class="chk"><input type="checkbox" data-fhsel ${on ? "checked" : ""}><span><b>${esc(t.name || t.tag)}</b></span></label><select data-fhdog aria-label="${L("Pas", "Dog")}" ${on ? "" : "disabled"} style="margin-top:6px">${dogs().map(dd => `<option value="${esc(dd.id)}" ${dd.id === curDog ? "selected" : ""} translate="no">${esc(dd.name)}</option>`).join("")}</select></div>`;
  }).join("");
  openSheet(L("Find Hub tagovi", "Find Hub tags"), `<p class="small mute">${L("Odaberi tagove koji se odnose na pse i dodijeli svaki psu. Neodabrani tagovi se ne prate i ne šalju u Paw to Paw. Svaki pas može imati više tagova. Kad isključiš tag koji se već prati, brišu se i njegove dosadašnje lokacije.", "Choose the tags that belong to your dogs and assign each to a dog. Unselected tags are not tracked or sent to Paw to Paw. A dog can have more than one tag. Turning off a tag that is already tracked also deletes its past locations.")}</p><div id="fhTagList" style="margin-top:10px">${rows}</div><div class="row wrapr" style="margin-top:14px"><button class="btn" id="fhTagSave">${ic("check")}${L("Spremi odabir", "Save selection")}</button></div>`);
  $("#fhTagList").querySelectorAll("[data-fhsel]").forEach(cb => cb.onchange = () => { const sel = cb.closest("[data-fhrow]").querySelector("[data-fhdog]"); if (sel) sel.disabled = !cb.checked; });
  $("#fhTagSave").onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const payload = [], offs = [];
      for (const row of $("#fhTagList").querySelectorAll("[data-fhrow]")) {
        const tag = row.dataset.tag, name = row.dataset.name || tag, on = row.querySelector("[data-fhsel]").checked, dogId = row.querySelector("[data-fhdog]").value;
        const dd = dogs().find(x => x.id === dogId) || dog(), F = fencesOf(dd);
        let loc = fhTrk(tag);
        if (!on) { payload.push({tag, name, selected: false}); if (loc) offs.push(loc); continue; }
        /* ručno dodana Find Hub oznaka istog psa: poveži tag s njom umjesto drugog, duplog uređaja */
        if (!loc) { const M = trackers(dd).filter(r => r.kind === "findhub" && !r.bridge); if (M.length === 1 && [KINDS.findhub[1], name].includes(M[0].name)) loc = M[0]; }
        if (loc) {
          const srv = loc.srv || await api.create(name, dd.name);
          loc = Object.assign({}, loc, {dog: dd.id, name, srv, fences: F, bridge: {bridgeId: rec.bridgeId, tag}}); save(loc, true);
          api.fences(srv, F).catch(() => {}); api.settings(srv, {dog: dd.name}).catch(() => {});
          payload.push({tag, name, selected: true, dogName: dd.name, trkId: srv.id});
        } else {
          const srv = await api.create(name, dd.name);
          save({id: uid("trk_"), c: "tracker", dog: dd.id, kind: "findhub", name, srv, fences: F, bridge: {bridgeId: rec.bridgeId, tag}, created: Date.now()}, true);
          if (F.length) api.fences(srv, F).catch(() => {});
          payload.push({tag, name, selected: true, dogName: dd.name, trkId: srv.id});
        }
      }
      for (const loc of offs) { if (loc.srv) await api.del(loc.srv).catch(() => {}); save(Object.assign({}, loc, {x: true}), true); }
      await api.fhSelection(rec, payload);
      closeSheet(); toast("check", L("Odabir spremljen", "Selection saved")); window.APP.render();
      refreshBridge(true).catch(() => {});
    } catch (err) { btn.disabled = false; toast("alert", err.message); }
  };
}

/* ---------- obavijesti ---------- */
function paneAlerts() {
  const r = trackers()[0], s = (info[r.id] || {}).settings || {}, tg = tgCfg();
  return `<div class="card w"><h3>${ic("bell")}${L("Obavijesti na ovaj mobitel", "Notifications on this phone")}</h3><p class="small mute">${L("Stižu i kad je aplikacija zatvorena (izlazak iz zone, ulazak u zabranjenu zonu, slaba baterija, uređaj se ne javlja). Svaki ukućan uključuje ih na svom mobitelu.", "They arrive even when the app is closed (leaving a zone, entering a no-go zone, low battery, device not reporting). Each household member turns them on on their own phone.")}</p>
    <div class="row wrapr" id="pushBox"><span class="mute">…</span></div></div>
   <div class="card w" style="margin-top:12px"><h3>Telegram</h3><p class="small mute">${L("Obavijesti s kartom stižu u obiteljsku Telegram grupu (bot iz Dijeljenja).", "Alerts with a map are sent to the family Telegram group (the bot from Sharing).")}</p>
    <div class="row wrapr">${tg.token && tg.chat ? `<span class="tag ${s.tg ? "b" : ""}">${s.tg ? L("uključeno", "on") : L("isključeno", "off")}</span><button class="btn ghost sm" id="tgOn">${s.tg ? L("Isključi", "Turn off") : L("Uključi", "Turn on")}</button>` : `<a class="btn ghost sm" href="#dijeljenje">${L("Postavi Telegram bota", "Set up the Telegram bot")}</a>`}</div></div>
   <div class="card w" style="margin-top:12px"><h3>${L("Pravila", "Rules")}</h3>
    <label class="f" for="aBatt">${L("Upozori kad je baterija ispod", "Warn when the battery is below")}: <span id="aBattV">${s.battLow || 15} %</span></label><input type="range" id="aBatt" min="5" max="50" step="5" value="${s.battLow || 15}">
    <label class="f" for="aStale">${L("Upozori kad se uređaj ne javi", "Warn when the device hasn’t reported for")}</label><select id="aStale">${[[0, L("isključeno", "off")], [30, "30 min"], [60, "1 h"], [120, "2 h"], [360, "6 h"], [720, "12 h"]].map(o => `<option value="${o[0]}" ${(s.staleMin || 0) == o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="aSave">${L("Spremi", "Save")}</button><button class="btn ghost" id="aTest">${L("Pošalji probnu obavijest", "Send a test notification")}</button></div></div>`;
}
async function bindAlerts() {
  const T = trackers().filter(r => r.srv), box = $("#pushBox");
  const draw = async () => { const st = await pushState(); box.innerHTML = !pushSupported() ? `<span class="mute">${L("Ovaj preglednik ne podržava obavijesti. Na iPhoneu dodaj aplikaciju na početni zaslon.", "This browser doesn’t support notifications. On iPhone, add the app to your home screen.")}</span>` : st ? `<span class="tag b">${L("uključeno", "on")}</span><button class="btn ghost sm" id="pOff">${L("Isključi", "Turn off")}</button>` : `<button class="btn" id="pOn">${L("Uključi obavijesti", "Turn on notifications")}</button>`;
    if ($("#pOn")) $("#pOn").onclick = async () => { try { await pushSubscribe(T.map(r => r.srv)); toast("check", L("Obavijesti uključene", "Notifications on")); } catch (e) { toast("alert", e.message); } draw(); };
    if ($("#pOff")) $("#pOff").onclick = async () => { await pushUnsubscribe(); draw(); }; };
  draw();
  $("#aBatt").oninput = e => $("#aBattV").textContent = e.target.value + " %";
  $("#aSave").onclick = async () => { try { await Promise.all(T.map(r => api.settings(r.srv, {battLow: +$("#aBatt").value, staleMin: +$("#aStale").value, dog: dog().name}))); toast("check", L("Spremljeno", "Saved")); refresh(false); } catch (e) { toast("alert", e.message); } };
  $("#aTest").onclick = async () => { try { await api.test(T[0].srv); toast("check", L("Poslano: provjeri mobitel i Telegram", "Sent: check your phone and Telegram")); } catch (e) { toast("alert", e.message); } };
  if ($("#tgOn")) $("#tgOn").onclick = async () => { const s = (info[T[0].id] || {}).settings || {}, tg = tgCfg(); try { await Promise.all(T.map(r => api.settings(r.srv, {tg: s.tg ? null : {token: tg.token, chat: String(tg.chat)}}))); await refresh(false); pane(); } catch (e) { toast("alert", e.message); } };
}

/* ---------- uređaji ---------- */
function paneDev() {
  return `<div class="list card w">${trackers().map(r => `<button data-trk="${r.id}">${ic((KINDS[r.kind] || KINDS.traccar)[0])}<span class="grow"><b>${esc(r.name)}</b><br><span class="small mute">${esc((KINDS[r.kind] || KINDS.traccar)[1])}</span></span>${ic("next", "sp")}</button>`).join("")}</div>
   <div class="card w" style="margin-top:12px"><h3>${L("Dodaj uređaj", "Add a device")}</h3><div class="list">${Object.entries(KINDS).map(([k, v]) => `<button data-addkind="${k}">${ic(v[0])}<span><b>${esc(v[1])}</b><br><span class="small mute">${esc(v[2])}</span></span>${ic("plus", "sp")}</button>`).join("")}</div></div>${bridgeRec() ? "" : `<div id="fhCard" style="margin-top:12px">${fhCardHtml()}</div>`}${honest()}`;
}
function bindDev() {
  if ($("#trkPane #fhCard")) bindFhBridge();
  document.querySelectorAll("#trkPane [data-trk]").forEach(b => b.onclick = () => deviceSheet(get(b.dataset.trk)));
  document.querySelectorAll("#trkPane [data-addkind]").forEach(b => b.onclick = () => addDevice(b.dataset.addkind));
}
async function addFh(d, name = KINDS.findhub[1]) {   // Find Hub ne treba poslužitelj: bez njega se uređaj doda lokalno
  let srv = null;
  try { srv = await api.create(name, d.name); } catch (e) {}
  const F = fencesOf(d), rec = {id: uid("trk_"), c: "tracker", dog: d.id, kind: "findhub", name, fences: F, created: Date.now()};
  if (srv) { rec.srv = srv; if (F.length) api.fences(srv, F).catch(() => {}); }
  save(rec); return get(rec.id);
}
async function addDevice(kind) {
  const d = dog(), name = (KINDS[kind] || KINDS.traccar)[1];
  if (kind === "findhub") {
    if (bridgeRec() && bridgeInfo && bridgeInfo.paired && (bridgeInfo.tags || []).some(t => !t.selected)) { openFhTags(); return; }   // FindHub Guard već zna tagove
    const r = await addFh(d); window.APP.render(); deviceSheet(r, true); return;
  }
  try {
    toast("sync", L("Stvaram uređaj…", "Creating the device…"));
    const srv = await api.create(name, d.name);
    const F = fencesOf(d), r = save({id: uid("trk_"), c: "tracker", dog: d.id, kind, name, srv, fences: F, created: Date.now()});
    if (F.length) api.fences(srv, F).catch(() => {});
    window.APP.render(); deviceSheet(get(r.id || r), true);
  } catch (e) { toast("alert", e.message); }
}

/* list uređaja: upute za spajanje, ključevi, brisanje; za Meshtastic čarobnjak za postavljanje */
function deviceSheet(r, fresh) {
  if (!r) return; const url = r.srv ? osmandUrl(r.srv.ingest) : "", k = r.kind;
  const copy = (id, v) => `<div class="row"><input id="${id}" value="${esc(v)}" readonly style="flex:1;font-family:monospace;font-size:13px" translate="no"><button class="btn ghost sm" data-copy="${id}">${ic("doc")}${L("Kopiraj", "Copy")}</button></div>`;
  const guide = {
    mesh: `<div id="meshBox">${r.mesh && r.mesh.dogNum ? meshSummary(r) : `<p>${L("Trebaju ti dva Meshtastic uređaja: jedan <b>nosiš ti</b>, drugi ide <b>na psa</b>. Spoji jedan pa drugi, a aplikacija ih sama postavi za nekoliko minuta. Lokaciju psa vidi samo tvoje kućanstvo.", "You need two Meshtastic devices: one <b>you carry</b>, the other goes <b>on the dog</b>. Connect one, then the other, and the app sets them up in a few minutes. Only your household sees the dog’s location.")}</p><button class="btn" id="meshStart">${ic("radar")}${L("Pokreni postavljanje", "Start setup")}</button>`}</div>`,
    findhub: `<p>${r.bridge ? L("Lokacije ove oznake stižu na kartu same, preko FindHub Guarda. Stanje veze vidiš na vrhu Praćenja.", "This tag’s locations arrive on the map by themselves, through FindHub Guard. You can see the connection status at the top of Tracking.") : L("Lokaciju oznake vidiš u Googleovoj aplikaciji Find Hub, a ovdje je dijeliš s ukućanima i pomagačima.", "You see the tag’s location in Google’s Find Hub app and share it here with your household and helpers.")}</p>
      <a class="btn" href="${fhOpen()}" target="_blank" rel="noopener">${ic("ext")}${L("Otvori Find Hub", "Open Find Hub")}</a>
      <h3 style="margin-top:16px">${L("Podijeli oznaku", "Share the tag")}</h3>
      ${fhForm(r)}
      ${r.bridge ? "" : `<details style="margin-top:14px"><summary class="small"><b>${L("Automatski na karti (napredno)", "Automatically on the map (advanced)")}</b></summary>
       <p class="small">${L("Za lokacije na ovoj karti, zone i obavijesti treba ti dodatni program prijavljen u tvoj Google račun, koji ih prosljeđuje na URL ispod:", "To get locations on this map, zones and alerts, you need an additional app signed in to your Google account that forwards them to the URL below:")}</p>
       <ul class="small"><li>${L("<b>FindHub Guard</b> (Android): Postavke oznake → Proslijeđivanje lokacija.", "<b>FindHub Guard</b> (Android): tag settings → Forward locations.")}</li><li>${L("<b>GoogleFindMyTools</b> (računalo ili Raspberry Pi), OsmAnd protokol.", "<b>GoogleFindMyTools</b> (computer or Raspberry Pi), OsmAnd protocol.")}</li></ul>${r.srv ? copy("dUrl", url) : `<p class="small mute">${L("Za automatsku kartu dodaj zaseban GPS tragač (Traccar/OsmAnd) i kopiraj URL odande.", "For the automatic map, add a separate GPS tracker (Traccar/OsmAnd) and copy the URL from there.")}</p>`}</details>`}`,
    pawtrack: `<p>${L("U PawTracku otvori ljubimca → Uredi → „Proslijedi lokacije (OsmAnd URL)” i zalijepi:", "In PawTrack open the pet → Edit → “Forward positions (OsmAnd URL)” and paste:")}</p>${copy("dUrl", url)}<p class="small mute">${L("Svaka Meshtastic pozicija koju PawTrack primi stiže i ovdje, s baterijom.", "Every Meshtastic position PawTrack receives also arrives here, with battery.")}</p>`,
    traccar: `<p>${L("U aplikaciji Traccar Client (ili tragaču s OsmAnd protokolom) upiši:", "In the Traccar Client app (or a tracker using the OsmAnd protocol) enter:")}</p><label class="f">${L("Adresa poslužitelja", "Server URL")}</label>${copy("dSrv", osmandBase())}<label class="f">${L("Oznaka uređaja (tajna)", "Device identifier (secret)")}</label>${copy("dId", r.srv ? r.srv.ingest : "")}<p class="small mute">${L("Ili jedan URL za uređaje koji traže cijelu adresu:", "Or a single URL for devices that want the full address:")}</p>${copy("dUrl", url)}`,
    phone: `<p>${L("Ovaj mobitel šalje svoju lokaciju dok je aplikacija otvorena (Praćenje → Uživo). Za stalno slanje u pozadini koristi Traccar Client s istim podacima.", "This phone sends its location while the app is open (Tracking → Live). For continuous background sending use Traccar Client with the same details.")}</p>${copy("dUrl", url)}`
  }[k] || "";
  openSheet(r.name, `${fresh ? `<div class="fb show up">${L("Uređaj je dodan. Spoji ga prema uputama ispod.", "The device has been added. Connect it using the instructions below.")}</div>` : ""}
    <div class="card w" style="margin-top:10px">${guide}</div>
    <div class="card w" style="margin-top:12px"><label class="f" for="dName">${L("Naziv", "Name")}</label><div class="row"><input id="dName" value="${esc(r.name)}" maxlength="60" style="flex:1"><button class="btn ghost sm" id="dRen">${L("Spremi", "Save")}</button></div>
     <div class="row wrapr" style="margin-top:12px">${r.srv ? `<button class="btn ghost sm" id="dRot">${ic("sync")}${L("Novi tajni ključ za slanje", "New secret sending key")}</button>` : ""}<button class="btn ghost sm" id="dDel" style="color:#e5484d">${ic("trash")}${L("Obriši uređaj i lokacije", "Delete device and locations")}</button></div>
     <p class="small mute" style="margin-top:8px">${L("Novi ključ prekida slanje sa starih postavki (npr. ako je URL procurio). Nakon toga upiši novi URL u uređaj.", "A new key stops sending from the old settings (e.g. if the URL leaked). Then enter the new URL in the device.")}</p></div>`);
  document.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => { const v = $("#" + b.dataset.copy).value; navigator.clipboard.writeText(v).then(() => toast("check", L("Kopirano", "Copied"))); });
  $("#dRen").onclick = () => { const n = $("#dName").value.trim(); if (!n) return; save(Object.assign({}, get(r.id), {name: n})); if (r.srv) api.settings(r.srv, {name: n}).catch(() => {}); toast("check", L("Spremljeno", "Saved")); };
  if ($("#dRot")) $("#dRot").onclick = async () => { if (!await confirmBox(L("Napraviti novi ključ? Uređaj će prestati slati dok ne upišeš novi URL.", "Create a new key? The device will stop sending until you enter the new URL."), L("Novi ključ", "New key"))) return; try { const j = await api.rotate(r.srv); save(Object.assign({}, get(r.id), {srv: Object.assign({}, r.srv, {ingest: j.ingest})})); deviceSheet(get(r.id)); toast("check", L("Novi ključ spremljen", "New key saved")); } catch (e) { toast("alert", e.message); } };
  $("#dDel").onclick = async () => { if (!await confirmBox(L(`Obrisati „${r.name}” i sve njegove lokacije s poslužitelja? Ovo se ne može poništiti.`, `Delete “${r.name}” and all its locations from the server? This can’t be undone.`), L("Obriši", "Delete"))) return; try { if (r.srv) await api.del(r.srv); } catch (e) {} { const br = bridgeRec(); if (br && r.bridge) await api.fhSelection(br, [{tag: r.bridge.tag, name: r.name, selected: false}]).catch(() => {}); } remove(r.id); local.set("meshQ_" + r.id, []); closeSheet(); window.APP.render(); toast("check", L("Uređaj obrisan", "Device deleted")); };
  if (k === "findhub") bindFh(r);
  if (k === "mesh") bindMesh(r);
}
/* Find Hub: poveznica „Podijeli lokaciju predmeta” (sprema se u zapis uređaja, pa je vide svi ukućani) */
function fhForm(r, lost) {   // lost: u potrazi treba karta, pa pozivnica za suvlasništvo ne zauzima mjesto
  const left = lost && r.fhKind === "own" ? 0 : fhLeft(r), own = r.fhKind === "own", expired = r.fhLink && !fhLeft(r);
  return `<div class="fhbox" data-fh="${r.id}"${lost ? " data-lost" : ""}>${left ? `<p class="small"><span class="tag b">${fhLeftTxt(r)}</span> ${own ? L("Pozivnica za suvlasništvo: radi za jednu osobu.", "Shared-ownership invitation: works for one person.") : ""}</p>
     <div class="row wrapr"><a class="btn" href="${esc(r.fhLink)}" target="_blank" rel="noopener" translate="no">${ic(own ? "user" : "pin")}${own ? L("Prihvati u Find Hubu", "Accept in Find Hub") : L("Lokacija u Find Hubu", "Location in Find Hub")}</a><button class="btn ghost sm" data-fhshare>${ic("share")}${own ? L("Pošalji ukućaninu", "Send to a household member") : L("Podijeli", "Share")}</button><button class="btn ghost sm" data-fhclear>${L("Ukloni", "Remove")}</button></div>
     <p class="small mute" style="margin-top:6px">${own ? L("Kad je ukućanin otvori i prihvati, potvrdi dijeljenje u Find Hubu. Nakon toga oznaku vidi u svom Find Hubu dok ne prestaneš dijeliti. Za još ukućana napravi novu pozivnicu.", "After a household member opens and accepts it, confirm the sharing in Find Hub. They then see the tag in their own Find Hub until you stop sharing. For more people, create a new invitation.") : L("Otvara se uz prijavu bilo kojim Google računom.", "It opens after signing in with any Google account.")}</p>`
    : `${expired ? `<div class="alert">${ic("alert")}<div>${L("Pohranjena poveznica iz Find Huba je istekla. Napravi novu u Find Hubu i zalijepi je ovdje.", "The saved Find Hub link has expired. Create a new one in Find Hub and paste it here.")}</div></div>` : ""}<ol class="small" style="margin:0 0 10px">
      <li>${lost ? L("U Find Hubu odaberi oznaku i dodirni <b>Podijeli lokaciju predmeta</b> (Share item location). Vrijedi 7 dana, a ponudi se kad oznaka nije u blizini.", "In Find Hub, pick the tag and tap <b>Share item location</b>. It’s valid for 7 days and is offered when the tag isn’t nearby.") : L("U Find Hubu odaberi oznaku pa dodirni <b>Podijeli vlasništvo</b> (Share ownership) za ukućanina, ili <b>Podijeli lokaciju predmeta</b> (Share item location) za pomagače kad pas nestane.", "In Find Hub, pick the tag and tap <b>Share ownership</b> for a household member, or <b>Share item location</b> for helpers when the dog is missing.")}</li>
      <li>${L("Na popisu aplikacija odaberi <b>Paw to Paw</b> (ako je instaliran na početnom zaslonu), ili kopiraj poveznicu i dodirni Zalijepi.", "In the list of apps choose <b>Paw to Paw</b> (if it’s installed on your home screen), or copy the link and tap Paste.")}</li></ol>
     <button class="btn" data-fhpaste>${ic("doc")}${L("Zalijepi iz Find Huba", "Paste from Find Hub")}</button>
     <label class="f" for="fhLink_${r.id}">${L("Poruka ili poveznica iz Find Huba", "Message or link from Find Hub")}</label>
     <div class="row"><input id="fhLink_${r.id}" type="text" inputmode="url" autocomplete="off" placeholder="https://findhub.app.google/…" style="flex:1" translate="no"><button class="btn ghost sm" data-fhsave>${L("Spremi", "Save")}</button></div>
     <div class="row wrapr small" data-fhkinds style="margin-top:6px;display:none"><span>${L("Što si podijelio/la?", "What did you share?")}</span><label class="chk"><input type="radio" name="fhk_${r.id}" value="own">${L("Suvlasništvo (24 h)", "Ownership (24 h)")}</label><label class="chk"><input type="radio" name="fhk_${r.id}" value="loc" checked>${L("Lokacija (7 dana)", "Location (7 days)")}</label></div>`}</div>`;
}
function bindFh(r) {
  document.querySelectorAll(`[data-fh="${r.id}"]`).forEach(box => {
    const lost = "lost" in box.dataset, redraw = () => { const x = get(r.id); box.outerHTML = fhForm(x, lost); bindFh(x); };
    const sv = box.querySelector("[data-fhsave]"), sh = box.querySelector("[data-fhshare]"), cl = box.querySelector("[data-fhclear]"), pa = box.querySelector("[data-fhpaste]"), inp = box.querySelector("input[type=text]"), kinds = box.querySelector("[data-fhkinds]");
    /* vrsta se prepozna iz poruke; pita se samo kad je zalijepljena gola poveznica */
    const look = () => { const p = fhParse(inp.value); if (p.kind) box.querySelector(`input[value="${p.kind}"]`).checked = true; kinds.style.display = lost || p.kind || !fhOkUrl(p.url) ? "none" : ""; return p; };
    if (inp) inp.addEventListener("input", look);
    if (pa) pa.onclick = async () => {
      let v = ""; try { v = await navigator.clipboard.readText(); } catch (e) {}
      if (!v.trim()) { inp.focus(); toast("alert", L("Preglednik nije dao pristup međuspremniku. Zalijepi poveznicu u polje ispod.", "The browser didn’t allow access to the clipboard. Paste the link into the field below.")); return; }
      inp.value = v.replace(/\s+/g, " ").trim().slice(0, 1000); const p = look();
      if (!fhOkUrl(p.url) || p.kind || lost) sv.click(); else toast("pin", L("Odaberi što si podijelio/la pa dodirni Spremi.", "Choose what you shared, then tap Save."));
    };
    if (sv) sv.onclick = () => { const p = fhParse(inp.value);
      if (!fhOkUrl(p.url)) { toast("alert", L("U tekstu nema poveznice iz Find Huba (https://findhub.app.google/… ili https://…google.com/…).", "There’s no Find Hub link in the text (https://findhub.app.google/… or https://…google.com/…).")); return; }
      if (lost && p.own) { toast("alert", L("Ovo je pozivnica za suvlasništvo i radi samo za jednu osobu. Za pomagače u Find Hubu odaberi „Podijeli lokaciju predmeta”.", "This is a shared-ownership invitation and works for only one person. For helpers, choose “Share item location” in Find Hub.")); return; }
      const kind = lost ? "loc" : (box.querySelector(`input[name="fhk_${r.id}"]:checked`) || {}).value === "own" ? "own" : "loc";
      fhStore(get(r.id), p.url, kind); redraw(); };
    if (sh) sh.onclick = () => { const x = get(r.id), d = get(x.dog) || dog(), txt = (x.fhKind === "own" ? L(`Dodaj oznaku psa ${d.name} u svoj Find Hub (poveznica vrijedi 24 sata):`, `Add ${d.name}’s tag to your Find Hub (the link is valid for 24 hours):`) : L(`Pomozite pronaći psa ${d.name}! Lokacija oznake u Google Find Hubu:`, `Help find ${d.name}! The tag’s location in Google Find Hub:`)) + " " + x.fhLink;
      (navigator.share ? navigator.share({text: txt}) : navigator.clipboard.writeText(txt).then(() => toast("check", L("Kopirano", "Copied")))).catch(() => {}); };
    if (cl) cl.onclick = () => { const x = Object.assign({}, get(r.id)); delete x.fhLink; delete x.fhAt; delete x.fhKind; save(x); redraw(); };
  });
}
function fhStore(r, url, kind) {
  save(Object.assign({}, r, {fhLink: url, fhAt: Date.now(), fhKind: kind}));
  toast("check", kind === "own" ? L("Spremljeno. Ukućani vide pozivnicu na kartici oznake.", "Saved. Your household sees the invitation on the tag’s card.") : L("Spremljeno. Ukućani je vide u „Pas se izgubio”.", "Saved. Your household sees it under “Dog is lost”."));
}
/* poveznica podijeljena izravno iz aplikacije Find Hub (Podijeli → Paw to Paw; manifest share_target) */
export function fhReceive(text) {
  const p = fhParse(text); if (!fhIsHub(p.url) || !dogs().length) return false;
  const byTag = fhMatch(p.words, list("tracker", r => r.kind === "findhub" && get(r.dog))), d0 = byTag ? get(byTag.dog) : fhMatch(p.words, dogs()) || dog();
  const opts = dogs().flatMap(d => { const T = trackers(d).filter(r => r.kind === "findhub");
    return T.map(r => ({v: d.id + "|" + r.id, l: `${d.name} · ${r.name}`, d: d.id, r: r.id})).concat({v: d.id + "|", l: `${d.name} · ${L("nova oznaka", "new tag")}`, d: d.id, r: ""}); });
  const sel = opts.find(o => byTag && o.r === byTag.id) || opts.find(o => o.d === d0.id);
  openSheet(L("Poveznica iz Find Huba", "Link from Find Hub"), `<div class="card w">
    <label class="f" for="fhrTo">${L("Za koju oznaku?", "For which tag?")}</label><select id="fhrTo" translate="no">${opts.map(o => `<option value="${esc(o.v)}" ${o === sel ? "selected" : ""}>${esc(o.l)}</option>`).join("")}</select>
    <p class="f" style="margin-top:12px">${L("Što si podijelio/la?", "What did you share?")}</p>
    <label class="chk"><input type="radio" name="fhrK" value="loc" ${p.kind !== "own" ? "checked" : ""}><span>${L("<b>Lokacija</b>: karta za ukućane i pomagače, 7 dana", "<b>Location</b>: a map for household and helpers, 7 days")}</span></label>
    <label class="chk"><input type="radio" name="fhrK" value="own" ${p.kind === "own" ? "checked" : ""}><span>${L("<b>Suvlasništvo</b>: pozivnica za jednog ukućanina, 24 sata", "<b>Ownership</b>: an invitation for one household member, 24 hours")}</span></label>
    <button class="btn" id="fhrSave" style="margin-top:14px">${ic("check")}${L("Spremi", "Save")}</button></div>`);
  $("#fhrSave").onclick = async e => {
    e.currentTarget.disabled = true;
    const [did, rid] = $("#fhrTo").value.split("|"), kind = $('input[name="fhrK"]:checked').value;
    if (dog().id !== did) setDog(did);
    const r = get(rid) || await addFh(get(did)); fhStore(r, p.url, kind); deviceSheet(get(r.id));
  };
  return true;
}
function meshSummary(r) {
  const m = r.mesh;
  return `<div class="row wrapr" style="margin-bottom:10px"><button class="btn" id="meshLive">${ic("radar")}${L("Prati uživo", "Track live")}</button></div>
   ${m.lost ? `<div class="alert">${ic("alert")}<div>${L("Uključen je profil potrage (lokacija svake minute), pa se baterija brže troši. Isključi ga u praćenju uživo.", "The search profile is on (location every minute), so the battery drains faster. Turn it off in live tracking.")}</div></div>` : ""}<p><b>${L("Ogrlica je postavljena", "The collar is set up")}</b> · ${esc(m.region)} · ${esc(m.preset)} · ${L("profil", "profile")} ${esc(profName(m.profile))}</p>
   <ul class="small"><li>${L("Privatni kanal", "Private channel")}: <b translate="no">${esc(m.chName)}</b></li><li>${L("Bluetooth PIN ogrlice", "Collar Bluetooth PIN")}: <b translate="no">${esc(m.pin)}</b></li>${m.ownerPin ? `<li>${L("Bluetooth PIN tvog uređaja", "Your device’s Bluetooth PIN")}: <b translate="no">${esc(m.ownerPin)}</b></li>` : ""}<li>${L("Zvono za potragu", "Search ring")}: ${m.canRing ? L("da (ogrlica ima zujalicu)", "yes (the collar has a buzzer)") : L("ne (nema zujalice)", "no (no buzzer)")}</li></ul>
   <button class="btn ghost sm" id="meshJoin">${ic("plus")}${L("Dodaj uređaj ukućanina", "Add a household member’s device")}</button>
   ${m.url ? `<details class="small" style="margin-top:10px"><summary>${L("Poveznica kanala za Meshtastic aplikaciju", "Channel link for the Meshtastic app")}</summary><p>${L("Za uređaj koji nije kraj tebe: tko je otvori u Meshtastic aplikaciji, dobije isti kanal i vidi psa. Šalji je samo ukućanima.", "For a device that isn’t with you: whoever opens it in the Meshtastic app gets the same channel and sees the dog. Send it only to your household.")}</p><div class="row"><input id="mUrl" value="${esc(m.url)}" readonly style="flex:1;font-size:12px" translate="no"><button class="btn ghost sm" data-copy="mUrl">${ic("doc")}${L("Kopiraj", "Copy")}</button></div></details>` : ""}
   <button class="btn ghost sm" id="meshAgain" style="margin-top:10px">${L("Ponovno postavi", "Set up again")}</button>`;
}
const profName = p => ({save: L("Štednja", "Saver"), balanced: L("Uravnoteženo", "Balanced"), walk: L("Šetnja / potraga", "Walk / search")}[p] || p);

/* postavljanje ogrlice i vlasnikovog uređaja radi Meshtastic konektor; aplikacija sprema samo rezultat */
const MESH_KEYS = {dogKey: "s", ownerKey: "s", ownerPin: "s", slot: "n", region: "s", preset: "s", profile: "s", chName: "s", psk: "s", pin: "s", url: "s", canRing: "b", dogNum: "n", ownerNum: "n"};
function meshResult(m) {
  const o = {};
  for (const [k, t] of Object.entries(MESH_KEYS)) { const v = m && m[k];
    if (t === "s" && typeof v === "string") o[k] = v.slice(0, 400); else if (t === "b") o[k] = !!v; else if (t === "n" && Number.isInteger(v) && v > 0) o[k] = v; }
  return o.dogNum && o.chName ? Object.assign(o, {at: Date.now()}) : null;
}
/* privatni kanal koji kućanstvo već ima: od ove ogrlice (ponovno postavljanje) ili od drugog psa, da jedan uređaj prati sve */
function meshNet(r) {
  const own = r.mesh && r.mesh.psk ? r : null, x = own || list("tracker", y => y.kind === "mesh" && y.mesh && y.mesh.dogNum && y.mesh.psk).sort((a, b) => (b.mesh.at || 0) - (a.mesh.at || 0))[0];
  if (!x) return {};
  const {chName, psk, pin, region, preset, slot, ownerNum, ownerPin} = x.mesh;
  return {net: {chName, psk, pin, region, preset, slot, ownerNum, ownerPin}, reuse: own ? "" : (get(x.dog) || {}).name || x.name};
}
function bindMesh(r) {
  const box = $("#meshBox"); if (!box) return;
  const on = (id, fn) => { const b = box.querySelector(id); if (b) b.onclick = fn; };
  on("#meshStart", () => meshWizard(r)); on("#meshAgain", () => meshWizard(get(r.id)));
  on("#meshLive", () => { closeSheet(); openMeshDock(); });
  on("#meshJoin", () => { const x = get(r.id); closeMeshDock();
    meshFrame(box, "join", Object.assign({dog: dog().name, person: L("Ukućanin", "Household"), dogNum: x.mesh.dogNum}, meshNet(x)), m => { if (m.type === "joined") toast("check", L("Uređaj ukućanina je dodan", "Household device added")); }); });
}
function meshWizard(r) {
  const box = $("#meshBox"), d = dog(), m0 = r.mesh || {};
  closeMeshDock();   // uređaj može biti spojen samo na jednom mjestu
  meshFrame(box, "setup", Object.assign({dog: d.name, person: (window.CORE.person() || {}).name || L("Vlasnik", "Owner"), region: m0.region, preset: m0.preset, profile: m0.profile}, meshNet(r)), m => {
    if (m.type === "fix") { const x = get(r.id); if (x) meshTake(x, m.fix); return; }
    if (m.type === "done") { if (m.live) { closeSheet(); openMeshDock(); } else { box.innerHTML = meshSummary(get(r.id)); bindSum(); } return; }
    if (m.type !== "saved") return; const mesh = meshResult(m.mesh); if (!mesh) return;
    save(Object.assign({}, get(r.id), {mesh})); if (r.srv) api.settings(r.srv, {dog: d.name}).catch(() => {});
    toast("check", L("Ogrlica je postavljena", "The collar is set up"));   // okvir ostaje: konektor još provjerava čuju li se uređaji
  });
  const bindSum = () => { box.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => navigator.clipboard.writeText($("#" + b.dataset.copy).value).then(() => toast("check", L("Kopirano", "Copied")))); bindMesh(get(r.id)); };
}

/* ---------- pas se izgubio ---------- */
async function lostMode() {
  const d = dog(), T = trackers(d), r = T.find(x => x.srv && info[x.id] && info[x.id].last) || T.find(x => x.srv), last = r && info[r.id] && info[r.id].last;
  const phone = local.get("lostPhone", "");
  const noLive = T.every(x => !x.srv || (x.kind === "findhub" && !x.bridge && info[x.id] && !info[x.id].err && !info[x.id].last));
  /* bez ijedne lokacije kod nas poveznica uživo bila bi prazna karta: tada je Find Hub glavni način */
  const fhCards = T.filter(x => x.kind === "findhub").map(x => `<div class="card w" style="margin-top:12px"><h3>${ic("pin")}Google Find Hub${T.filter(y => y.kind === "findhub").length > 1 ? ": " + esc(x.name) : ""}</h3>${fhForm(x, true)}<a class="btn ghost sm" href="${fhOpen()}" target="_blank" rel="noopener" style="margin-top:10px">${ic("ext")}${L("Otvori Find Hub", "Open Find Hub")}</a></div>`).join("");
  openSheet(L("Pas se izgubio", "Dog is lost"), `<div class="fb show down"><b>${L("Ostani miran. Psi koji se izgube najčešće su blizu mjesta nestanka i skrivaju se.", "Stay calm. Lost dogs are usually close to where they went missing and often hide.")}</b></div>
    <ol class="small" style="margin-top:10px"><li>${L("Pozovi psa veselim glasom i čučni; ne trči za njim.", "Call the dog in a happy voice and crouch down; don’t chase.")}</li><li>${L("Podijeli poveznicu uživo s ukućanima i susjedima koji pomažu tražiti.", "Share the live link with household members and neighbours who help search.")}</li><li>${L("Javi skloništu, veterinarima u blizini i prijavi nestanak.", "Tell the shelter and nearby vets, and report the loss.")}</li></ol>
    ${last ? "" : fhCards}
    ${noLive ? "" : `<div class="card w" style="margin-top:12px"><h3>${ic("share")}${L("Poveznica uživo za pomagače", "Live link for helpers")}</h3><p class="small mute">${L("Svatko s poveznicom vidi lokaciju psa sljedećih 24 sata. Možeš je opozvati.", "Anyone with the link sees the dog’s location for the next 24 hours. You can revoke it.")}</p>
     <div id="lShare"><button class="btn" id="lMake">${L("Napravi poveznicu", "Create link")}</button></div></div>`}
    ${last ? fhCards : ""}
    ${T.some(x => x.kind === "mesh" && x.mesh && x.mesh.dogNum) ? `<div class="card w" style="margin-top:12px"><h3>${ic("radar")}Meshtastic</h3><p class="small mute">${L("Spoji uređaj koji nosiš pa odaberi „Potraga: svake minute”, a ako ogrlica ima zujalicu i „Zvoni”. Radi i bez interneta.", "Connect the device you carry, then choose “Search: every minute”, and “Ring” if the collar has a buzzer. It works without internet too.")}</p><button class="btn" id="lMesh">${ic("radar")}${L("Spoji uređaj", "Connect device")}</button></div>` : ""}
    <div class="card w" style="margin-top:12px"><h3>${ic("doc")}${L("Plakat i prijava", "Poster and report")}</h3>
     <label class="f" for="lPhone">${L("Kontakt telefon", "Contact phone")}</label><input id="lPhone" type="tel" value="${esc(phone)}" placeholder="+385…">
     <label class="f" for="lWhere">${L("Gdje i kada je zadnji put viđen", "Where and when last seen")}</label><input id="lWhere" value="${last ? esc(L(`Zadnja lokacija: ${when(last.t)}`, `Last location: ${when(last.t)}`)) : ""}">
     <div class="row wrapr" style="margin-top:12px"><button class="btn" id="lPoster">${L("Napravi plakat", "Make a poster")}</button><button class="btn ghost" id="lVsk">vratisekuci.com</button></div>
     <p class="small mute" style="margin-top:6px">${L("„vratisekuci.com” je hrvatski servis za izgubljene i pronađene ljubimce: tekst prijave se kopira, a ti ga zalijepiš u njihov obrazac.", "“vratisekuci.com” is a Croatian lost-and-found pet service: the report text is copied and you paste it into their form. Elsewhere, use your local shelter and lost-pet groups.")}</p></div>`);
  T.filter(x => x.kind === "findhub").forEach(bindFh);
  if ($("#lMesh")) $("#lMesh").onclick = () => { closeSheet(); openMeshDock(); };
  const shareUrl = tok => location.origin + "/p.html#" + tok;
  if ($("#lMake")) $("#lMake").onclick = async () => { if (!r) { toast("alert", L("Nema uređaja za praćenje", "No tracking device")); return; } try { const j = await api.share(r.srv, 24), u = shareUrl(j.token);
    $("#lShare").innerHTML = `<div class="row"><input id="lUrl" value="${esc(u)}" readonly style="flex:1" translate="no"><button class="btn ghost sm" id="lCopy">${ic("doc")}</button></div><div class="row wrapr" style="margin-top:8px"><button class="btn" id="lSend">${ic("share")}${L("Podijeli", "Share")}</button><button class="btn ghost sm" id="lRevoke">${L("Opozovi", "Revoke")}</button></div>`;
    $("#lCopy").onclick = () => navigator.clipboard.writeText(u).then(() => toast("check", L("Kopirano", "Copied")));
    $("#lSend").onclick = () => (navigator.share ? navigator.share({text: L(`Pomozite pronaći psa ${d.name}! Lokacija uživo:`, `Help find ${d.name}! Live location:`) + " " + u}) : navigator.clipboard.writeText(u)).catch(() => {});
    $("#lRevoke").onclick = async () => { await api.unshare(r.srv).catch(() => {}); $("#lShare").innerHTML = `<p class="mute">${L("Poveznica je opozvana.", "The link has been revoked.")}</p>`; };
  } catch (e) { toast("alert", e.message); } };
  const report = () => { const ph = $("#lPhone").value.trim(); local.set("lostPhone", ph);
    return L(`IZGUBLJEN PAS: ${d.name}\nPasmina: ${d.breed || "-"}\nSpol: ${d.sex === "f" ? "ženka" : "mužjak"}${d.color ? "\nBoja: " + d.color : ""}${d.chip ? "\nČip: " + d.chip : ""}\n${$("#lWhere").value}\nKontakt: ${ph}`,
      `LOST DOG: ${d.name}\nBreed: ${breedName(d.breed) || "-"}\nSex: ${d.sex === "f" ? "female" : "male"}${d.color ? "\nColour: " + d.color : ""}${d.chip ? "\nMicrochip: " + d.chip : ""}\n${$("#lWhere").value}\nContact: ${ph}`); };
  $("#lVsk").onclick = () => { navigator.clipboard.writeText(report()).catch(() => {}); toast("check", L("Tekst prijave kopiran", "Report text copied")); window.open("https://vratisekuci.com/nova-prijava", "_blank", "noopener"); };
  $("#lPoster").onclick = async () => { const blob = await poster(d, $("#lPhone").value.trim(), $("#lWhere").value); local.set("lostPhone", $("#lPhone").value.trim()); const f = new File([blob], `${d.name}-${L("izgubljen", "lost")}.png`, {type: "image/png"});
    if (navigator.canShare && navigator.canShare({files: [f]})) navigator.share({files: [f]}).catch(() => {}); else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name; a.click(); } };
}
async function poster(d, phone, where) {
  const W = 1240, H = 1754, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), F = "Nunito, 'Segoe UI', Roboto, Arial, sans-serif";
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = "#e5484d"; x.fillRect(0, 0, W, 260);
  x.fillStyle = "#fff"; x.font = `900 150px ${F}`; x.textAlign = "center"; x.fillText(L("IZGUBLJEN PAS", "LOST DOG"), W / 2, 190);
  let img = null; try { const src = d.photo || d.photoThumb; if (src) { img = new Image(); img.src = typeof src === "string" ? src : URL.createObjectURL(src); await img.decode(); } } catch (e) { img = null; }
  if (!img) { try { const m = await window.dog3dReady(); if (m) { const u = await m.thumb(window.D.lookFor(d), "sit", 900); if (u) { img = new Image(); img.src = u; await img.decode(); } } } catch (e) { img = null; } }
  if (img) { const s = Math.min(1000 / img.width, 820 / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, (W - w) / 2, 300 + (820 - h) / 2, w, h); }
  x.fillStyle = "#16213a"; x.font = `900 120px ${F}`; x.fillText(d.name, W / 2, 1250);
  x.font = `700 52px ${F}`; x.fillText([breedName(d.breed), d.color].filter(Boolean).join(" · "), W / 2, 1330);
  x.font = `600 44px ${F}`; x.fillStyle = "#3a4560"; x.fillText(where || "", W / 2, 1410);
  x.fillStyle = "#16213a"; x.fillRect(80, 1470, W - 160, 180); x.fillStyle = "#ffb2a3"; x.font = `900 96px ${F}`; x.fillText(phone || "", W / 2, 1595);
  x.fillStyle = "#3a4560"; x.font = `700 34px ${F}`; x.fillText(L("Ne trči za psom. Javi se na broj iznad. Hvala!", "Please don’t chase the dog. Call the number above. Thank you!"), W / 2, 1712);
  return new Promise(res => c.toBlob(res, "image/png"));
}

/* kartica na Danas: zadnja lokacija */
export function trackCardToday() {
  const T = trackers(); if (!T.length) return "";
  return `<a class="card w" href="#pracenje" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;margin-top:12px">${ic("pin")}<span class="grow"><b>${L("Praćenje", "Tracking")}</b><br><span class="small mute">${T.length} ${L(T.length === 1 ? "uređaj" : "uređaja", T.length === 1 ? "device" : "devices")}</span></span>${ic("next")}</a>`;
}
