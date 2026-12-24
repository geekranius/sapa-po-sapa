/* Pucnjava (#pucnjava): prijave u blizini, upozorenja, prijava pucnja i što je mobitel čuo u šetnji */
import { $, esc, dHR, hm, plural, get, remove } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet } from "../ui.js";
import { leaflet, baseMap } from "../track-api.js";
import { LINK_AGE } from "../bang-core.js";
import * as B from "../bangs.js";

let map = null, busy = false;
const KM = [1, 2, 5, 10];
const APK = "https://github.com/geekranius/sapa-po-sapa/releases/tag/android-latest";
const loudTxt = v => v === "near" ? L("blizu", "close by") : v === "far" ? L("u daljini", "in the distance") : "";
const times = n => L(`${n} ${plural(n, "pucanj", "pucnja", "pucnjeva")}`, `${n} ${n === 1 ? "bang" : "bangs"}`);
const siteLink = (label, cls = "btn ghost") => `<a class="${cls}" href="${B.MAP}" target="_blank" rel="noopener">${ic("ext")}${label}</a>`;

export function vPucnjava() {
  const c = B.cfg(), H = B.heard().slice(0, 30);
  return `<section class="band"><div class="wrap" style="padding-block:24px"><h1>${L("Pucnjava", "Bangs and fireworks")}</h1>
    <p>${L("Petarde i vatromet u blizini: gdje se puca, koliko je daleko i u kojem smjeru.", "Firecrackers and fireworks nearby: where, how far and in which direction.")}</p>
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="bgHear" style="min-height:56px;font-size:18px">${ic("speaker")}${L("Čujem pucanje", "I hear bangs")}</button></div></div></section>
  <section class="sec"><div class="wrap">
    <div id="bgNear">${nearHtml()}</div>
    <div class="card w" style="margin-top:14px"><h3>${ic("bell")} ${L("Upozorenja", "Alerts")}</h3>
      <label class="chk"><input type="checkbox" id="bgAlerts" ${c.alerts ? "checked" : ""}><span>${L("Upozori me kad je prijavljena pucnjava u blizini", "Alert me when bangs are reported nearby")}</span></label>
      <p class="f">${L("Udaljenost", "Distance")}</p><div class="chips" role="group">${KM.map(k => `<button class="chip" data-bgkm="${k}" aria-pressed="${c.radius === k * 1000}">${k} km</button>`).join("")}</div>
      <p class="small mute" style="margin-top:10px">${L("Ovdje rade dok je aplikacija otvorena. U pozadini rade u dodatku za Android „Paw to Paw Suputnik”. Za upozorenja poslužitelj dobiva samo šire područje (oko 8 × 11 km), ne tvoju lokaciju.", "Here they work while the app is open. In the background they work in “Paw to Paw Companion”, the Android add-on. For alerts the server only gets a wider area (about 8 × 11 km), not your location.")}</p></div>
    <div class="card w" style="margin-top:14px"><h3>${ic("walk")} ${L("Slušanje u šetnji", "Listening on walks")}</h3>
      <p class="small">${L("„Paw to Paw Suputnik”, dodatak za Android uz ovu aplikaciju, može tijekom šetnje slušati petarde i brojati ih. Zvuk se ne snima i ne napušta mobitel. Jedan mobitel ne može odrediti točno mjesto pucnja, samo grubo je li blizu ili daleko. Prije svake prijave te pita.", "“Paw to Paw Companion”, the Android add-on for this app, can listen for firecrackers on a walk and count them. Sound is not recorded and never leaves the phone. One phone can’t tell exactly where a bang came from, only roughly whether it’s near or far. It asks you before every report.")}</p>
      <a class="btn ghost sm" href="${APK}" target="_blank" rel="noopener">${ic("dl")}${L("Suputnik za Android", "Companion for Android")}</a></div>
    <h2 style="margin:22px 0 10px">${L("Što si čuo", "What you heard")}</h2>
    ${H.length ? `<div class="list">${H.map(r => `<button data-bang="${esc(r.id)}">${ic(r.src === "mic" ? "speaker" : "user")}<span>${dHR(r.end)} ${hm(r.start)}${r.end - r.start > 60e3 ? "–" + hm(r.end) : ""}<br><span class="small mute">${[r.src === "mic" ? times(r.n) : "", r.src === "mic" ? loudTxt(r.near ? "near" : "far") : loudTxt(r.loud), r.sent ? L("prijavljeno", "reported") : ""].filter(Boolean).join(" · ") || L("zabilježeno", "noted")}</span></span>${ic("next", "sp")}</button>`).join("")}</div>`
      : `<p class="mute">${L("Još ništa. Kad čuješ pucanje, dodirni „Čujem pucanje”.", "Nothing yet. When you hear bangs, tap “I hear bangs”.")}</p>`}
    <div class="card" style="margin-top:18px"><b>${L("Ako se pas boji", "If your dog is scared")}</b><p class="small">${L("Ostani miran, skrati izlazak i drži psa na povodcu dok puca. Kod kuće mu daj mirno mjesto i sve što voli.", "Stay calm, keep the outing short and keep your dog on the lead while there are bangs. At home, give them a quiet spot and everything they enjoy.")}</p><button class="btn ghost sm" data-prob="strah">${ic("help")}${L("Plan za strah od zvukova", "Plan for fear of sounds")}</button></div>
  </div></section>`;
}
function nearHtml() {
  if (B.ST.on === null) return `<p class="mute">${L("Provjeravam…", "Checking…")}</p>`;
  if (!B.ST.on && !B.ST.demo) return `<div class="card w" id="bgOff"><h3>${ic("map")} ${L("Karta pucnjave: Šapokalipsa", "Map of bangs: Šapokalipsa")}</h3>
    <p class="small">${L("Prijave građana skuplja Šapokalipsa, nezavisna karta. Prikaz i prijava izravno odavde uključit će se kad se dogovorimo s autorima. Dotad je otvori na njihovoj stranici.", "Reports from people are collected by Šapokalipsa, an independent map for Croatia. Viewing and reporting directly from here will be turned on once we agree it with its authors. Until then, open it on their site.")}</p>
    <div class="row wrapr">${siteLink(L("Otvori Šapokalipsu", "Open Šapokalipsa"), "btn")}<button class="btn ghost" id="bgDemo">${ic("play")}${L("Pogledaj primjer", "See an example")}</button></div></div>`;
  const l = B.ST.list;
  return `${B.ST.demo ? `<div class="alert" id="bgDemoBar">${ic("alert")}<div><b>${L("Ovo je primjer s izmišljenim prijavama.", "This is an example with made-up reports.")}</b><br><button class="btn ghost sm" id="bgDemoOff" style="margin-top:8px">${L("Zatvori primjer", "Close the example")}</button></div></div>` : ""}
    <div class="row"><h2>${L("U blizini", "Nearby")}</h2><button class="iconbtn sp" id="bgRefresh" aria-label="${L("Osvježi", "Refresh")}">${ic("sync")}</button></div>
    ${B.ST.err ? `<p class="small" style="color:var(--coral);font-weight:700">${ic("alert")} ${B.ST.err === "geo" ? L("Dopusti lokaciju da vidiš što je blizu.", "Allow location to see what’s nearby.") : L("Šapokalipsa trenutno ne odgovara. Pokušaj ponovno za minutu.", "Šapokalipsa isn’t responding right now. Try again in a minute.")}</p>` : ""}
    <div id="bgMap" style="height:260px;border-radius:16px;overflow:hidden;margin:10px 0;z-index:0;position:relative"></div>
    ${l.length ? `<div class="list" id="bgList">${l.slice(0, 20).map(r => `<div class="li" data-bgrep="${esc(r.id)}" style="display:flex;gap:12px;align-items:center;padding:10px 0"><span aria-hidden="true" style="display:inline-grid;place-items:center;width:34px;height:34px;flex:none;border-radius:50%;background:var(--card2);font-size:20px;font-weight:800;${r.here ? "" : `transform:rotate(${r.dir * 45}deg)`}">${r.here ? "•" : "↑"}</span><span><b>${B.where(r)}</b><br><span class="small mute">${[L(`prije ${B.mins(r.at)} min`, `${B.mins(r.at)} min ago`), r.n > 1 ? L(`čulo ${r.n}`, `heard by ${r.n}`) : "", loudTxt(r.loud), r.r > 200 ? L("šire područje", "wider area") : ""].filter(Boolean).join(" · ")}</span></span></div>`).join("")}</div>`
      : B.ST.err ? "" : `<p class="mute">${L("Nema prijava u odabranoj udaljenosti. To ne znači da se ne puca.", "No reports within the chosen distance. That doesn’t mean there are no bangs.")}</p>`}
    <p class="small mute">${L("Izvor:", "Source:")} <a href="${B.SITE}" target="_blank" rel="noopener" translate="no">Šapokalipsa</a>. ${L("Prijave građana, neprovjerene.", "Reports from people, not verified.")}</p>`;
}
function drawNear() {
  const box = $("#bgNear"); if (!box) return;
  if (map) { try { map.remove(); } catch (e) {} map = null; }
  box.innerHTML = nearHtml(); bindNear();
  if (!$("#bgMap") || !B.ST.here) return;
  leaflet().then(LF => {
    const el = $("#bgMap"); if (!el || map) return;
    map = baseMap(LF, el, B.ST.here, 13);
    const pts = [B.ST.here]; LF.circleMarker(B.ST.here, {radius: 7, color: "#fff", weight: 2, fillColor: "#2f6fed", fillOpacity: 1}).addTo(map).bindPopup(L("Ti", "You"));
    B.ST.list.forEach(r => { pts.push([r.lat, r.lon]); LF.circle([r.lat, r.lon], {radius: r.r, color: "#c2462a", weight: 2, fillOpacity: Math.max(.12, .5 - B.mins(r.at) / 300)}).addTo(map).bindPopup(esc(B.where(r))); });
    setTimeout(() => { if (!map) return; map.invalidateSize(); if (pts.length > 1) map.fitBounds(pts, {padding: [36, 36], maxZoom: 15, animate: false}); }, 100);
  }).catch(() => { const el = $("#bgMap"); if (el) el.style.display = "none"; });
}
async function load() { if (busy) return; busy = true; try { if (B.ST.on === null) await B.status(); if (B.ST.on || B.ST.demo) await B.refresh(); } finally { busy = false; } drawNear(); }
function bindNear() {
  if ($("#bgDemo")) $("#bgDemo").onclick = () => { B.ST.demo = true; load(); };
  if ($("#bgDemoOff")) $("#bgDemoOff").onclick = () => { B.ST.demo = false; B.ST.list = []; load(); };
  if ($("#bgRefresh")) $("#bgRefresh").onclick = load;
}
export function bindPucnjava() {
  window.addEventListener("hashchange", () => { if (map) { try { map.remove(); } catch (e) {} map = null; } }, {once: true});
  $("#bgHear").onclick = async () => { if (B.ST.on === null) await B.status(); reportSheet(); };
  $("#bgAlerts").onchange = async e => { const on = e.target.checked; B.setCfg({alerts: on}); if (on) { try { if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission(); } catch (x) {} B.startAlerts(); } };
  document.querySelectorAll("[data-bgkm]").forEach(b => b.onclick = () => { B.setCfg({radius: +b.dataset.bgkm * 1000}); document.querySelectorAll("[data-bgkm]").forEach(x => x.setAttribute("aria-pressed", x === b)); if (B.ST.on || B.ST.demo) load(); });
  document.querySelectorAll("[data-bang]").forEach(b => b.onclick = () => reportSheet(b.dataset.bang));
  const o = B.takeOpen(); if (o && get(o)) (B.ST.on === null ? B.status() : Promise.resolve()).then(() => reportSheet(o));
  if (B.ST.on === null || B.ST.on || B.ST.demo) load(); else bindNear();
}

/* prijava: pripremljena iz onoga što je mobitel čuo ili prazna; šalje se tek na dodir */
function reportSheet(id) {
  const r = id && get(id), old = r && Date.now() - r.end > LINK_AGE, canSend = B.ST.on && !B.ST.demo && !old && !(r && r.sent);
  const f = {loud: r ? r.loud || (r.src === "mic" ? r.near ? "near" : "far" : "") : "", freq: r ? r.freq || (r.src === "mic" ? r.n >= 10 ? "many" : r.n > 1 ? "few" : "once" : "") : "", exact: false}, pin = {at: r && r.lat != null ? [r.lat, r.lon] : null};
  const chips = (k, opts) => `<div class="chips" role="group">${opts.map(([v, l]) => `<button type="button" class="chip" data-bf="${k}" data-v="${v}" aria-pressed="${String(f[k]) === v}">${l}</button>`).join("")}</div>`;
  openSheet(r ? L("Pucnjava koju si čuo", "Bangs you heard") : L("Čujem pucanje", "I hear bangs"), `${r ? `<p><b>${dHR(r.end)} ${hm(r.start)}${r.end - r.start > 60e3 ? "–" + hm(r.end) : ""}</b>${r.src === "mic" ? " · " + times(r.n) : ""}${r.sent ? " · " + L("prijavljeno", "reported") : ""}</p>${r.src === "mic" ? `<p class="small mute">${L("Brojao je mobitel. Provjeri prije prijave: ponekad i vrata ili limenka zvuče kao petarda.", "Counted by the phone. Check before reporting: a door or a can sometimes sounds like a firecracker.")}</p>` : ""}` : ""}
    <p class="f">${L("Gdje?", "Where?")}</p>${chips("exact", [["false", L("Negdje oko mene", "Somewhere around me")], ["true", L("Znam mjesto", "I know the spot")]])}
    <div id="bfMap" hidden style="height:240px;border-radius:16px;overflow:hidden;margin-top:10px;z-index:0;position:relative"></div><p class="small mute" id="bfHint">${L("Bilježi se samo šire područje, otprilike 1 km.", "Only a wider area is noted, about 1 km.")}</p>
    <p class="f">${L("Koliko glasno?", "How loud?")}</p>${chips("loud", [["near", L("Blizu", "Close by")], ["far", L("U daljini", "In the distance")]])}
    <p class="f">${L("Koliko često?", "How often?")}</p>${chips("freq", [["once", L("Jednom", "Once")], ["few", L("Nekoliko puta", "A few times")], ["many", L("Stalno", "Constantly")]])}
    <div id="bfMsg"></div>
    <div class="row wrapr" style="margin-top:16px">${canSend ? `<button class="btn" id="bfSend">${ic("send")}${L("Prijavi na Šapokalipsu", "Report to Šapokalipsa")}</button>` : `<button class="btn" id="bfSave">${ic("check")}${L("Spremi", "Save")}</button>${old || r && r.sent ? "" : siteLink(L("Prijavi na Šapokalipsi", "Report on Šapokalipsa"))}`}${r ? `<button class="btn ghost" id="bfDel">${ic("trash")}${L("Obriši", "Delete")}</button>` : ""}</div>
    <p class="small mute" style="margin-top:10px">${canSend ? L("Prijava je javna i anonimna: šalju se vrijeme, područje i tvoji odgovori.", "The report is public and anonymous: the time, the area and your answers are sent.") : L("Sprema se samo u tvoju aplikaciju.", "Saved only in your app.")}</p>`, {onClose: () => { if (pm) { try { pm.remove(); } catch (e) {} pm = null; } }});
  let pm = null, mark = null;
  const msg = m => { $("#bfMsg").innerHTML = `<p class="small" style="color:var(--coral);font-weight:700">${ic("alert")} ${m}</p>`; };
  const showMap = async on => {
    $("#bfMap").hidden = !on; $("#bfHint").textContent = on ? L("Dodirni kartu gdje se puca. Bilježi se krug od oko 130 m.", "Tap the map where the bangs are. A circle of about 130 m is noted.") : L("Bilježi se samo šire područje, otprilike 1 km.", "Only a wider area is noted, about 1 km.");
    if (!on || pm) return;
    try { if (!pin.at) await B.locate(); } catch (e) {}
    const LF = await leaflet().catch(() => null); if (!LF || !$("#bfMap") || pm) return;
    pm = baseMap(LF, $("#bfMap"), pin.at || B.ST.here || [45.815, 15.982], 15); setTimeout(() => pm && pm.invalidateSize(), 100);
    pm.on("click", e => { pin.spot = [e.latlng.lat, e.latlng.lng]; if (mark) mark.setLatLng(pin.spot); else mark = LF.circle(pin.spot, {radius: 65, color: "#c2462a"}).addTo(pm); });
  };
  document.querySelectorAll("[data-bf]").forEach(b => b.onclick = () => { const k = b.dataset.bf; f[k] = k === "exact" ? b.dataset.v === "true" : f[k] === b.dataset.v ? "" : b.dataset.v;
    document.querySelectorAll(`[data-bf=${k}]`).forEach(x => x.setAttribute("aria-pressed", x.dataset.v === String(f[k]))); if (k === "exact") showMap(f.exact); });
  const go = async bt => {
    if (f.exact && !pin.spot) { msg(L("Dodirni kartu na mjestu gdje se puca.", "Tap the map where the bangs are.")); return; }
    bt.disabled = true;
    let p = f.exact ? pin.spot : pin.at; if (!p) try { p = await B.locate(); } catch (e) {}
    if (!p && canSend) { bt.disabled = false; msg(L("Dopusti lokaciju ili odaberi mjesto na karti.", "Allow location or choose the spot on the map.")); return; }
    try {
      const sent = await B.report({at: r ? r.end : Date.now(), lat: p ? p[0] : null, lon: p ? p[1] : null, exact: f.exact, loud: f.loud, freq: f.freq, src: r && r.src === "mic" ? "mic" : "ear"}, id);
      closeSheet(); toast("check", sent ? L("Prijavljeno na Šapokalipsu. Hvala!", "Reported to Šapokalipsa. Thank you!") : L("Spremljeno", "Saved"));
    } catch (e) { bt.disabled = false; msg(e.message === "rate" ? L("Previše prijava u kratkom vremenu. Pokušaj kasnije.", "Too many reports in a short time. Try later.") : e.message === "old" ? L("Prošlo je više od sat vremena, pa se više ne može prijaviti.", "More than an hour has passed, so it can no longer be reported.") : L("Slanje nije uspjelo. Pokušaj ponovno.", "Sending failed. Try again.")); }
  };
  ["bfSend", "bfSave"].forEach(k => { const b = $("#" + k); if (b) b.onclick = () => go(b); });
  if ($("#bfDel")) $("#bfDel").onclick = () => { remove(id); closeSheet(); };
}
/* kartica na Danas (samo u sezoni petardi: 1. 12. do 7. 1.) */
export function bangCardToday() {
  const n = new Date(), season = n.getMonth() === 11 || n.getMonth() === 0 && n.getDate() <= 7; if (!season && !B.cfg().alerts) return "";
  return `<a class="card w" id="bangCard" href="#pucnjava" style="display:block;margin-top:14px;color:inherit;text-decoration:none"><b>${ic("speaker")} ${L("Pucnjava u blizini", "Bangs nearby")}</b><p class="small mute">${L("Pogledaj gdje se puca i zabilježi kad čuješ petarde.", "See where there are bangs and note when you hear firecrackers.")}</p></a>`;
}
