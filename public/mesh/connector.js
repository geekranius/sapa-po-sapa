/* Paw to Paw Meshtastic konektor · GPL-3.0-or-later (vidi /mesh/LICENSE)
   Zaseban program: s aplikacijom Paw to Paw razgovara samo JSON porukama (window.postMessage, ista adresa).
   Aplikacija → konektor: {src:"paw-app", type:"init", op:"setup"|"join"|"live", lang:"hr"|"en", data}, {type:"stop"}
   Konektor → aplikacija: {src:"paw-mesh", type:"ready"|"height"|"saved"|"joined"|"done"|"fix"|"battery"|"num"|"profile"|"live", …}
     setup: data {dog, person, region, preset, profile, net, reuse} → saved {mesh: {region, preset, slot, profile, chName, psk, pin, canRing, dogNum, dogKey, ownerNum, ownerKey, ownerPin, url}}, zatim done {live}
            net = {chName, psk, pin, region, preset, slot, ownerNum, ownerPin} postojećeg privatnog kanala kućanstva (drugi pas, ponovno postavljanje); reuse = ime psa čiji je
     join:  data {dog, person, net}                 → joined (još jedan uređaj ukućanina na istom kanalu)
     live:  data {dogs: [{num, key, name, canRing, profile, lost}], ownerNum, ownerKey}
            → live {on}, fix {num, fix: {lat, lon, t, …}}, battery {num, b}, num {num, now} (ogrlica ima nov broj čvora), profile {num, lost} */
import { L, setLang } from "./l10n.js";
import * as M from "./mesh.js";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[m]));
const embedded = window.parent !== window;
const post = m => { if (embedded) parent.postMessage(Object.assign({src: "paw-mesh"}, m), location.origin); };
const sup = M.meshSupport();
const REGIONS = ["EU_868", "EU_433", "US", "ANZ", "IN", "JP", "KR", "TW", "RU", "CN", "MY_919", "SG_923", "PH_915", "NZ_865", "TH", "BR_902"];
const profName = p => ({save: L("Štednja", "Saver"), balanced: L("Uravnoteženo", "Balanced"), walk: L("Šetnja / potraga", "Walk / search")}[p] || p);

/* visina za iframe u aplikaciji */
new ResizeObserver(() => post({type: "height", h: Math.ceil(document.documentElement.getBoundingClientRect().height)})).observe(document.documentElement);

let started = false, liveConn = null, busy = null;
addEventListener("message", e => {
  if (e.origin !== location.origin || e.source !== parent || !e.data || e.data.src !== "paw-app") return;
  if (e.data.type === "init" && !started) { started = true; setLang(e.data.lang); ({live, join}[e.data.op] || setup)(e.data.data || {}); }
  if (e.data.type === "stop") stopLive();
});
addEventListener("pagehide", () => { if (liveConn) liveConn.stop().catch(() => {}); if (busy) busy.close().catch(() => {}); });
if (embedded) post({type: "ready"});
else {
  setLang(new URLSearchParams(location.search).get("lang") || (navigator.language || "").slice(0, 2));
  app.innerHTML = `<h2>Meshtastic · Paw to Paw</h2><p>${L("Ovaj modul postavlja Meshtastic ogrlicu i prima njezine lokacije. Otvara se iz aplikacije Paw to Paw: Praćenje → Meshtastic.", "This module sets up a Meshtastic collar and receives its locations. It opens from the Paw to Paw app: Tracking → Meshtastic.")}</p><p><a class="btn" href="/#pracenje">${L("Otvori aplikaciju", "Open the app")}</a></p>`;
}

const say = (m, cls) => { const p = $("#mSay"); if (p) { p.textContent = m; p.className = cls || "small mute"; } };
const log = m => { const l = $("#mLog"); if (l) { l.textContent += "• " + m + "\n"; l.scrollTop = 1e6; } say(m); };
/* gumbi za spajanje: Bluetooth je glavni, USB rezerva (ili jedini gdje Bluetootha nema) */
const conBtns = (id, label) => `<div class="row">${sup.bt ? `<button class="btn" data-con="bt" data-for="${id}">${label}</button>` : ""}${sup.usb ? `<button class="btn ${sup.bt ? "ghost sm" : ""}" data-con="usb" data-for="${id}">${sup.bt ? L("USB kabelom", "Via USB cable") : label + " (USB)"}</button>` : ""}</div>`;
const statusBox = () => `<p id="mSay" class="small mute" role="status" aria-live="polite"></p><progress id="mBar" hidden></progress><details class="small mute"><summary>${L("Detalji", "Details")}</summary><pre id="mLog" class="log"></pre></details>`;
const lock = on => { $$("button, select, input").forEach(x => x.disabled = on); const b = $("#mBar"); if (b) b.hidden = !on; };
const tips = () => `<details class="small"><summary>${L("Uređaj se ne vidi na popisu ili se ne spaja?", "Device not listed or won’t connect?")}</summary><ul>
  <li>${L("Otvori Meshtastic aplikaciju i ondje ga odspoji. Uređaj se može spojiti samo s jednom aplikacijom.", "Open the Meshtastic app and disconnect it there. A device can only be connected to one app at a time.")}</li>
  <li>${L("Uključi Bluetooth i drži uređaj uz mobitel. Ogrlicu probudi pritiskom na tipku.", "Turn on Bluetooth and hold the device next to your phone. Wake the collar by pressing its button.")}</li>
  <li>${L("Kad te pita za PIN: broj sa zaslona uređaja, a za uređaj bez zaslona 123456.", "When asked for a PIN: the number on the device screen, or 123456 for a device without a screen.")}</li></ul></details>`;
/* spoji uređaj i napravi fn(c); grešku pokaže riječima što napraviti, a isti uređaj se može probati ponovno */
function bindCon(id, fn) {
  $$(`[data-for="${id}"]`).forEach(b => b.onclick = async () => {
    const kind = b.dataset.con; lock(true);
    try {
      say(L("Odaberi uređaj u prozoru preglednika…", "Choose the device in the browser window…"));
      const h = await M.pick(kind); busy = await M.connect(h, say); await fn(busy);
    } catch (e) { if (busy) await busy.close(); lock(false); const m = M.explain(e, kind); if (m) log("⚠ " + m); say(m || "", m ? "warn" : ""); }
    finally { busy = null; }
  });
}
const unsupported = () => { app.innerHTML = `<p class="warn">${esc(M.meshHint())}</p>`; };
const preload = () => M.meshLib().catch(() => {});   // da odabir uređaja krene odmah na dodir

/* regija prema vremenskoj zoni; samo prijedlog za nov uređaj, korisnik je vidi i može promijeniti */
function guessRegion() {
  let z = ""; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  if (/^Europe\/(Moscow|Samara|Volgograd|Saratov|Kirov|Ulyanovsk|Astrakhan)/.test(z)) return "RU";
  if (/^Europe\//.test(z)) return "EU_868";
  if (/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Maceio|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Santarem|Noronha)/.test(z)) return "BR_902";
  if (/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|Indiana|Kentucky)|Pacific\/Honolulu)/.test(z)) return "US";
  return {"Pacific/Auckland": "NZ_865", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Taipei": "TW", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Bangkok": "TH", "Asia/Singapore": "SG_923", "Asia/Manila": "PH_915", "Asia/Kuala_Lumpur": "MY_919", "Asia/Shanghai": "CN"}[z] || (/^Australia\//.test(z) ? "ANZ" : "");
}

/* ---------- postavljanje: 1) vlasnikov uređaj, 2) ogrlica, 3) provjera veze ---------- */
const steps = n => `<ol class="steps">${[L("Tvoj uređaj", "Your device"), L("Ogrlica", "Collar"), L("Provjera", "Check")].map((x, i) => `<li class="${i + 1 < n ? "done" : ""}" ${i + 1 === n ? `aria-current="step"` : ""}>${x}</li>`).join("")}</ol>`;
const validNet = n => n && typeof n.psk === "string" && typeof n.chName === "string" && n.psk && n.chName ? n : null;
function setup(D) {
  if (!sup.bt && !sup.usb) return unsupported();
  preload();
  let net = validNet(D.net); const known = net || {};
  const W = {region: REGIONS.includes(known.region || D.region) ? known.region || D.region : guessRegion(), preset: M.presetOk(known.preset || D.preset) ? known.preset || D.preset : "LONG_FAST", slot: known.slot || 0,
    profile: M.PROFILES[D.profile] ? D.profile : "balanced", touched: false, plan: null, owner: null};
  const dogName = String(D.dog || L("Pas", "Dog")).slice(0, 40), person = String(D.person || L("Vlasnik", "Owner")).slice(0, 40);
  const ownerPlan = () => M.makePlan({role: "owner", dog: dogName, person, region: W.region, preset: W.preset, slot: W.slot, profile: W.profile, psk: net && net.psk, chName: net && net.chName, pin: net && net.pin});

  const step1 = () => {
    const opt = (x, v) => `<option value="${x}" ${x === v ? "selected" : ""}>${x}</option>`;
    app.innerHTML = `${steps(1)}<p>${L("Upali <b>uređaj koji nosiš sa sobom</b> i drži ga uz mobitel. Ostalo postavljamo sami.", "Turn on <b>the device you carry</b> and hold it next to your phone. We’ll set up the rest.")}</p>
    ${net ? `<p class="small mute">${D.reuse ? L(`Koristi se isti privatni kanal kao za psa ${esc(D.reuse)}, pa jedan tvoj uređaj prati oba.`, `The same private channel as for ${esc(D.reuse)} is used, so your one device follows both.`) : L("Koristi se postojeći privatni kanal.", "The existing private channel is used.")}</p>` : ""}
    ${conBtns("owner", L("Spoji moj uređaj", "Connect my device"))}${statusBox()}${tips()}
    <details class="small" id="mAdv" ${W.region ? "" : "open"}><summary>${L("Napredne postavke", "Advanced settings")}${W.region ? ` · ${W.region} · ${W.preset}` : ""}</summary>
    <label for="mReg">${L("Regija (frekvencija prema zakonu tvoje zemlje)", "Region (frequency allowed in your country)")}</label><select id="mReg">${W.region ? "" : `<option value="">${L("Odaberi…", "Choose…")}</option>`}${REGIONS.map(x => opt(x, W.region)).join("")}</select>
    <label for="mPre">${L("Mreža", "Network")}</label><select id="mPre">${["LONG_FAST", "MEDIUM_FAST", "LONG_MODERATE", "SHORT_FAST"].concat(["LONG_FAST", "MEDIUM_FAST", "LONG_MODERATE", "SHORT_FAST"].includes(W.preset) ? [] : [W.preset]).map(x => opt(x, W.preset)).join("")}</select>
    <p class="small mute">${L("Ako je tvoj uređaj već na Meshtastic mreži, zadržavamo njegovu regiju i mrežu. Promijeni ih samo ako znaš da u okolici koristite drugo.", "If your device is already on a Meshtastic network, we keep its region and network. Change them only if you know people around you use something else.")}</p>
    ${net ? `<label class="chk"><input type="checkbox" id="mNew"> ${L("Napravi nov privatni ključ (ako je ogrlica ukradena ili izgubljena). Ostale ogrlice i uređaje ukućana tada treba ponovno postaviti.", "Create a new private key (if a collar was stolen or lost). Other collars and household devices must then be set up again.")}</label>` : ""}</details>`;
    const touch = () => { W.region = $("#mReg").value; W.preset = $("#mPre").value; W.slot = 0; W.touched = true; };
    $("#mReg").onchange = touch; $("#mPre").onchange = touch;
    bindCon("owner", async c => {
      if ($("#mNew") && $("#mNew").checked) net = null;
      const I = c.info;
      /* uređaj koji je već na mreži: zadrži njegovu regiju, mrežu i utor (osim ako kućanstvo već ima kanal ili je korisnik birao sam) */
      if (!net && !W.touched && REGIONS.includes(I.region)) {
        W.region = I.region; const std = c.st.cfg.lora.usePreset && M.presetOk(I.preset);
        W.preset = std ? I.preset : "LONG_FAST"; W.slot = std ? I.slot || 0 : 0;
      }
      if (!W.region) { $("#mAdv").open = true; throw new Error(L("Odaberi regiju u naprednim postavkama pa spoji uređaj ponovno.", "Choose the region in the advanced settings, then connect the device again.")); }
      let plan = ownerPlan();
      log(L(`Spojeno: ${c.name || c.st.my} (${c.hw})`, `Connected: ${c.name || c.st.my} (${c.hw})`));
      c = busy = await M.prepare(c, plan, log, say);
      const key = M.ownerKey(c); if (!key) throw new Error(L("Uređaj nema javni ključ. Nadogradi mu firmware na 2.5 ili noviji (flasher.meshtastic.org) pa pokušaj ponovno.", "The device has no public key. Update its firmware to 2.5 or newer (flasher.meshtastic.org) and try again."));
      let ownerPin = c.st.my === known.ownerNum ? known.ownerPin || "" : "";
      if (M.isSet(c, plan)) { log(L("Uređaj je već postavljen, ništa ne mijenjam.", "The device is already set up, nothing to change.")); await c.close(); }
      else { await M.provision(c, plan, log); if (plan.pinSet) ownerPin = plan.pin; }
      W.plan = plan; W.owner = {key, num: c.st.my, handle: c.handle, name: c.name, pin: ownerPin};
      step2();
    });
  };
  const step2 = () => {
    app.innerHTML = `${steps(2)}<p>${L("Tvoj uređaj je spreman. Sada upali <b>uređaj koji ide na psa</b> i drži ga uz mobitel.", "Your device is ready. Now turn on <b>the device that goes on the dog</b> and hold it next to your phone.")}</p>
    <label>${L("Koliko često javlja lokaciju", "How often it reports its location")}</label><div class="chips">${Object.keys(M.PROFILES).map(p => `<button type="button" class="chip" data-prof="${p}" aria-pressed="${p === W.profile}">${profName(p)}</button>`).join("")}</div><p class="small mute" id="mProfTxt"></p>
    ${conBtns("dog", L("Spoji ogrlicu", "Connect the collar"))}${statusBox()}${tips()}`;
    const ptxt = () => { const P = M.PROFILES[W.profile]; $("#mProfTxt").textContent = L(`Najkasnije svakih ${Math.round(P.broadcast / 60)} min, pri kretanju i češće (svakih ${P.smartMin} s nakon ${P.smartDist} m). ${P.sleep ? "Ogrlica spava između javljanja." : "Ogrlica ne spava: najbrže, ali najviše troši."}`, `At least every ${Math.round(P.broadcast / 60)} min, more often when moving (every ${P.smartMin} s after ${P.smartDist} m). ${P.sleep ? "The collar sleeps between reports." : "The collar doesn’t sleep: fastest, but uses the most battery."}`); };
    ptxt(); $$("[data-prof]").forEach(b => b.onclick = () => { W.profile = b.dataset.prof; $$("[data-prof]").forEach(x => x.setAttribute("aria-pressed", x === b)); ptxt(); });
    bindCon("dog", async c => {
      const same = () => { if (c.st.my === W.owner.num) throw new Error(L("To je uređaj koji nosiš. Na popisu odaberi drugi, onaj za psa.", "That’s the device you carry. Pick the other one from the list, the one for the dog.")); };
      same();
      const plan = M.makePlan({role: "tracker", dog: dogName, region: W.region, preset: W.preset, slot: W.plan.slot, profile: W.profile, psk: W.plan.psk, chName: W.plan.chName, pin: W.plan.pin, adminKey: W.owner.key});
      log(L(`Spojeno: ${c.name || c.st.my} (${c.hw})`, `Connected: ${c.name || c.st.my} (${c.hw})`));
      plan.peer = {num: W.owner.num, key: W.owner.key, name: W.owner.name || person};
      c = busy = await M.prepare(c, plan, log, say); same();
      await M.provision(c, plan, log);
      let url = ""; try { url = M.channelUrl(await M.meshLib(), W.plan); } catch (e) {}
      const mesh = {region: W.region, preset: W.preset, slot: plan.slot, profile: W.profile, chName: plan.chName, psk: plan.psk, pin: plan.pin, canRing: !!plan.canRing, dogNum: c.st.my, dogKey: M.ownerKey(c) || "", ownerNum: W.owner.num, ownerKey: W.owner.key, ownerPin: W.owner.pin, url};
      post({type: "saved", mesh}); step3(mesh);
    });
  };
  /* provjera: vlasnikov uređaj (bez novog odabira) čeka da se ogrlica javi preko radija */
  const step3 = async mesh => {
    let over = false, c = null, got = null;
    app.innerHTML = `${steps(3)}<p class="ok">${L("Oba uređaja su postavljena.", "Both devices are set up.")}</p><p id="mSay" class="small" role="status" aria-live="polite"></p><progress id="mBar"></progress>
    <div class="row"><button class="btn" id="mLive">${L("Prati uživo", "Track live")}</button><button class="btn ghost" id="mEnd">${L("Završi", "Finish")}</button></div>`;
    const end = async live => { if (over) return; over = true; if (c) await c.stop(); post({type: "done", live}); };
    $("#mLive").onclick = () => end(true); $("#mEnd").onclick = () => end(false);
    try {
      say(L("Provjeravam čuju li se: spajam se na tvoj uređaj…", "Checking that they hear each other: connecting to your device…"), "small");
      const conn = await M.reconnect(W.owner.handle, {first: 12000, ms: 60000, stop: () => over});
      let heard; const wake = new Promise(r => heard = r);
      c = new M.MeshLive(conn, [{num: mesh.dogNum, key: mesh.dogKey, name: dogName}], {onHeard: () => heard(true), onFix: (x, f) => { if (Date.now() - f.t < 600000) { got = f; post({type: "fix", num: mesh.dogNum, fix: f}); heard(true); } }});
      if (over) return c.stop();
      say(L("Čekam da se ogrlica javi (do 2 minute)…", "Waiting for the collar to report (up to 2 minutes)…"), "small");
      c.request(c.dogs[0]); const ok = await Promise.race([wake, conn.gone.then(() => false), new Promise(r => setTimeout(() => r(false), 120000))]);
      if (over) return;
      if (ok) await new Promise(r => setTimeout(r, 1500));
      say(ok ? got ? L("✓ Radi: ogrlica se javila i poslala lokaciju.", "✓ It works: the collar reported and sent its location.") : L("✓ Radi: ogrlica se javila. Lokacija stiže kad uhvati GPS, a za to treba biti vani (prvi put i do 5 minuta).", "✓ It works: the collar reported. The location arrives once it gets a GPS fix, which needs open sky (up to 5 minutes the first time).")
        : L("Ogrlica se još nije javila. To je u redu ako spava: iznesi je van na nekoliko minuta pa otvori praćenje uživo.", "The collar hasn’t reported yet. That’s fine if it’s asleep: take it outside for a few minutes, then open live tracking."), ok ? "ok" : "warn");
    } catch (e) { if (!over) say(L("Uređaj se još ponovno pokreće. Postavke su spremljene, a vezu možeš provjeriti u praćenju uživo.", "The device is still restarting. The settings are saved, and you can check the connection in live tracking."), "warn"); }
    if (c && !over) { const x = c; c = null; await x.stop(); }
    if ($("#mBar")) $("#mBar").hidden = true;
  };
  step1();
}

/* ---------- još jedan uređaj ukućanina na istom privatnom kanalu ---------- */
function join(D) {
  const net = validNet(D.net); if (!sup.bt && !sup.usb) return unsupported(); if (!net) return;
  preload();
  app.innerHTML = `<p>${L("Upali Meshtastic uređaj ukućanina i drži ga uz mobitel. Dobit će isti privatni kanal, pa i on vidi psa. Ime i ostali kanali uređaja ostaju.", "Turn on the household member’s Meshtastic device and hold it next to your phone. It gets the same private channel, so it sees the dog too. The device keeps its name and other channels.")}</p>${conBtns("join", L("Spoji uređaj", "Connect device"))}${statusBox()}${tips()}`;
  bindCon("join", async c => {
    if (c.st.my === Number(D.dogNum)) throw new Error(L("To je ogrlica. Odaberi uređaj ukućanina.", "That’s the collar. Choose the household member’s device."));
    const plan = M.makePlan({role: "owner", dog: String(D.dog || "").slice(0, 40), person: String(D.person || "").slice(0, 40), region: net.region, preset: net.preset, slot: net.slot, psk: net.psk, chName: net.chName, pin: net.pin});
    c = busy = await M.prepare(c, plan, log, say);
    if (M.isSet(c, plan)) await c.close(); else await M.provision(c, plan, log);
    app.innerHTML = `<p class="ok">${L("Gotovo! Uređaj je na privatnom kanalu i prima lokacije psa.", "Done! The device is on the private channel and receives the dog’s locations.")}</p>${plan.pinSet ? `<p class="small">${L("Bluetooth PIN tog uređaja", "That device’s Bluetooth PIN")}: <b>${esc(plan.pin)}</b></p>` : ""}`;
    post({type: "joined"});
  });
}

/* ---------- uživo: vlasnikov uređaj sluša ogrlice ---------- */
let LD = {dogs: []}, S = null;
function live(D) {
  LD = {dogs: (Array.isArray(D.dogs) ? D.dogs : []).filter(x => x && Number(x.num) > 0).map(x => ({num: Number(x.num), key: x.key || "", name: String(x.name || "").slice(0, 40), canRing: !!x.canRing, lost: !!x.lost, profile: M.PROFILES[x.profile] ? x.profile : "balanced"})), ownerNum: Number(D.ownerNum) || 0, ownerKey: String(D.ownerKey || "")};
  if (!sup.bt && !sup.usb) return unsupported();
  if (!LD.dogs.length) { app.innerHTML = `<p class="warn">${L("Ogrlica još nije postavljena. Otvori uređaj i pokreni postavljanje.", "The collar isn’t set up yet. Open the device and start the setup.")}</p>`; return; }
  preload(); liveIdle();
}
function liveIdle(msg) {
  app.innerHTML = `<p class="${msg ? "warn" : "small mute"}">${msg ? esc(msg) : L("Spoji Meshtastic uređaj koji nosiš.", "Connect the Meshtastic device you carry.")}</p>${conBtns("live", L("Spoji moj uređaj", "Connect my device"))}<p class="small mute" id="mSay" role="status" aria-live="polite"></p>${msg ? tips() : ""}`;
  $$(`[data-for="live"]`).forEach(b => b.onclick = () => startLive(b.dataset.con));
}
const agoTxt = t => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? L("upravo", "just now") : s < 5400 ? L(`prije ${Math.round(s / 60)} min`, `${Math.round(s / 60)} min ago`) : L(`prije ${Math.round(s / 3600)} h`, `${Math.round(s / 3600)} h ago`); };
async function startLive(kind) {
  $$("[data-con]").forEach(x => x.disabled = true);
  const s = S = {handle: null, off: false, last: new Map(), note: new Map(), wait: new Map()};
  try {
    say(L("Odaberi uređaj u prozoru preglednika…", "Choose the device in the browser window…"));
    s.handle = await M.pick(kind);
    await attach(s, await M.connect(s.handle, say));
  } catch (e) { s.off = true; if (S === s) { S = null; liveIdle(M.explain(e, kind) || ""); } }
}
/* veza je uspostavljena (prvi put ili ponovno): slušaj ogrlice, a kad pukne, spajaj se sam */
async function attach(s, c) {
  if (s.off) return c.close();
  const idx = x => LD.dogs[x.i], paint = () => { if (S === s) drawLive(); };
  const L1 = new M.MeshLive(c, LD.dogs.map((d, i) => ({num: d.num, key: d.key, name: d.name, i})), {
    onFix: (x, f) => { const i = x.d.i, old = s.last.get(i); if (old && old.t >= f.t) return; s.last.set(i, f); if (!s.wait.has(i)) s.note.delete(i); post({type: "fix", num: idx(x.d).num, fix: f}); paint(); },
    onBattery: (x, b) => post({type: "battery", num: idx(x.d).num, b}),
    onHeard: paint,
    onNum: (x, now) => { const d = idx(x.d); post({type: "num", num: d.num, now}); d.num = now; paint(); }
  });
  liveConn = L1; s.owner = !LD.ownerNum || !LD.ownerKey || M.nodeAliases(LD.ownerNum, LD.ownerKey).includes(c.st.my);   // samo vlasnikov uređaj smije mijenjati profil
  s.link = "on"; drawLive();
  post({type: "live", on: true}); L1.dogs.forEach(x => L1.request(x));
  c.gone.then(async byUs => {
    if (byUs || s.off) return;
    s.wait.forEach(a => a.abort()); s.link = "off"; if (liveConn === L1) liveConn = null; await L1.stop(); if (s.off) return; drawLive(); post({type: "live", on: false});
    try { await attach(s, await M.reconnect(s.handle, {ms: 1800000, stop: () => s.off})); }
    catch (e) { if (!s.off && S === s) { s.off = true; S = null; liveIdle(L("Veza je prekinuta. Približi uređaj i spoji se ponovno.", "The connection was lost. Bring the device closer and connect again.")); } }
  });
}
function drawLive() {
  const s = S, on = s && s.link === "on"; if (!s) return;
  app.innerHTML = `<div class="row"><span class="tag ${on ? "" : "off"}">${on ? L("Spojeno", "Connected") : L("Ponovno se spajam…", "Reconnecting…")}</span><button class="btn ghost sm end" id="mlStop">${L("Prekini", "Disconnect")}</button></div>
  ${LD.dogs.map((d, i) => { const f = s.last.get(i), x = liveConn && liveConn.dogs[i], h = x && x.heard, busyP = s.wait.has(i); return `<div class="dog">${LD.dogs.length > 1 ? `<b>${esc(d.name)}</b>` : ""}
    <p class="small" role="status">${f ? `${L("Lokacija", "Location")}: <b>${agoTxt(f.t)}</b>${f.batt != null ? ` · ${f.batt} %` : ""}${f.hops > 0 ? ` · ${L(`preko ${f.hops} čv.`, `via ${f.hops} node${f.hops > 1 ? "s" : ""}`)}` : ""}` : h ? L(`Ogrlica se javila ${agoTxt(h)}, još traži GPS (treba biti vani).`, `The collar reported ${agoTxt(h)}, still looking for GPS (needs open sky).`) : L("Čekam da se ogrlica javi…", "Waiting for the collar to report…")}</p>
    ${s.note.get(i) ? `<p class="small mute">${esc(s.note.get(i))}</p>` : ""}
    <div class="row"><button class="btn ghost sm" data-req="${i}" ${on ? "" : "disabled"}>${L("Zatraži lokaciju", "Request location")}</button>${d.canRing ? `<button class="btn ghost sm" data-ring="${i}" ${on ? "" : "disabled"}>${L("Zvoni", "Ring")}</button>` : ""}
    ${s.owner && d.profile !== "walk" || s.owner && d.lost ? `<button class="btn ${d.lost ? "" : "ghost"} sm" data-lost="${i}" ${on ? "" : "disabled"}>${busyP ? L("Odustani", "Cancel") : d.lost ? L("Završi potragu", "End search") : L("Potraga: svake minute", "Search: every minute")}</button>` : ""}</div></div>`; }).join("")}`;
  $("#mlStop").onclick = () => stopLive();
  const note = (i, m) => { s.note.set(i, m); drawLive(); };
  $$("[data-req]").forEach(b => b.onclick = () => { const i = +b.dataset.req; liveConn.request(liveConn.dogs[i]); note(i, L("Zahtjev poslan. Ogrlica u štednji odgovara kad se probudi.", "Request sent. A collar in power saving answers when it wakes up.")); });
  $$("[data-ring]").forEach(b => b.onclick = () => { const i = +b.dataset.ring; note(i, liveConn.ring(liveConn.dogs[i]) ? L("Zvono poslano.", "Ring sent.") : L("Zvono poslano. Ako ogrlica spava, ponovit će se čim se javi.", "Ring sent. If the collar is asleep, it’s repeated as soon as it reports.")); });
  $$("[data-lost]").forEach(b => b.onclick = async () => {
    const i = +b.dataset.lost, d = LD.dogs[i], back = d.lost; if (s.wait.has(i)) return s.wait.get(i).abort();
    /* ogrlica u štednji čuje tek kad se probudi: čekaj dva javljanja */
    const a = new AbortController(), ms = back ? 180000 : M.PROFILES[d.profile].broadcast * 2000 + 60000; s.wait.set(i, a);
    note(i, back ? L("Vraćam uobičajeni profil…", "Restoring the usual profile…") : L(`Šaljem. Ako ogrlica spava, primijenit će se kad se javi (do ${Math.round(ms / 60000)} min). Ostavi vezu otvorenom.`, `Sending. If the collar is asleep, it applies when it reports (up to ${Math.round(ms / 60000)} min). Keep the connection open.`));
    let m; try { await liveConn.profile(liveConn.dogs[i], back ? d.profile : "walk", ms, a.signal); d.lost = !back; post({type: "profile", num: d.num, lost: d.lost}); m = d.lost ? L("Potraga je uključena: lokacija stiže svake minute. Baterija se brže troši.", "Search is on: the location arrives every minute. The battery drains faster.") : L("Ogrlica je opet na uobičajenom profilu.", "The collar is back on its usual profile."); }
    catch (e) { m = "⚠ " + (e.message || e); }
    s.wait.delete(i); if (S === s) note(i, m);
  });
}
setInterval(() => { if (S && S.link === "on" && !document.hidden && !app.contains(document.activeElement)) drawLive(); }, 30000);   // „prije X min” ostaje točno
async function stopLive() {
  const s = S, c = liveConn; S = null; liveConn = null; if (s) { s.off = true; s.wait.forEach(a => a.abort()); }
  if (c) await c.stop().catch(() => {});
  if (s) { post({type: "live", on: false}); liveIdle(); }
}
