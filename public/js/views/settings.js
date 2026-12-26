/* Više, postavke, ukućani i Google, AI, Telegram, profil psa, prvi pokretanje */
import { $, esc, D, S, list, get, save, dog, dogs, person, people, setMe, setDog, local, dkey, MON, ageM, norm, uid, wipeLocal, merge, purgeDog, PURGE_KINDS, houseName, setHouseName, mergePeople } from "../core.js";
import { lang, LANGS, setLang, L, t, breedName, breedFromInput, LOCALE, APP_NAME } from "../i18n.js";
import * as REG from "../reg.js";
import { ic, toast, openSheet, closeSheet, dogPic, confirmBox, formBox } from "../ui.js";
import * as SY from "../sync.js";
import { calendarSync, calendarState } from "../gcal.js";
import { PROVIDERS, aiCfg, setAi, ask } from "../ai.js";
import { tgCfg, setTg, tgFindChats, tgSend, tgReady, sysShare } from "../share.js";
import { progressText } from "./learn.js";
import { kartaText } from "./care.js";
import { vetText } from "../vet-core.js";
import { openAvatar } from "./avatar.js";
import { installBtn, installSlot } from "../install.js";

const COLORS = ["#f2603f","#2f8a3a","#24335a","#b07a45","#8e5bd6","#1f9bb6","#d4a017","#c2417a"];

/* ---------- VIŠE ---------- */
export function vVise() {
  const tiles = [["vodic",L("Vodič kroz aplikaciju", "App guide"),"help"],["favoriti",L("Favoriti", "Favourites"),"heart"],["pracenje","Praćenje i GPS","pin"],["mjesta",L("Mjesta za pse", "Dog places"),"map"],["igra",L("Brodske Šape (igra)", "Brod Paws (game)"),"play"],["hrana","Hrana i težina","food"],["kupnja",L("Kupnja i cijene", "Shopping and prices"),"cart"],["kartice",L("Moje kartice", "My cards"),"tag"],["kliker",L("Kliker", "Clicker"),"speaker"],["pucnjava",L("Pucnjava", "Bangs and fireworks"),"alert"],["higijena",L("Higijena i njega", "Hygiene and care"),"drop"],["strahovi",L("Strahovi i fobije", "Fears and phobias"),"heart"],["zdravlje","Zdravlje i veterinar","heart"],["veterinari",L("Veterinari", "Vets"),"steth"],["podsjetnici","Podsjetnici","bell"],["problemi","Rješavanje problema","help"],["znanje","Znanje","book"],["novosti","Novosti i istraživanja","news"],["napredak","Napredak i postignuća","chart"],["pratitelj",L("AI pratitelj", "AI companion"),"smile"],["trener","AI trener","chat"],["mcp","AI i MCP","plug"],["ukucani","Ukućani i Google Drive","cloud"],["dijeljenje","Dijeljenje (Telegram, WhatsApp)","send"],["postavke","Postavke i AI","gear"],["izvori","Izvori i znanost","doc"]];
  return `<section class="sec"><div class="wrap"><h1>Više</h1><div class="tiles" style="margin-top:16px">${tiles.map(t => `<a class="tile" href="#${t[0]}">${ic(t[2])}<b>${t[1]}</b></a>`).join("")}</div>
  <div class="card w" style="margin-top:18px"><div class="row wrapr"><b>Psi u kućanstvu${houseName() ? " „" + esc(houseName()) + "”" : ""}</b><button class="btn ghost sm sp" id="addDog">${ic("plus")}Dodaj psa</button></div>
  <div class="list">${dogs().map(d => `<button data-dogsel="${d.id}">${ic("paw")}<span>${esc(d.name)}<br><span class="small mute">${esc(d.breed)}</span></span>${d.id === dog().id ? ic("check","sp ok") : ""}</button>`).join("")}</div></div>
  <div class="card w" style="margin-top:14px"><h3>${L("Pomozi nam da aplikacija bude bolja", "Help us make the app better")}</h3><p class="small mute">${L("Javi problem, predloži novu mogućnost ili nam se javi za suradnju (pet centri, trgovine, skloništa, sponzorstvo, donacije).", "Report a problem, suggest a feature or get in touch about a partnership (pet centres, shops, shelters, sponsorship, donations).")}</p>
   <div class="row wrapr" style="margin-top:8px"><button class="btn ghost sm" data-fbopen="bug">${ic("alert")}${L("Prijavi problem", "Report a problem")}</button><button class="btn ghost sm" data-fbopen="idea">${ic("star")}${L("Predloži", "Suggest")}</button><button class="btn ghost sm" data-fbopen="partner">${ic("heart")}${L("Suradnja", "Partnership")}</button></div></div>
  <div class="row wrapr" style="margin-top:14px">${installBtn()}</div>
  <p class="small mute" style="margin-top:18px"><a href="${L("/privatnost.html", "/privacy.html")}">Pravila privatnosti</a> · <a href="${L("/uvjeti.html", "/terms.html")}">Uvjeti korištenja</a> · <a href="/mesh/about.html" target="_blank" rel="noopener">${L("Meshtastic konektor (GPL-3.0)", "Meshtastic connector (GPL-3.0)")}</a> · © 2026 Vedran Papeš${local.get("admintok", "") ? ` · <a href="#admin">${L("Administracija", "Admin")}</a>` : ""}</p></div></section>`;
}
export function bindVise() {
  if ($("#addDog")) $("#addDog").onclick = () => dogWizard({});
  document.querySelectorAll("[data-fbopen]").forEach(b => b.onclick = () => import("../feedback.js").then(m => m.openFeedback({kind: b.dataset.fbopen})));
  document.querySelectorAll("[data-dogsel]").forEach(b => b.onclick = () => { setDog(b.dataset.dogsel); toast("check", "Odabran: " + get(b.dataset.dogsel).name); });
}

/* ---------- UKUĆANI I GOOGLE ---------- */
export function vUkucani() {
  const h = SY.household(), st = SY.status, ppl = people(), hn = houseName();
  const key = p => norm(p.email) || norm(p.name), dup = ppl.some((p, i) => ppl.findIndex(q => key(q) === key(p) || norm(q.name) === norm(p.name)) !== i);
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>Ukućani i Google Drive</h1>
  <div class="card" style="margin-top:14px"><h3>Kako radi</h3><ol class="ssteps small"><li>Jedna osoba spoji Google i napravi kućanstvo: u Driveu nastaje mapa <b>„Šapa po šapa”</b>.</li><li>Pozove ukućane e-mailom: Drive im podijeli mapu.</li><li>Oni otvore aplikaciju, spoje svoj Google, odaberu „Pridruži se” i izaberu sebe s popisa.</li><li>Sve se automatski sinkronizira: trening, šetnje, fotografije, hrana, zdravlje. Svatko unosi paralelno.</li></ol></div>
  <div class="card w" style="margin-top:14px"><div class="row wrapr"><h3>Google</h3><span class="sp tag ${st.state==="ok"?"b":st.state==="err"||st.state==="auth"?"c":""}">${esc(st.msg || (SY.connected() ? "Povezano" : "Nije povezano"))}</span></div>
   <p class="small">${st.email ? "Račun: <b>" + esc(st.email) + "</b>" : "Nisi prijavljen."}${st.last ? " · zadnja sinkronizacija " + new Date(st.last).toLocaleString(LOCALE) : ""}</p>
   <div class="row wrapr" style="margin-top:8px">${SY.connected() ? `<button class="btn ghost sm" id="gSync">${ic("sync")}Sinkroniziraj sada</button><button class="btn ghost sm" id="gOut">Odjava</button>` : `<button class="btn" id="gIn">${ic("cloud")}Spoji Google</button>`}</div></div>
  ${SY.connected() ? `<div class="card w" style="margin-top:14px"><h3>Dodatne Google usluge</h3><p class="small mute">Svaka se uključuje posebno i samo za tvoj račun. Aplikacija vidi samo datoteke koje sama napravi ili koje joj ti odabereš.</p>
   <div class="list">${[[SY.SC.cal,"Google kalendar","Podsjetnici za obroke, šetnje i veterinara stižu na mobitel"]].map(x => `<div class="li"><span>${x[1]}<br><span class="small mute">${x[2]}</span></span>${SY.hasScope(x[0]) && calendarState() === "on" ? `<span class="sp tag b">Uključeno</span>` : `<button class="btn ghost sm sp" data-scope="${x[0]}">Uključi</button>`}</div>`).join("")}</div></div>` : ""}
  <div class="card w" style="margin-top:14px"><div class="row wrapr"><h3>Kućanstvo${hn ? ": " + esc(hn) : ""}</h3><button class="btn ghost sm sp" id="hName">${ic("home")}${hn ? "Preimenuj" : "Daj naziv"}</button></div>${h ? `<p>Mapa: <a href="${SY.folderLink()}" target="_blank" rel="noopener">Šapa po šapa u Google Driveu ${ic("ext")}</a></p>
    <label class="f" for="shEmail">Pozovi ukućana (Gmail adresa)</label><div class="row"><input type="email" id="shEmail" placeholder="ime@gmail.com" autocomplete="email"><button class="btn" id="shGo">Pozovi</button></div>
    <div id="shList" class="small mute" style="margin-top:8px"></div><button class="btn ghost sm" id="hLeave" style="margin-top:10px">Odspoji ovaj uređaj od kućanstva</button>`
    : `<div class="row wrapr"><button class="btn" id="hNew" ${SY.connected()?"":"disabled"}>${ic("plus")}Napravi kućanstvo</button><button class="btn ghost" id="hJoin" ${SY.connected()?"":"disabled"}>Pridruži se postojećem</button></div><div id="hList" style="margin-top:10px"></div>`}</div>
  <div class="card w" style="margin-top:14px"><div class="row wrapr"><h3>Osobe</h3><button class="btn ghost sm sp" id="pAdd">${ic("plus")}Dodaj osobu</button></div>
   <p class="small mute">Na ovom uređaju koristi: <b>${esc((person()||{}).name||"")}</b>. Svaka osoba ima svoj napredak u vještinama.</p>
   ${dup ? `<p class="fb show down" style="margin:8px 0">Neka osoba ima više profila (isto ime ili Gmail). Dodirni višak profila i odaberi <b>Spoji</b>: napredak, treninzi i šetnje prelaze na pravi profil.</p>` : ""}
   <div class="list">${ppl.map(p => `<button data-person="${p.id}"><i class="dot" style="background:${esc(p.color||"#888")}"></i><span>${esc(p.name)}<br><span class="small mute">${esc(p.email||"")}</span></span>${p.id === S.me ? `<span class="sp tag b">Ja</span>` : `<span class="sp small">Uredi, spoji ili prebaci</span>`}</button>`).join("")}</div></div>
  </div></section>`;
}
export function bindUkucani() {
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  on("#gIn", async () => { try { const em = await SY.signIn(); const me = person(); if (me && !me.email && em) save(Object.assign({}, me, {email: em})); toast("check", "Google povezan"); window.APP.render(); } catch (e) { toast("alert", e.message); } });
  on("#gOut", () => { SY.signOut(); window.APP.render(); });
  on("#gSync", async () => { await SY.syncNow(true); toast(SY.status.state === "ok" ? "check" : "alert", SY.status.msg); window.APP.render(); });
  on("#hNew", async () => { try { await SY.createHousehold(); toast("check", "Kućanstvo napravljeno u Google Driveu"); window.APP.render(); } catch (e) { toast("alert", e.message); } });
  on("#hJoin", async () => { const box = $("#hList"); box.innerHTML = `<p class="mute">Tražim…</p>`;
    try { const ls = await SY.listHouseholds(); box.innerHTML = (ls.length ? `<div class="list">${ls.map(f => `<button data-hj="${esc(f.id)}">${ic("cloud")}<span>${esc(f.name || APP_NAME)}<br><span class="small mute">${esc((f.owners||[]).map(o => o.displayName || o.emailAddress).join(", "))} · ${new Date(f.modifiedTime).toLocaleDateString(LOCALE)}</span></span></button>`).join("")}</div>` : `<p class="mute">Aplikacija ne vidi dijeljenu mapu automatski. Odaberi je ručno.</p>`) + `<button class="btn ghost sm" id="hPick" style="margin-top:8px">${ic("search")}Odaberi mapu u Google Driveu</button>`;
      $("#hPick").onclick = async () => { try { const id = await SY.pickFolder(); box.innerHTML = `<p class="mute">Učitavam podatke…</p>`; await SY.joinHousehold(id); toast("check", "Pridružen kućanstvu"); choosePerson(); } catch (e) { toast("alert", e.message); } };
      box.querySelectorAll("[data-hj]").forEach(b => b.onclick = async () => { box.innerHTML = `<p class="mute">Učitavam podatke…</p>`; try { await SY.joinHousehold(b.dataset.hj); toast("check", "Pridružen kućanstvu"); choosePerson(); } catch (e) { toast("alert", e.message); } }); }
    catch (e) { box.innerHTML = `<p class="mute">${esc(e.message)}</p>`; } });
  on("#shGo", async () => { const em = $("#shEmail").value.trim(); if (!/^\S+@\S+\.\S+$/.test(em)) { toast("alert","Upiši ispravan e-mail"); return; }
    try { await SY.shareWith(em); if (!people().some(p => norm(p.email) === norm(em))) save({c:"person", name: em.split("@")[0], email: em, color: COLORS[people().length % COLORS.length], created: Date.now()}); toast("check", "Poziv poslan na " + em); $("#shEmail").value = ""; listShares(); } catch (e) { toast("alert", e.message); } });
  on("#hLeave", async () => { if (await confirmBox("Ovaj uređaj prestaje sinkronizirati s kućanstvom. Podaci u Driveu ostaju.")) { SY.leaveHousehold(); window.APP.render(); } });
  on("#pAdd", () => personSheet({}));
  on("#hName", async () => { const v = await formBox("Naziv kućanstva", `<label class="f" for="hnN">Naziv</label><input type="text" id="hnN" name="n" maxlength="60" placeholder="npr. Horvati" value="${esc(houseName())}" required><p class="small mute">Vide ga svi ukućani.</p>`); if (v && v.n.trim()) { setHouseName(v.n); toast("check", "Naziv kućanstva spremljen"); } });
  document.querySelectorAll("[data-scope]").forEach(b => b.onclick = async () => { try { await SY.ensureScope(b.dataset.scope); if (b.dataset.scope === SY.SC.cal) await calendarSync(true); toast("check", "Uključeno"); window.APP.render(); } catch (e) { toast("alert", e.message); } });
  document.querySelectorAll("[data-person]").forEach(b => b.onclick = () => personSheet(get(b.dataset.person)));
  if ($("#shList")) listShares();
}
/* tko ima pristup mapi kućanstva u Google Driveu; vlasnik mape može ukinuti pristup */
async function listShares() {
  const el = $("#shList"); if (!el) return;
  try { const ps = await SY.listShares(), owner = ps.find(p => p.role === "owner"), iOwn = owner && norm(owner.emailAddress) === norm(SY.status.email);
    el.innerHTML = `<b>Pristup mapi u Google Driveu</b><div class="list" style="margin-top:6px">${ps.map(p => `<div class="li"><span>${esc(p.displayName || p.emailAddress || "?")}<br><span class="small mute">${esc(p.emailAddress || "")} · ${p.role === "owner" ? "vlasnik" : p.role === "writer" ? "može uređivati" : "može gledati"}</span></span>${iOwn && p.role !== "owner" ? `<button class="btn ghost sm sp" data-unshare="${esc(p.id)}" data-who="${esc(p.emailAddress || p.displayName || "")}">Ukloni pristup</button>` : ""}</div>`).join("")}</div>${owner && !iOwn ? `<p class="small mute" style="margin-top:6px">Pristup može ukinuti samo vlasnik mape (${esc(owner.emailAddress || owner.displayName || "")}).</p>` : ""}`;
    el.querySelectorAll("[data-unshare]").forEach(b => b.onclick = async () => {
      if (!await confirmBox(`Ukloniti pristup za ${b.dataset.who}? Više neće vidjeti ni sinkronizirati podatke kućanstva. Profil osobe i njezini dosadašnji zapisi ostaju.`, "Ukloni pristup")) return;
      try { await SY.unshare(b.dataset.unshare); toast("check", "Pristup uklonjen"); listShares(); } catch (e) { toast("alert", e.message); } });
  } catch (e) { el.textContent = ""; }
}
function personSheet(p) {
  let color = p.color || COLORS[people().length % COLORS.length];
  openSheet(p.id ? "Osoba" : "Nova osoba", `<form id="pf"><label class="f" for="pfN">Ime</label><input type="text" id="pfN" value="${esc(p.name||"")}" required>
   <label class="f" for="pfE">Gmail (za dijeljenje)</label><input type="email" id="pfE" value="${esc(p.email||"")}">
   <label class="f">Boja</label><div class="chips">${COLORS.map(c => `<button type="button" class="swatch" data-col="${c}" style="background:${c}" aria-pressed="${c===color}" aria-label="Boja"></button>`).join("")}</div>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">Spremi</button>${p.id && p.id !== S.me ? `<button type="button" class="btn ghost" id="pfMe">Koristi ovaj profil na ovom uređaju</button><button type="button" class="btn ghost" id="pfDel">${ic("trash")}Ukloni</button>` : ""}</div></form>
   ${p.id && people().length > 1 ? `<div class="card" style="margin-top:18px"><h3>Spoji s drugim profilom</h3><p class="small mute">Za dvostruke profile iste osobe. Napredak u vještinama, treninzi, šetnje i ostali zapisi ovog profila prelaze na odabranu osobu, a ovaj profil nestaje sa svih uređaja.</p>
    <label class="f" for="pfInto">Spoji „${esc(p.name)}” u</label><div class="row"><select id="pfInto">${people().filter(q => q.id !== p.id).map(q => `<option value="${q.id}" ${q.id === S.me ? "selected" : ""}>${esc(q.name)}${q.email ? " (" + esc(q.email) + ")" : ""}${q.id === S.me ? " · ja" : ""}</option>`).join("")}</select><button type="button" class="btn ghost" id="pfMerge">Spoji</button></div></div>` : ""}`);
  if ($("#pfMe")) $("#pfMe").onclick = () => { setMe(p.id); closeSheet(); toast("check", "Sada koristiš kao " + p.name); };
  if ($("#pfMerge")) $("#pfMerge").onclick = async () => { const into = get($("#pfInto").value); if (!into) return;
    if (!await confirmBox(`Spojiti „${p.name}” u „${into.name}”? Ovo se ne može poništiti.`, "Spoji")) return;
    const n = mergePeople(p.id, into.id); closeSheet(); toast("check", `Spojeno: ${n} ${n === 1 ? "zapis" : "zapisa"} prebačeno na ${into.name}`); };
  $("#sheetBody").querySelectorAll("[data-col]").forEach(b => b.onclick = () => { color = b.dataset.col; $("#sheetBody").querySelectorAll("[data-col]").forEach(x => x.setAttribute("aria-pressed", x.dataset.col === color)); });
  if ($("#pfDel")) $("#pfDel").onclick = async () => { if (!await confirmBox(`Ukloniti osobu „${p.name}” iz kućanstva? Njezini dosadašnji treninzi i šetnje ostaju u povijesti. Pristup Google Drive mapi ukida se posebno, pod Kućanstvo.`, "Ukloni")) return; save(Object.assign({}, p, {x:true})); closeSheet(); toast("check", p.name + " je uklonjen(a)"); };
  $("#pf").onsubmit = e => { e.preventDefault(); save(Object.assign({c:"person", created: Date.now()}, p, {name: $("#pfN").value.trim(), email: $("#pfE").value.trim(), color})); closeSheet(); };
}
export function choosePerson() {
  const ppl = people();
  openSheet("Tko si ti?", `<p>Odaberi sebe s popisa ili se dodaj kao novu osobu.</p><div class="list">${ppl.map(p => `<button data-me="${p.id}"><i class="dot" style="background:${esc(p.color||"#888")}"></i><span>${esc(p.name)}<br><span class="small mute">${esc(p.email||"")}</span></span></button>`).join("")}</div>
   <form id="cpNew" style="margin-top:14px"><label class="f" for="cpN">Ili novo ime</label><div class="row"><input type="text" id="cpN" placeholder="npr. Mama"><button class="btn">Dodaj</button></div></form>`);
  $("#sheetBody").querySelectorAll("[data-me]").forEach(b => b.onclick = () => { setMe(b.dataset.me); const me = person(); if (SY.status.email && me && !me.email) save(Object.assign({}, me, {email: SY.status.email})); closeSheet(); location.hash = "#danas"; });
  $("#cpNew").onsubmit = e => { e.preventDefault(); const n = $("#cpN").value.trim(); if (!n) return; const p = save({c:"person", name: n, email: SY.status.email || "", color: COLORS[people().length % COLORS.length], created: Date.now()}); setMe(p.id); closeSheet(); location.hash = "#danas"; };
}

/* ---------- POSTAVKE: AI, podaci ---------- */
export function vPostavke() {
  const c = aiCfg(), cid = local.get("gclient", "");
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>Postavke</h1>
  <div class="card w" style="margin-top:14px"><div class="row wrapr"><h3 style="margin:0">${ic("globe")}Jezik / Language</h3><select id="langSel" class="sp" aria-label="Jezik / Language" translate="no">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" ${k === lang ? "selected" : ""}>${n}</option>`).join("")}</select></div>
   <p class="small mute" style="margin-top:6px">${L("Na paw-to-paw.com aplikacija se otvara na jeziku preglednika (hrvatski ili engleski), na paw-to-paw.geekranius.stream na engleskom, a na sapa-po-sapa.geekranius.stream na hrvatskom. Odabir ovdje vrijedi za ovaj uređaj.", "At paw-to-paw.com the app opens in your browser’s language (English or Croatian), at paw-to-paw.geekranius.stream in English and at sapa-po-sapa.geekranius.stream in Croatian. Your choice here applies to this device.")}</p></div>
  <div class="card w" style="margin-top:14px"><h3>Moj AI</h3><p class="small mute">Svaka osoba spaja svoj AI. Ključ se sprema samo na ovom uređaju i ne dijeli se s ukućanima ni u Drive. Pretplata na ChatGPT Plus ili Claude Pro ne uključuje API; ključ se uzima na stranici pružatelja (plaća se po korištenju, za ovu aplikaciju obično nekoliko centi mjesečno).</p><p class="small mute">${L("Besplatno, uz dnevni limit: Groq ili OpenRouter s modelom openrouter/free. Dovoljno je napraviti račun i zalijepiti ključ.", "Free, with a daily limit: Groq, or OpenRouter with the model openrouter/free. Just create an account and paste the key.")}</p>
   <form id="aiF"><label class="f" for="aiP">Pružatelj</label><select id="aiP"><option value="">– odaberi –</option>${Object.entries(PROVIDERS).map(([k,p]) => `<option value="${k}" ${k===c.provider?"selected":""}>${esc(p.name)}</option>`).join("")}</select>
   <div id="aiLink" class="small" style="margin-top:6px"></div>
   <label class="f" for="aiK">API ključ</label><input type="password" id="aiK" value="${esc(c.key||"")}" autocomplete="off">
   <div class="two"><div><label class="f" for="aiM">Model (po želji)</label><input type="text" id="aiM" value="${esc(c.model||"")}" placeholder="zadano"></div><div id="aiBaseW" style="display:${c.provider==="custom"?"block":"none"}"><label class="f" for="aiB">Adresa API-ja</label><input type="url" id="aiB" value="${esc(c.base||"")}" placeholder="https://…/v1"></div></div>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" type="submit">Spremi</button><button class="btn ghost" type="button" id="aiTest">Testiraj</button></div></form></div>
  <details class="card w" style="margin-top:14px"><summary><b>Napredno: vlastiti Google projekt</b></summary><p class="small mute">Podaci su uvijek u tvom Google Driveu. Ako ne želiš koristiti zajedničku registraciju aplikacije, napravi svoj Google Cloud projekt (upute u README-u na GitHubu) i upiši njegove podatke. Prijava tada ide izravno, bez poslužitelja, i traje oko sat vremena prije ponovne potvrde.</p>
   <label class="f" for="gcid">OAuth Client ID (Web)</label><input type="text" id="gcid" value="${esc(cid)}" placeholder="…apps.googleusercontent.com">
   <label class="f" for="gkey">API ključ (za odabir mape)</label><input type="text" id="gkey" value="${esc(local.get("gapikey",""))}">
   <label class="f" for="gapp">Broj projekta (App ID)</label><input type="text" id="gapp" value="${esc(local.get("gappid",""))}" inputmode="numeric">
   <div class="row wrapr" style="margin-top:10px"><button class="btn ghost" id="gcidS">Spremi</button>${cid ? `<button class="btn ghost" id="gcidX">Vrati na zajednički</button>` : ""}</div></details>
  <div class="card w" style="margin-top:14px"><h3>Profil psa</h3><div class="row wrapr"><button class="btn ghost" data-avatar="1">${ic("paw")}Izgled i fotografija</button><button class="btn ghost" id="editDog">${ic("gear")}${L("Uredi", "Edit")} ${esc(dog().name)}</button></div>
   <h3 style="margin-top:18px">Opasna zona</h3><p class="small mute">Brisanje vrijedi za sve uređaje i ukućane u kućanstvu i ne može se poništiti.</p>
   <div class="row wrapr"><button class="btn ghost" id="resetDog">${ic("undo")}Resetiraj napredak</button><button class="btn danger" id="delDog">${ic("trash")}Obriši psa</button></div></div>
  <div class="card w" style="margin-top:14px"><h3>Prikaz psa</h3><p class="small mute">3D pas je prirodniji, ali troši više baterije. Lagani 2D crtež je za starije mobitele.</p>
   <label class="chk"><input type="checkbox" id="dog2d" ${local.get("dog2d", false) === true ? "checked" : ""}><span>Lagani 2D prikaz</span></label></div>
  <div class="card w" style="margin-top:14px" id="privCard"><h3>${L("Popis korisnika i anonimni podaci", "User list and anonymous data")}</h3>${REG.choicesHtml(L, {idp: "set"})}
   <p class="small mute">${L("Kad isključiš popis korisnika, tvoj zapis se briše s poslužitelja. Anonimni podaci pomažu svima: aplikacija iz njih računa koliko psima treba za pojedinu vještinu i koji su dijelovi aplikacije korisni.", "When you turn off the user list, your entry is deleted from the server. Anonymous data helps everyone: the app uses it to work out how long dogs take to learn each skill and which parts of the app are useful.")} <a href="${L("/privatnost.html", "/privacy.html")}">${L("Privatnost", "Privacy")}</a></p></div>
  <div class="card w" style="margin-top:14px"><h3>Podaci</h3><p class="small mute">${SY.household() ? "Sve se sprema na uređaj i u Google Drive kućanstva." : "Podaci su samo na ovom uređaju. Spoji Google Drive za sigurnosnu kopiju."}</p>
   <div class="row wrapr"><button class="btn ghost" id="exp">${ic("dl")}Izvoz (JSON)</button><label class="btn ghost">Uvoz<input type="file" accept="application/json" id="imp" hidden></label><button class="btn ghost" id="wipe">${ic("trash")}Obriši podatke s uređaja</button></div></div>
  </div></section>`;
}
export function bindPostavke() {
  if ($("#langSel")) $("#langSel").onchange = e => setLang(e.target.value);
  if ($("#dog2d")) $("#dog2d").onchange = e => { local.set("dog2d", e.target.checked); toast("check", "Primjenjuje se nakon ponovnog otvaranja"); setTimeout(() => location.reload(), 600); };
  if ($("#setReg")) $("#setReg").onchange = e => { REG.setChoices({reg: e.target.checked}); toast("check", e.target.checked ? L("Upisan/a si u popis korisnika. Hvala!", "You’re on the user list. Thank you!") : L("Zapis je obrisan s poslužitelja.", "Your entry was deleted from the server.")); };
  if ($("#setStats")) $("#setStats").onchange = e => REG.setChoices({stats: e.target.checked});
  const link = () => { const p = PROVIDERS[$("#aiP").value]; $("#aiLink").innerHTML = p && p.keyUrl ? `Ključ: <a href="${p.keyUrl}" target="_blank" rel="noopener">${esc(p.keyUrl)}</a> · zadani model: ${esc(p.model)}` : ""; $("#aiBaseW").style.display = $("#aiP").value === "custom" ? "block" : "none"; };
  $("#aiP").onchange = link; link();
  $("#aiF").onsubmit = e => { e.preventDefault(); setAi({provider: $("#aiP").value, key: $("#aiK").value.trim(), model: $("#aiM").value.trim(), base: $("#aiB").value.trim()}); toast("check","AI spremljen"); };
  $("#aiTest").onclick = async () => { setAi({provider: $("#aiP").value, key: $("#aiK").value.trim(), model: $("#aiM").value.trim(), base: $("#aiB").value.trim()});
    try { const r = await ask([{role:"user", content: L("Odgovori jednom kratkom rečenicom na hrvatskom: radi li veza?", "Answer in one short sentence in English: is the connection working?")}], {maxTokens: 60}); toast("check", r.slice(0, 120)); } catch (e) { toast("alert", e.message); } };
  $("#gcidS").onclick = () => { local.set("gclient", $("#gcid").value.trim()); local.set("gapikey", $("#gkey").value.trim()); local.set("gappid", $("#gapp").value.trim()); SY.signOut(); toast("check","Spremljeno. Ponovno se prijavi u Google."); setTimeout(() => location.reload(), 900); };
  if ($("#gcidX")) $("#gcidX").onclick = () => { ["gclient","gapikey","gappid"].forEach(k => local.set(k, "")); SY.signOut(); setTimeout(() => location.reload(), 300); };
  $("#editDog").onclick = () => dogWizard(dog());
  $("#delDog").onclick = () => purgeSheet(dog(), true);
  $("#resetDog").onclick = () => purgeSheet(dog(), false);
  $("#exp").onclick = () => exportAll();
  $("#imp").onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); const n = merge(j.recs || []); toast("check", `Uvezeno zapisa: ${n}`); } catch (err) { toast("alert","Neispravna datoteka"); } };
  $("#wipe").onclick = async () => { if (await confirmBox("Obrisati sve podatke s ovog uređaja (pse, napredak, fotografije, prijavu i postavke)? Ostali uređaji i Google Drive kućanstva ostaju netaknuti; pri ponovnom spajanju na isto kućanstvo podaci se vrate. Za brisanje psa svima koristi „Obriši psa”.", "Obriši s uređaja")) {
    await import("./vetshare.js").then(m => m.endAllShares()).catch(() => {});   // privremene karte za veterinara
    await wipeLocal(); localStorage.clear();
    try { (await navigator.serviceWorker.getRegistrations()).forEach(r => r.unregister()); (await caches.keys()).forEach(k => caches.delete(k)); } catch (e) {}
    location.reload(); } };
}
function exportAll() { const blob = new Blob([JSON.stringify({app:"sapa-po-sapa", at: Date.now(), recs: [...S.recs.values()]})], {type:"application/json"}); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sapa-po-sapa-${dkey(Date.now())}.json`; a.click(); }

/* brisanje psa ili resetiranje napretka, uz jasno upozorenje i potvrdu upisom imena */
function purgeSheet(d, full) {
  const H = !!SY.household(), cnt = g => { const cs = new Set(g ? PURGE_KINDS[g].c : []); let n = 0; for (const r of S.recs.values()) if (!r.x && r.dog === d.id && (!g || cs.has(r.c))) n++; return n; };
  openSheet(full ? "Obriši psa" : "Resetiraj napredak", `<div class="card w warnbox">
    <h3 style="margin-top:0">${ic("alert")} Pažnja: ovo se ne može poništiti</h3>
    ${full ? `<p>Brišeš psa <b>${esc(d.name)}</b> i <b>sve</b> njegove podatke (${cnt()} zapisa): trening, šetnje, dnevnik, obroke, zdravlje, podsjetnike, fotografije i videe.</p>`
      : `<p>Brišeš odabrane podatke psa <b>${esc(d.name)}</b>. Profil psa (ime, pasmina, dob, izgled) ostaje.</p>`}
    <p>${H ? "Brisanje se prenosi na <b>sve uređaje i sve ukućane</b> u kućanstvu pri sljedećoj sinkronizaciji. Nitko ga ne može vratiti." : "Podaci postoje samo na ovom uređaju i nestat će zauvijek."}</p>
    <p class="small mute">Fotografije i videi već poslani na Google Drive ostaju u mapi <i>media</i> dok ih ne obrišeš tamo. Ako želiš, prvo spremi kopiju.</p>
    <button type="button" class="btn ghost sm" id="pgExp">${ic("dl")}Spremi kopiju (JSON) prije brisanja</button></div>
   ${full ? "" : `<h3>Što obrisati</h3>${Object.entries(PURGE_KINDS).map(([k, v]) => `<label class="chk"><input type="checkbox" data-pg="${k}" ${k === "trening" ? "checked" : ""}><span>${esc(v.l)} <span class="small mute">(${cnt(k)})</span></span></label>`).join("")}`}
   <label class="f" for="pgName" style="margin-top:14px">Za potvrdu upiši ime psa: <b>${esc(d.name)}</b></label>
   <input id="pgName" autocomplete="off" autocapitalize="off" spellcheck="false">
   <div class="row wrapr" style="margin-top:14px"><button class="btn danger" id="pgGo" disabled>${ic("trash")}${full ? "Trajno obriši psa" : "Trajno obriši odabrano"}</button><button class="btn ghost" data-close="1">Odustani</button></div>`);
  $("#pgExp").onclick = exportAll;
  const ok = () => { $("#pgGo").disabled = norm($("#pgName").value) !== norm(d.name) || (!full && !document.querySelector("[data-pg]:checked")); };
  $("#pgName").oninput = ok; document.querySelectorAll("[data-pg]").forEach(c => c.onchange = ok);
  $("#pgGo").onclick = async () => {
    if (!(await confirmBox(full ? `Zadnja provjera: trajno obrisati ${d.name} i sve podatke${H ? " na svim uređajima kućanstva" : ""}?` : `Zadnja provjera: trajno obrisati odabrani napredak psa ${d.name}${H ? " na svim uređajima kućanstva" : ""}?`, "Da, obriši"))) return;
    const groups = full ? null : [...document.querySelectorAll("[data-pg]:checked")].map(c => c.dataset.pg);
    if (!groups || groups.includes("pracenje")) { try { const {api} = await import("../track-api.js"); await Promise.all(list("tracker", r => r.dog === d.id && r.srv).map(r => api.del(r.srv).catch(() => {}))); } catch (e) {} }
    if (!groups || groups.includes("zdravlje")) import("./vetshare.js").then(m => m.endShare(d.id)).catch(() => {});
    const n = purgeDog(d.id, groups);
    closeSheet(); toast("check", full ? `${d.name} je obrisan (${n} zapisa)` : `Obrisano zapisa: ${n}`);
    if (H) SY.syncNow(); location.hash = full ? "#danas" : "#postavke"; window.APP.render(true);
  };
}

/* ---------- DIJELJENJE ---------- */
export function vDijeljenje() {
  const t = tgCfg(), A = [["ach","Postignuća i svladane vještine"],["walk","Sažetak šetnje (s fotografijom)"],["ses","Svaki trening"],["vet","Cijepljenja i antiparazitici"],["mood","Dnevnik stanja"]];
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>Dijeljenje</h1>
  <div class="card w" style="margin-top:14px"><h3>Podijeli sada</h3><p class="small mute">Otvara WhatsApp, Telegram, Viber ili drugu aplikaciju na mobitelu; ti odabereš grupu.</p>
   <div class="row wrapr"><button class="btn ghost" data-sh="prog">${ic("chart")}Napredak tjedna</button><button class="btn ghost" data-sh="vet">${ic("heart")}Zdravstvena karta</button><button class="btn ghost" data-sh="dog">${ic("paw")}Podaci o psu</button></div></div>
  <div class="card w" style="margin-top:14px"><h3>Telegram grupa (automatski)</h3>
   <ol class="ssteps small"><li>U Telegramu otvori <b>@BotFather</b>, pošalji <code>/newbot</code> i kopiraj token.</li><li>Dodaj bota u svoju obiteljsku grupu i pošalji bilo koju poruku u grupu.</li><li>Zalijepi token ispod i dodirni „Pronađi grupu”.</li></ol>
   <label class="f" for="tgT">Token bota</label><input type="password" id="tgT" value="${esc(t.token||"")}" autocomplete="off">
   <div class="row wrapr" style="margin-top:10px"><button class="btn ghost" id="tgFind">Pronađi grupu</button>${t.chat ? `<span class="tag b">${esc(t.chatName || t.chat)}</span>` : ""}</div><div id="tgChats" style="margin-top:8px"></div>
   <label class="f">Automatski šalji u grupu</label>${A.map(a => `<label class="chk"><input type="checkbox" data-tga="${a[0]}" ${t.auto && t.auto[a[0]] ? "checked" : ""}><span>${a[1]}</span></label>`).join("")}
   <div class="row wrapr" style="margin-top:10px"><button class="btn ghost" id="tgTest" ${tgReady()?"":"disabled"}>Pošalji probnu poruku</button></div>
   <p class="small mute" style="margin-top:8px">Postavke Telegrama dijele se s ukućanima preko Google Drivea, pa automatske poruke šalju svi uređaji.</p></div>
  <div class="card w" style="margin-top:14px"><h3>WhatsApp</h3><p class="small">WhatsApp ne dopušta aplikacijama da same šalju u grupu. Gumbi „Podijeli” otvaraju WhatsApp s gotovom porukom i fotografijom, a ti samo odabereš grupu.</p></div>
  </div></section>`;
}
export function dogText() { const d = dog(); return `🐾 ${d.name}\n${breedName(d.breed)} · ${t(d.sex === "f" ? "ženka" : "mužjak")}${d.neut ? t(", kastriran/a") : ""}\n${t("Rođen/a:")} ${d.birth ? new Date(d.birth).toLocaleDateString(LOCALE) : "-"}\n${t("Čip:")} ${d.chip || "-"}\n${t("Veterinar:")} ${vetText(d) || "-"}\n${t("Alergije:")} ${d.allergies || "-"}`; }
export function bindDijeljenje() {
  document.querySelectorAll("[data-sh]").forEach(b => b.onclick = () => { const k = b.dataset.sh; sysShare(k === "prog" ? progressText() : k === "vet" ? kartaText() : dogText()).catch(() => {}); });
  $("#tgT").onchange = () => setTg({token: $("#tgT").value.trim()});
  $("#tgFind").onclick = async () => { const box = $("#tgChats"); box.innerHTML = `<p class="mute">Tražim…</p>`;
    try { const ch = await tgFindChats($("#tgT").value.trim()); box.innerHTML = ch.length ? `<div class="list">${ch.map(c => `<button data-tgc="${esc(String(c.id))}" data-tgn="${esc(c.name)}">${ic("send")}<span>${esc(c.name)}</span></button>`).join("")}</div>` : `<p class="mute">Nema poruka. Dodaj bota u grupu, pošalji poruku u grupu i pokušaj ponovno.</p>`;
      box.querySelectorAll("[data-tgc]").forEach(x => x.onclick = () => { setTg({chat: x.dataset.tgc, chatName: x.dataset.tgn}); toast("check", "Grupa odabrana"); window.APP.render(); }); }
    catch (e) { box.innerHTML = `<p class="mute">${esc(e.message)}</p>`; } };
  document.querySelectorAll("[data-tga]").forEach(c => c.onchange = () => { const a = Object.assign({}, tgCfg().auto); a[c.dataset.tga] = c.checked; setTg({auto: a}); });
  $("#tgTest").onclick = () => tgSend(L(`👋 Šapa po šapa je spojena s ovom grupom (${dog().name}).`, `👋 Paw to Paw is connected to this group (${dog().name}).`)).then(() => toast("check","Poslano"), e => toast("alert", e.message));
}

/* ---------- PRVO POKRETANJE ---------- */
/* Tijek: početak (ime + novi pas, ili prijava Googleom) → traženje kućanstva u Driveu → učitavanje → „Tko si ti?” (postojeće osobe ili dodaj me) */
export function vWelcome() {
  return `<div class="wiz" id="welcome"><div class="row" style="justify-content:flex-end;gap:6px;margin:-8px 0 10px" role="group" aria-label="${L("Jezik", "Language")}">${Object.entries(LANGS).map(([k, n]) => `<button type="button" class="chip" data-wlang="${k}" aria-pressed="${k === lang}" translate="no" lang="${k}">${n}</button>`).join("")}</div><div class="band" style="border-radius:22px;padding:20px;display:grid;grid-template-columns:minmax(0,1fr) clamp(110px,30vw,150px);gap:10px;align-items:end">
   <div><h1 style="font-size:clamp(30px,6vw,42px)">Šapa po šapa</h1><p>Trening nagrađivanjem, šetnje, hrana, zdravlje i dnevnik psa. Za cijelo kućanstvo.</p></div><div>${window.mascotSVG("sit", {cls: "hero-dog", label: L("Pas sjedi", "A sitting dog")})}</div></div>
   ${installSlot()}
   <div id="welStage"></div>
   <p class="small mute" style="margin-top:14px">Podaci se spremaju na tvoj mobitel. Google Drive možeš spojiti odmah ili kasnije: sve ide u <b>tvoj vlastiti</b> Drive, za sigurnosnu kopiju i dijeljenje s ukućanima. <a href="${L("/privatnost.html", "/privacy.html")}">Privatnost</a> · <a href="${L("/uvjeti.html", "/terms.html")}">Uvjeti</a></p></div>`;
}
let welGen = 0;
const welStage = html => { const el = $("#welStage"); if (el) el.innerHTML = html; return el; };
const welBusy = msg => welStage(`<div class="alert" style="margin-top:20px" role="status">${ic("sync")}<div>${msg}</div></div>`);
function welError(msg, retry) {
  welStage(`<div class="alert" style="margin-top:20px" role="alert">${ic("alert")}<div>${esc(msg)}</div></div>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" type="button" id="welRetry">${ic("sync")}${L("Pokušaj ponovno", "Try again")}</button><button class="btn ghost" type="button" id="welBack">${L("Natrag", "Back")}</button></div>`);
  $("#welRetry").onclick = retry;
  $("#welBack").onclick = () => { SY.leaveHousehold(); SY.signOut(); welStart(); };
}
export function bindWelcome() {
  document.querySelectorAll("[data-wlang]").forEach(b => b.onclick = () => { if (b.dataset.wlang !== lang) setLang(b.dataset.wlang); });
  if (SY.household()) welPick();
  else if (SY.connected()) welFind();
  else welStart();
}
function welStart() {
  ++welGen;
  welStage(`<form id="wel" style="margin-top:20px"><label class="f" for="welN">Kako se zoveš?</label><input type="text" id="welN" placeholder="npr. Ana" required autocomplete="given-name">
   <fieldset class="welask"><legend>${L("Pomozi nam razvijati aplikaciju", "Help us build the app")}</legend>${REG.choicesHtml(L, {idp: "wel"})}<p class="small mute">${L("Oboje je dobrovoljno. Odluku mijenjaš u Postavkama.", "Both are optional. You can change this in Settings.")}</p></fieldset>
   <div id="betaBox"></div>
   <div id="welBtns"><div class="row wrapr" style="margin-top:18px"><button class="btn" type="submit" data-mode="new">${ic("plus")}Počni s novim psom</button><button class="btn ghost" type="button" data-mode="join">${ic("cloud")}${L("Prijava Googleom", "Sign in with Google")}</button></div>
   <p class="small mute" style="margin-top:8px">${L("Već koristiš aplikaciju ili te netko pozvao u kućanstvo? Prijavi se Googleom i odaberi sebe s popisa, bez upisivanja imena.", "Already using the app, or invited to a household? Sign in with Google and pick yourself from the list, no need to type your name.")}</p></div></form>`);
  betaGate();
  $("#wel [data-mode=join]").onclick = async () => { welChoices(); try { await SY.signIn(); local.set("betaOk", true); welFind(); } catch (err) { toast("alert", err.message); } };
  $("#wel").onsubmit = e => { e.preventDefault(); const n = $("#welN").value.trim(); if (!n) { $("#welN").focus(); return; } welChoices();
    setMe(save({c:"person", name: n, color: COLORS[0], created: Date.now()}).id); dogWizard({}); };
}
/* pristanak s ekrana dobrodošlice (popis korisnika, anonimni podaci) */
const welChoices = () => { const r = $("#welReg"), st = $("#welStats"); if (r && st) REG.setChoices({reg: r.checked, stats: st.checked}); };
/* zatvorena beta: novi korisnik se prvo prijavi Googleom (mjesto dobiva tko ima pozivnicu i stigne prvi) */
async function betaGate() {
  if (local.get("betaOk", false)) return;
  const g = welGen;
  let st; try { const r = await fetch("/api/beta/status?invite=" + encodeURIComponent(local.get("invite", "")), {cache: "no-store"}); if (!r.ok) return; st = await r.json(); } catch (e) { return; }
  if (!st || st.mode !== "invite" || g !== welGen) return;
  const box = $("#betaBox"), btns = $("#welBtns"); if (!box || !btns) return;
  btns.style.display = "none";
  const inv = st.invite, ok = inv && inv.valid;
  const msg = ok ? L(`<b>Pozvan/a si u zatvorenu betu.</b> Slobodnih mjesta: <b>${inv.left}</b>. Prijavi se Google računom i mjesto je tvoje.`, `<b>You’re invited to the closed beta.</b> Places left: <b>${inv.left}</b>. Sign in with your Google account and the place is yours.`)
    : inv || st.left <= 0 ? L("<b>Trenutno je popunjen broj testnih korisnika.</b> Aplikacija je u zatvorenoj beti; pokušaj ponovno kasnije.", "<b>All tester places are currently taken.</b> The app is in closed beta; please try again later.")
    : L("<b>Aplikacija je trenutno u zatvorenoj beti.</b> Ulaz je moguć uz pozivnicu.", "<b>The app is currently in closed beta.</b> You can join with an invitation.");
  box.innerHTML = `<div class="alert" style="margin-top:16px">${ic(ok ? "star" : "lock")}<div>${msg}</div></div>
   <button class="btn ${ok ? "" : "ghost"}" type="button" id="betaIn" style="margin-top:12px">${ic("cloud")}${ok ? L("Prijava Googleom", "Sign in with Google") : L("Već imam pristup: prijava Googleom", "I already have access: sign in with Google")}</button>`;
  $("#betaIn").onclick = async () => {
    welChoices(); try { await SY.signIn(); local.set("betaOk", true); toast("check", L("Dobrodošao/la u betu!", "Welcome to the beta!")); welFind(); }
    catch (err) { if (err.beta) box.querySelector(".alert div").innerHTML = esc(err.message); else toast("alert", err.message); }
  };
}
/* prijavljen, a ovaj uređaj još nije u kućanstvu: potraži mape „Šapa po šapa” u Driveu */
async function welFind() {
  const g = ++welGen;
  welBusy(L("Tražim tvoje kućanstvo u Google Driveu…", "Looking for your household in Google Drive…"));
  let found;
  try { const ls = await SY.listHouseholds(); found = await Promise.all(ls.slice(0, 8).map(async f => Object.assign({}, f, await SY.peekHousehold(f.id).catch(() => ({devices: 0, last: 0}))))); }
  catch (e) { if (g === welGen) welError(e.message, welFind); return; }
  if (g !== welGen || !$("#welStage")) return;
  found.sort((a, b) => (b.last || 0) - (a.last || 0) || String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
  const full = found.filter(f => f.devices), empty = found.filter(f => !f.devices);
  if (full.length === 1) return welJoin(full[0].id);
  const em = SY.status.email, owner = f => (f.owners || []).map(o => o.displayName || o.emailAddress).join(", ");
  welStage(`<h2 style="margin-top:22px">${full.length ? L("Odaberi kućanstvo", "Choose your household") : L("Dobro došao/la!", "Welcome!")}</h2>
   <p class="small mute">${em ? L(`Prijavljen/a si kao <b>${esc(em)}</b>. `, `Signed in as <b>${esc(em)}</b>. `) : ""}${full.length ? L("U tvom Google Driveu ima više mapa „Šapa po šapa” s podacima. Odaberi svoju.", "There are several “Šapa po šapa” folders with data in your Google Drive. Pick yours.") : L("U tvom Google Driveu još nema podataka ove aplikacije.", "There’s no data from this app in your Google Drive yet.")}</p>
   ${full.length ? `<div class="list" style="margin-top:10px">${full.map(f => `<button type="button" data-hj="${esc(f.id)}">${ic("home")}<span><span translate="no">${esc(owner(f) || "Google Drive")}</span><br><span class="small mute">${L("uređaja", "devices")}: ${f.devices} · ${new Date(f.last || f.modifiedTime).toLocaleDateString(LOCALE)}</span></span></button>`).join("")}</div>` : ""}
   <form id="welNew" style="margin-top:20px"><label class="f" for="welN">${full.length ? L("Ili počni ispočetka. Kako se zoveš?", "Or start fresh. What’s your name?") : L("Kako se zoveš?", "What’s your name?")}</label>
    <div class="row"><input type="text" id="welN" required autocomplete="given-name" value="${esc(local.get("gname", ""))}"><button class="btn">${ic("plus")}${L("Počni s novim psom", "Start with a new dog")}</button></div></form>
   <div class="card" style="margin-top:18px"><b>${L("Netko te pozvao u svoje kućanstvo?", "Invited to someone’s household?")}</b><p class="small mute">${L("Odaberi mapu „Šapa po šapa” koju ti je podijelio. Google aplikaciji daje pristup samo toj mapi.", "Pick the “Šapa po šapa” folder they shared with you. Google gives the app access to that folder only.")}</p>
    <button class="btn ghost" type="button" id="welPickF">${ic("search")}${L("Odaberi podijeljenu mapu", "Pick a shared folder")}</button></div>
   <p style="margin-top:14px"><button class="btn ghost sm" type="button" id="welOut">${L("Odjava i povratak", "Sign out and go back")}</button></p>`);
  document.querySelectorAll("#welStage [data-hj]").forEach(b => b.onclick = () => welJoin(b.dataset.hj));
  $("#welPickF").onclick = async () => { try { welJoin(await SY.pickFolder()); } catch (e) { if (!/otkazan|cancel/i.test(e.message)) toast("alert", e.message); } };
  $("#welOut").onclick = () => { SY.signOut(); welStart(); };
  $("#welNew").onsubmit = async e => { e.preventDefault(); const n = $("#welN").value.trim(); if (!n) return;
    const gg = ++welGen; welBusy(L("Pripremam kućanstvo u tvom Google Driveu…", "Setting up the household in your Google Drive…"));
    try { if (empty.length) await SY.joinHousehold(empty[0].id); else await SY.createHousehold(); }
    catch (err) { if (gg === welGen) welError(err.message, welFind); return; }
    if (gg !== welGen) return;
    setMe(save({c:"person", name: n, email: SY.status.email || "", color: COLORS[people().length % COLORS.length], created: Date.now()}).id); dogWizard({}); };
}
async function welJoin(id) {
  const g = ++welGen;
  welBusy(L("Učitavam podatke kućanstva…", "Loading household data…"));
  try { await SY.joinHousehold(id); }
  catch (e) { if (g === welGen) welError(e.message, () => welJoin(id)); return; }
  if (g === welGen) welPick();
}
/* „Tko si ti?”: postojeće osobe iz kućanstva (tvoj Google račun prvi) ili dodaj sebe */
function welPick() {
  ++welGen;
  const em = norm(SY.status.email), mine = p => em && norm(p.email) === em;
  const ppl = people().slice().sort((a, b) => (mine(b) ? 1 : 0) - (mine(a) ? 1 : 0)), hn = houseName(), ds = dogs();
  welStage(`<h2 style="margin-top:22px">${L("Tko si ti?", "Who are you?")}</h2>
   <p class="small mute">${hn ? `<span translate="no">${esc(hn)}</span> · ` : ""}${ds.length ? L("Psi", "Dogs") + `: <span translate="no">${ds.map(d => esc(d.name)).join(", ")}</span>` : L("U kućanstvu još nema pasa.", "No dogs in the household yet.")}</p>
   ${ppl.length ? `<div class="list" style="margin-top:10px">${ppl.map(p => `<button type="button" data-me="${p.id}"><i class="dot" style="background:${esc(p.color || "#888")}"></i><span><span translate="no">${esc(p.name)}</span><br><span class="small mute">${esc(p.email || "")}</span></span>${mine(p) ? `<span class="sp tag b">${L("tvoj Google račun", "your Google account")}</span>` : ""}</button>`).join("")}</div>` : ""}
   <form id="welNew" style="margin-top:20px"><label class="f" for="welN">${ppl.length ? L("Nisi na popisu? Dodaj se", "Not on the list? Add yourself") : L("Kako se zoveš?", "What’s your name?")}</label>
    <div class="row"><input type="text" id="welN" required autocomplete="given-name" value="${esc(ppl.some(mine) ? "" : local.get("gname", ""))}"><button class="btn">${ic("plus")}${L("Dodaj me", "Add me")}</button></div></form>
   <p class="small mute" style="margin-top:14px">${L("Ili u aplikaciji gdje vidiš psa otvori Više → Postavke → Izvoz (JSON) i tu datoteku učitaj ovdje:", "Or, in the app where you can see your dog, open More → Settings → Export (JSON) and load that file here:")}</p>
   <label class="btn ghost sm">${ic("dl")}${L("Učitaj izvoz (JSON)", "Load export (JSON)")}<input type="file" accept="application/json,.json" id="welImp" hidden></label>
   ${SY.connected() ? `<p style="margin-top:14px"><button class="btn ghost sm" type="button" id="welOther">${L("Drugo kućanstvo", "A different household")}</button></p>` : ""}`);
  const done = () => { if (dogs().length) { location.hash = "#danas"; window.APP.render(); } else noDogs(); };
  document.querySelectorAll("#welStage [data-me]").forEach(b => b.onclick = () => { setMe(b.dataset.me); const me = person(); if (SY.status.email && me && !me.email) save(Object.assign({}, me, {email: SY.status.email})); done(); });
  $("#welNew").onsubmit = e => { e.preventDefault(); const n = $("#welN").value.trim(); if (!n) return;
    setMe(save({c:"person", name: n, email: SY.status.email || "", color: COLORS[people().length % COLORS.length], created: Date.now()}).id); done(); };
  if ($("#welOther")) $("#welOther").onclick = () => { SY.leaveHousehold(); welFind(); };
}

/* u kućanstvu na Driveu još nema psa: ne gura odmah u novog psa (pas je možda na drugom uređaju koji još nije sinkronizirao) */
export function noDogs() {
  welStage(`<h2 style="margin-top:22px">${L("U kućanstvu još nema psa", "There’s no dog in the household yet")}</h2>
   <p>${L("Ako već imaš psa u aplikaciji na drugom mobitelu ili adresi (npr. sapa-po-sapa.geekranius.stream), otvori je tamo, prijavi se istim Google računom i dodirni gumb za sinkronizaciju (oblak gore desno). Zatim se vrati ovdje i dodirni „Učitaj ponovno”.", "If you already have your dog in the app on another phone or address (e.g. sapa-po-sapa.geekranius.stream), open it there, sign in with the same Google account and tap the sync button (cloud, top right). Then come back here and tap “Load again”.")}</p>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" type="button" id="welReload">${ic("sync")}${L("Učitaj ponovno", "Load again")}</button><button class="btn ghost" type="button" id="welNewDog">${ic("plus")}${L("Dodaj novog psa", "Add a new dog")}</button></div>
   <p class="small mute" style="margin-top:14px">${L("Ili u aplikaciji gdje vidiš psa otvori Više → Postavke → Izvoz (JSON) i tu datoteku učitaj ovdje:", "Or, in the app where you can see your dog, open More → Settings → Export (JSON) and load that file here:")}</p>
   <label class="btn ghost sm">${ic("dl")}${L("Učitaj izvoz (JSON)", "Load export (JSON)")}<input type="file" accept="application/json,.json" id="welImp" hidden></label>
   ${SY.connected() ? `<p style="margin-top:14px"><button class="btn ghost sm" type="button" id="welOther">${L("Drugo kućanstvo", "A different household")}</button></p>` : ""}`);
  $("#welReload").onclick = async () => { welBusy(L("Učitavam podatke kućanstva…", "Loading household data…")); local.set("seen", {});
    try { await SY.syncNow(true); } catch (e) {}
    if (dogs().length) { toast("check", L("Pas je učitan", "Dog loaded")); location.hash = "#danas"; window.APP.render(); } else { noDogs(); toast("alert", L("Psa još nema na Google Driveu.", "The dog isn’t on Google Drive yet.")); } };
  $("#welNewDog").onclick = () => { window.APP.newDog = true; dogWizard({}); };
  $("#welImp").onchange = async e => {
    try { const j = JSON.parse(await e.target.files[0].text()); const n = merge(j.recs || []);
      toast("check", L(`Uvezeno zapisa: ${n}`, `Records imported: ${n}`));
      if (SY.household()) SY.syncNow().catch(() => {}); /* uvezeni zapisi idu i na Drive kućanstva */
      if (dogs().length) { location.hash = "#danas"; window.APP.render(); } else noDogs();
    } catch (err) { toast("alert", L("Neispravna datoteka", "Invalid file")); } };
  if ($("#welOther")) $("#welOther").onclick = () => { SY.leaveHousehold(); welFind(); };
}

/* natrag na dobrodošlicu: osoba bez ijednog zapisa (napravljena samo za novog psa) se ukloni da ne ostane dvaput */
export function toStart() {
  const me = person();
  if (me && !dogs().length && ![...S.recs.values()].some(r => !r.x && r.id !== me.id && (r.by === me.id || r.person === me.id))) {
    if (SY.household()) { /* u kućanstvu osobu zadrži (možda je na drugim uređajima), samo je ne odabiri */ }
    else save(Object.assign({}, me, {x: true}), true);
  }
  setMe(""); location.hash = ""; window.APP.render();
}

/* ---------- ČAROBNJAK ZA PSA ---------- */
let W = null, wStep = 0;
const COATS = ["#2b2b2b","#6b4a33","#b07a45","#d9a95b","#c8763a","#8e939b","#f1ede4","#8a4d24"];
/* čarobnjak se iscrtava ponovno na svaki dodir: isti pas (isto platno) ostaje, samo mijenja izgled i pozu,
   pa nema treptanja ni ponovnog učitavanja; na promjenu izgleda pas se razveseli (poziv na igru) */
function keepRig(old) {
  const nb = $("#dogWiz .rigbox"); if (!old || !old._rig || !nb) return;
  let o = {}; try { o = JSON.parse(nb.dataset.rig); } catch (e) {}
  let p = {}; try { p = JSON.parse(old.dataset.rig); } catch (e) {}
  const r = old._rig, lk = JSON.stringify([o.look, o.scale]);
  if (!old._lk) old._lk = JSON.stringify([p.look, p.scale]);
  nb.replaceWith(old); old.dataset.rig = nb.dataset.rig;
  if (old._lk && old._lk !== lk && r.setLook) { if (r.o) r.o.scale = o.scale; r.setLook(o.look); if (r.setPose) { r.setPose("bow"); clearTimeout(old._happy); old._happy = setTimeout(() => r.setPose(o.pose || "stand"), 1100); } }
  else if (r.setPose && r.pose !== o.pose) r.setPose(o.pose || "stand");
  old._lk = lk;
}
export function dogWizard(base) {
  const m = base.birth ? Math.round(ageM(base)) : 12;
  W = Object.assign({name:"", breed:"Mješanac", group:"mjesanac", size:"m", coat:"#b07a45", sex:"m", neut:false, origin:"skloniste", kids:false, cats:false, dogs:false, exp:"ima", mins:20, problems:[], goals:["osnove"]}, base, {ay: Math.floor(m/12), am: m%12, arrivedStr: base.arrived ? dkey(base.arrived) : dkey(Date.now())});
  W._ay = W.ay; W._am = W.am; wStep = 0; drawW();
}
function drawW() {
  const steps = ["Pas","Dob i podrijetlo","Dom","Ciljevi"], g = D.groups[W.group] || D.groups.mjesanac;
  const ch = (k, v, l) => `<button type="button" class="chip" data-w="${k}" data-v="${esc(String(v))}" aria-pressed="${String(W[k])===String(v)}">${esc(l)}</button>`;
  const multi = (k, v, l) => `<button type="button" class="chip" data-wm="${k}" data-v="${v}" aria-pressed="${W[k].includes(v)}">${esc(l)}</button>`;
  const tog = (k, l) => `<button type="button" class="chip" data-tog="${k}" aria-pressed="${!!W[k]}">${l}</button>`;
  let body = "";
  if (wStep === 0) body = `<label class="f" for="wName">Ime psa</label><input id="wName" type="text" value="${esc(W.name)}" placeholder="npr. Medo" autocomplete="off">
    <label class="f" for="wBreed">Pasmina</label><input id="wBreed" type="text" list="breeds" value="${esc(breedName(W.breed))}" translate="no"><datalist id="breeds">${D.breeds.map(b => `<option value="${esc(breedName(b[0]))}">`).join("")}</datalist>
    <label class="f" for="wGroup">Grupa (prilagodi ako je mješanac)</label><select id="wGroup">${Object.entries(D.groups).map(([k,gg]) => `<option value="${k}" ${k===W.group?"selected":""}>${esc(gg.name)}</option>`).join("")}</select>
    <label class="f">Veličina</label><div class="chips">${Object.entries(D.sizes).map(([k,z]) => ch("size",k,z.name)).join("")}</div>
    <label class="f">Boja (za ilustraciju)</label><div class="chips">${COATS.map(c => `<button type="button" class="swatch" data-w="coat" data-v="${c}" style="background:${c}" aria-label="Boja" aria-pressed="${W.coat===c}"></button>`).join("")}</div>
    <div class="row wrapr" style="margin-top:12px"><button type="button" class="btn ghost sm" id="wLook">${ic("paw")}Prilagodi izgled</button><button type="button" class="btn ghost sm" id="wPhoto">${ic("camera")}${W.photo ? "Promijeni fotografiju" : "Dodaj fotografiju"}</button></div>
    <label class="f">Spol</label><div class="chips">${ch("sex","m","Mužjak")}${ch("sex","f","Ženka")}${tog("neut","Kastriran/a")}</div>`;
  if (wStep === 1) body = `<label class="f">Koliko je star (otprilike)?</label><div class="two"><select id="wAy" aria-label="Godine">${Array.from({length:17},(_,i) => `<option value="${i}" ${i==W.ay?"selected":""}>${i} ${L("god.", i === 1 ? "yr" : "yrs")}</option>`).join("")}</select><select id="wAm" aria-label="Mjeseci">${Array.from({length:12},(_,i) => `<option value="${i}" ${i==W.am?"selected":""}>${i} ${L("mj.", "mo")}</option>`).join("")}</select></div>
    <label class="f">Odakle je?</label><div class="chips">${ch("origin","uzgajivac","Uzgajivač / štene")}${ch("origin","skloniste","Sklonište / udomljen")}${ch("origin","drugi","Od drugog vlasnika")}</div>
    <label class="f" for="wArr">Kad je došao k tebi? (ili planirani datum)</label><input id="wArr" type="date" value="${esc(W.arrivedStr)}">`;
  if (wStep === 2) body = `<label class="f">Tko još živi s psom?</label><div class="chips">${tog("kids","Djeca")}${tog("cats","Mačke")}${tog("dogs","Drugi psi")}</div>
    <label class="f">Tvoje iskustvo</label><div class="chips">${ch("exp","prvi","Prvi pas")}${ch("exp","ima","Imao/la sam pse")}${ch("exp","iskusan","Iskusan/na")}</div>
    <label class="f">Vrijeme za trening dnevno</label><div class="chips">${[10,20,40,60].map(x => ch("mins",x,x+" min")).join("")}</div>`;
  if (wStep === 3) body = `<label class="f">Što želiš postići?</label><div class="chips">${D.goals.map(x => multi("goals",x.id,x.name)).join("")}</div>
    <label class="f">Postoje li problemi?</label><div class="chips">${D.problems.map(p => multi("problems",p.id,p.name)).join("")}</div>
    <label class="chk" style="margin-top:14px"><input type="checkbox" id="wRem" ${W.id ? "" : "checked"}><span>Dodaj podsjetnike: obroci 8:00 i 18:00, šetnje 7:30 i 19:30</span></label>`;
  const oldRig = $("#dogWiz .rigbox[data-rig-on]");
  $("#main").innerHTML = `<div class="wiz" id="dogWiz"><div class="band" style="border-radius:22px;padding:18px;display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,46%);gap:10px;align-items:end">
    <div><h1 style="font-size:clamp(28px,5vw,40px)">${W.id ? "Uredi profil" : "Novi pas"}</h1><p>Plan, vođeni treninzi i podsjetnici prilagođeni baš tvom psu.</p></div>
    <div class="rigbox" data-rig="${esc(JSON.stringify({look: W.look || D.lookFor(W), pose: wStep===3 ? "sit" : "stand", scale: D.sizes[W.size].scale, cls:"hero-dog"}))}"></div></div>
    <div class="row" style="margin:18px 0 4px"><b>${L("Korak", "Step")} ${wStep+1} / 4 · ${t(steps[wStep])}</b></div><div class="meter"><i style="width:${(wStep+1)*25}%"></i></div>
    <form id="wForm">${body}<div class="row wrapr" style="margin-top:24px">${wStep?`<button type="button" class="btn ghost" id="wPrev">${ic("back")}Natrag</button>`:""}<button class="btn" type="submit">${wStep<3?"Dalje"+ic("next"):ic("check")+(W.id?"Spremi":"Napravi plan")}</button>${dogs().length ? `<button type="button" class="btn ghost" id="wCancel">Odustani</button>` : !W.id ? `<button type="button" class="btn ghost" id="wHome">${ic("home")}${L("Na početak", "Back to start")}</button>` : ""}</div></form></div>`;
  $("#nav").style.display = "none";
  keepRig(oldRig);
  const m = $("#main");
  m.querySelectorAll("[data-w]").forEach(b => b.onclick = () => { readW(); const k = b.dataset.w; W[k] = k === "mins" ? +b.dataset.v : b.dataset.v; if (k === "coat" && W.look) W.look = Object.assign({}, W.look, {c1: W.coat}); drawW(); });
  if ($("#wLook")) $("#wLook").onclick = () => { readW(); openAvatar(W, () => drawW()); };
  if ($("#wPhoto")) $("#wPhoto").onclick = () => { readW(); openAvatar(W, () => drawW(), "photo"); };
  window.initRigs && window.initRigs(m);
  m.querySelectorAll("[data-tog]").forEach(b => b.onclick = () => { readW(); W[b.dataset.tog] = !W[b.dataset.tog]; drawW(); });
  m.querySelectorAll("[data-wm]").forEach(b => b.onclick = () => { readW(); const k = b.dataset.wm, v = b.dataset.v; W[k] = W[k].includes(v) ? W[k].filter(x => x !== v) : W[k].concat(v); drawW(); });
  if ($("#wBreed")) $("#wBreed").onchange = () => setTimeout(() => { if (!$("#wBreed")) return; readW(); drawW(); }, 0);
  if ($("#wPrev")) $("#wPrev").onclick = () => { readW(); wStep--; drawW(); };
  if ($("#wCancel")) $("#wCancel").onclick = () => { W = null; $("#nav").style.display = ""; window.APP.render(); };
  /* bez psa nema „Odustani”: povratak na početak (prijava Googleom, pridruživanje kućanstvu, odabir osobe) */
  if ($("#wHome")) $("#wHome").onclick = () => { W = null; window.APP.newDog = false; toStart(); };
  $("#wForm").onsubmit = e => { e.preventDefault(); readW();
    if (wStep === 0 && !W.name) { $("#wName").focus(); return; }
    if (wStep < 3) { wStep++; drawW(); window.scrollTo(0,0); return; } finishW(); };
}
function readW() {
  const v = id => $(id) ? $(id).value : null; let changed = false;
  if ($("#wName")) W.name = v("#wName").trim();
  if ($("#wBreed")) { const nb = breedFromInput(v("#wBreed")); if (nb !== W.breed) { W.breed = nb; const b = D.breeds.find(x => norm(x[0]) === norm(nb)); if (b) { W.group = b[1]; W.size = b[2]; W.coat = b[3]; W.look = null; changed = true; } } }
  if ($("#wGroup") && !changed) W.group = $("#wGroup").value;
  if ($("#wAy")) { W.ay = +v("#wAy"); W.am = +v("#wAm"); }
  if ($("#wArr")) W.arrivedStr = v("#wArr");
}
function finishW() {
  const months = W.ay*12 + W.am, keep = W.id && W.ay === W._ay && W.am === W._am, addRem = $("#wRem") && $("#wRem").checked;
  const rec = Object.assign({}, W, {c:"dog", birth: keep ? W.birth : Date.now() - Math.max(2, months)*MON, arrived: W.arrivedStr ? new Date(W.arrivedStr + "T12:00:00").getTime() : Date.now(), created: W.created || Date.now()});
  ["ay","am","_ay","_am","arrivedStr"].forEach(k => delete rec[k]);
  const d = save(rec); setDog(d.id);
  W.problems.forEach(p => { if (!list("prob", r => r.dog === d.id && r.pid === p && !r.done).length) save({c:"prob", dog: d.id, pid: p, start: Date.now(), ans: null, m:{}}); });
  if (addRem) [["feed","08:00","Jutarnji obrok"],["feed","18:00","Večernji obrok"],["walk","07:30","Jutarnja šetnja"],["walk","19:30","Večernja šetnja"]].forEach(r => save({c:"rem", dog: d.id, kind: r[0], time: r[1], title: r[2], days: [], active: true}));
  W = null; $("#nav").style.display = ""; location.hash = "#danas"; window.APP.render(); window.scrollTo(0,0);
}
