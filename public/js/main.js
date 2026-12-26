/* Ulazna točka: pokretanje, navigacija, događaji, podsjetnici */
import { $, esc, S, boot, bus, dog, person, people, list, get, save, dogs, dkey, hm, local, blobs, dHR, setMe } from "./core.js";
import { t, L } from "./i18n.js";
import { ic, toast, openSheet, closeSheet, sheetOpen, onBack, closeTopBox, addMedia, viewMedia, hydrate, ytEmbed, ytId, formBox, dogFace } from "./ui.js";
import { openAvatar } from "./views/avatar.js";
import * as SY from "./sync.js";
import { startCalendar } from "./gcal.js";
import { sysShare } from "./share.js";
import { vTrening, trainEvents, socToggle, openSkill, startSession, openProblem, vProblemi, sessAttach, inSession, setTQ } from "./views/train.js";
import { vZnanje, znanjeEvents, setQ, doSearch, openArt, vNovosti, newsEvents, loadNews, vNapredak, vTrener, bindChat, vIzvori, checkAch, progressText } from "./views/learn.js";
import { vSetnja, bindWalk, walkEvents, walkAttach, openWalk, resumeIfActive, walking } from "./views/walk.js";
import { vHrana, bindHrana, careEvents, mealSheet, vZdravlje, bindZdravlje, vKarta, bindKarta, vPodsjetnici, bindPodsjetnici } from "./views/care.js";
import { vDnevnik, bindDnevnik, openDay } from "./views/journal.js";
import { vDanas, bindDanas } from "./views/today.js";
import { openChallenge, programCard, programOf, fillChallenges } from "./views/challenge.js";
import { shareCard } from "./card.js";
import { flush as hubFlush } from "./hub.js";
import { useRoute, regSoon, usageFlush } from "./reg.js";
import * as TOUR from "./tour.js";
import { ACH } from "./views/learn.js";
import { vPracenje, bindPracenje } from "./views/track.js";
import { vMcp, bindMcp } from "./views/mcp.js";
import { vIgra, bindIgra, gameSyncAll, takeGameCode } from "./views/game.js";
import { vAdmin, bindAdmin } from "./views/admin.js";
import { vKupnja, bindKupnja } from "./views/shop.js";
import { vKartice, bindKartice } from "./views/cards.js";
import { vPucnjava, bindPucnjava } from "./views/bangs.js";
import { vMjesta, bindMjesta, PUB } from "./views/places.js";
import { vTrazi, bindTrazi, openSearch, setGQ } from "./views/search.js";
import { vKliker, bindKliker } from "./views/clicker.js";
import { vVeterinari, bindVeterinari } from "./views/vets.js";
import { vHigijena, bindHigijena, openCare, careTabs, setHQ } from "./views/hygiene.js";
import { vStrahovi, openFear, fearTabs, setFQ } from "./views/fears.js";
import { vFavoriti, favTabs, setFavQ } from "./views/favs.js";
import { toggleFav } from "./favs.js";
import { startClicker } from "./clicker.js";
import { startCompanion } from "./companion.js";
import { vPratitelj, bindPratitelj } from "./views/companion.js";
import { vVise, bindVise, vUkucani, bindUkucani, vPostavke, bindPostavke, vDijeljenje, bindDijeljenje, vWelcome, bindWelcome, dogWizard, noDogs } from "./views/settings.js";

const NAV = [["danas","Danas","home"],["trening","Trening","train"],["setnja","Šetnja","walk"],["mjesta",L("Mapa", "Map"),"map"],["dnevnik","Dnevnik","cal"],["favoriti",L("Favoriti", "Favourites"),"heart"],["vise","Više","grid"]];
const ROUTES = {
  trazi:[vTrazi, bindTrazi], vodic:[TOUR.vVodic, TOUR.bindVodic], danas:[vDanas, bindDanas], trening:[vTrening, () => fillChallenges($("#main"))], setnja:[vSetnja, bindWalk], dnevnik:[vDnevnik, bindDnevnik], vise:[vVise, bindVise],
  hrana:[vHrana, bindHrana], zdravlje:[vZdravlje, bindZdravlje], karta:[vKarta, bindKarta], podsjetnici:[vPodsjetnici, bindPodsjetnici],
  problemi:[vProblemi], znanje:[vZnanje, doSearch], novosti:[vNovosti], napredak:[vNapredak, () => { const b = $("#shareProg"); if (b) b.onclick = () => sysShare(progressText()).catch(() => {}); }],
  pracenje:[vPracenje, bindPracenje], kupnja:[vKupnja, bindKupnja], kartice:[vKartice, bindKartice], pucnjava:[vPucnjava, bindPucnjava], mjesta:[vMjesta, bindMjesta], kliker:[vKliker, bindKliker], veterinari:[vVeterinari, bindVeterinari], higijena:[vHigijena, bindHigijena], strahovi:[vStrahovi], favoriti:[vFavoriti], igra:[vIgra, bindIgra], mcp:[vMcp, bindMcp], admin:[vAdmin, bindAdmin], trener:[vTrener, bindChat], pratitelj:[vPratitelj, bindPratitelj], ukucani:[vUkucani, bindUkucani], postavke:[vPostavke, bindPostavke], dijeljenje:[vDijeljenje, bindDijeljenje], izvori:[vIzvori]
};
const PARENT = {veterinari:"vise", kliker:"trening", vodic:"vise", kartice:"vise", kupnja:"vise", pucnjava:"vise", pracenje:"vise", igra:"vise", mcp:"vise", admin:"vise", hrana:"vise", higijena:"vise", strahovi:"vise", zdravlje:"vise", karta:"vise", podsjetnici:"vise", problemi:"vise", znanje:"vise", novosti:"vise", napredak:"vise", trener:"vise", pratitelj:"vise", ukucani:"vise", postavke:"vise", dijeljenje:"vise", izvori:"vise"};
const route = () => { const h = location.hash.replace("#", ""); return ROUTES[h] ? h : "danas"; };
let pendingRender = false;

function render(force) {
  /* javna karta (/mjesta, /places): samo karta, bez profila i ostatka aplikacije */
  if (PUB) { if (!force && $("#plMap")) return; if (!$("#logoPaw").firstChild) $("#logoPaw").innerHTML = `<img src="/icons/mark.svg" alt="" width="30" height="30">`;
    ["#nav", "#dogChip", "#searchBtn", "#helpBtn", "#syncBtn", "#aiBtn"].forEach(s => { const el = $(s); if (el) el.style.display = "none"; }); $(".logo").setAttribute("href", "/"); $("#main").innerHTML = vMjesta(); bindMjesta(); return; }
  if (!force && $("#main #dogWiz") && person() && dogs().length) return;
  const active = document.activeElement;
  if (!force && active && $("#main").contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName) && active.id !== "q") { pendingRender = true; return; }
  pendingRender = false;
  if (!$("#logoPaw").firstChild) $("#logoPaw").innerHTML = `<img src="/icons/mark.svg" alt="" width="30" height="30">`;
  syncPill();
  const gone = S.recs.get(S.me); if (gone && gone.x && gone.into && get(gone.into)) { setMe(gone.into); return; } /* profil spojen na drugom uređaju */
  /* administracija radi i bez profila (npr. na novoj adresi ili tuđem uređaju) */
  if (!person() && location.hash === "#admin") { $("#nav").style.display = "none"; $("#dogChip").style.display = "none"; $("#searchBtn").hidden = true; $("#main").innerHTML = vAdmin() + `<p class="wrap small"><a href="#danas">${L("← Aplikacija", "← App")}</a></p>`; bindAdmin(); return; }
  if (!person()) { if (!force && $("#welStage")) return; /* dobrodošlica vodi svoj tijek (prijava, kućanstvo, odabir osobe) */ $("#nav").style.display = "none"; $("#dogChip").style.display = "none"; $("#searchBtn").hidden = true; $("#main").innerHTML = vWelcome(); bindWelcome(); return; }
  if (!dog()) {
    if ($("#main #dogWiz")) return;
    /* član kućanstva bez psa na ovom uređaju: pas je možda još na Driveu ili drugom uređaju, pa ne nudi odmah novog psa */
    if (SY.household() && !window.APP.newDog) { if (!$("#main #welStage")) { $("#nav").style.display = "none"; $("#dogChip").style.display = "none"; $("#searchBtn").hidden = true; $("#main").innerHTML = `<section class="wrap"><div id="welStage"></div></section>`; noDogs(); } return; }
    $("#searchBtn").hidden = true; dogWizard({}); return;
  }
  const r = route(), nr = PARENT[r] || r;
  $("#nav").style.display = ""; $("#nav").innerHTML = NAV.map(t => `<a href="#${t[0]}" ${t[0]===nr?'aria-current="page"':""} class="${t[0]==="setnja"?"navwalk":""}">${ic(t[2])}<span>${t[1]}${t[0]==="setnja" && walking() ? " •" : ""}</span></a>`).join("");
  $("#dogChip").style.display = ""; $("#searchBtn").hidden = false; $("#dogName").textContent = dog().name; $("#dogChip").setAttribute("aria-label", "Pas: " + dog().name + (dogs().length > 1 ? ", promijeni psa" : ""));
  const ava = $("#dogAva"); const fk = [dog().id, dog().photoThumb, dog().showPhoto, JSON.stringify(dog().look || dog().breed)].join("|"); if (ava.dataset.k !== fk) { ava.dataset.k = fk; ava.innerHTML = dogFace(dog()); }
  checkAch();
  window.stopAnims && !sheetOpen() && window.stopAnims();
  useRoute(r); regSoon();
  let [view, bind] = ROUTES[r];
  /* greška u jednoj stranici ne smije ostaviti prethodnu stranicu na ekranu (izgleda kao da navigacija ne radi) */
  let html; try { html = view(); } catch (e) { console.error(e); html = `<section class="sec"><div class="wrap"><div class="alert">${ic("alert")}<div><b>${L("Ova stranica se trenutno ne može prikazati.", "This page can’t be shown right now.")}</b><br><span class="small">${esc(String(e && e.message || e))}</span><br><button class="btn ghost sm" id="errReport" style="margin-top:10px">${ic("help")}${L("Prijavi problem", "Report the problem")}</button></div></div></div></section>`;
    bind = () => { $("#errReport").onclick = () => import("./feedback.js").then(m => m.openFeedback({kind: "bug", text: L(`Stranica #${r} se ne prikazuje: `, `Page #${r} doesn’t show: `) + String(e && e.message || e)})); }; }
  $("#main").innerHTML = html; if (bind) try { bind(); } catch (e) { console.error(e); }
  window.initAnims && window.initAnims($("#main")); hydrate($("#main"));
}
function syncPill() {
  const s = SY.status, el = $("#syncBtn"); if (!el) return;
  el.innerHTML = ic(s.state === "busy" ? "sync" : "cloud"); el.className = "topbtn " + (s.state === "err" || s.state === "auth" ? "warn" : SY.household() ? "on" : "");
  el.title = SY.household() ? (s.msg || "Google Drive") : "Spoji Google Drive";
}
/* izbornik pasa iz zaglavlja: promjena psa, izgled, novi pas */
function dogMenu() {
  const cur = dog();
  openSheet("Psi", `<div class="list">${dogs().map(d => `<button class="li dogpick ${d.id === cur.id ? "on" : ""}" data-pickdog="${d.id}" aria-pressed="${d.id === cur.id}"><span class="dogava">${dogFace(d)}</span><span><b>${esc(d.name)}</b><br><span class="small mute">${esc(d.breed || "")}</span></span>${d.id === cur.id ? ic("check", "sp") : ""}</button>`).join("")}</div>
   <div class="row wrapr" style="margin-top:14px"><button class="btn ghost" data-avatar="1">${ic("paw")}Izgled i fotografija</button><button class="btn ghost" id="dmNew">${ic("plus")}Dodaj psa</button></div>`);
  document.querySelectorAll("[data-pickdog]").forEach(b => b.onclick = () => { window.CORE.setDog(b.dataset.pickdog); closeSheet(); });
  $("#dmNew").onclick = () => { closeSheet(); dogWizard({}); };
}
/* 3D pas: učitava se u pozadini; dok se ne učita (ili bez WebGL-a) prikazuje se 2D crtež */
const GL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")) && local.get("dog2d", false) !== true; } catch (e) { return false; } })();
let D3 = null; const d3p = GL ? import("./dog3d.js").then(m => (D3 = m)).catch(() => null) : Promise.resolve(null);
window.HAS3D = GL;
const nearIO = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { nearIO.unobserve(e.target); const f = e.target._near; e.target._near = null; f && f(); } }), {rootMargin: "500px 0px"}) : null;
const nearView = (el, fn) => { if (!nearIO) return fn(); const t = el.firstElementChild || el; t._near = fn; nearIO.observe(t); };   // .d3t nema vlastiti okvir (display: contents)
window.makeRig = (host, o) => D3 ? new D3.Dog3D(host, o) : new window.DogRig(host, o);
window.dog3dReady = () => d3p;
window.initRigs = root => {
  (root || document).querySelectorAll("[data-rig]:not([data-rig-on])").forEach(el => {
    el.setAttribute("data-rig-on", "1"); let o = {}; try { o = JSON.parse(el.dataset.rig); } catch (e) {}
    if (D3) { el._rig = new D3.Dog3D(el, o); return; }
    el._rig = new window.DogRig(el, o);
    d3p.then(m => { if (!m || !el.isConnected) return; const old = el._rig; const n = new m.Dog3D(el, Object.assign({}, o, {pose: old.pose, prop: old.prop})); old.stop(); el._rig = n; });
  });
  (root || document).querySelectorAll("[data-d3t]:not([data-d3t-on])").forEach(el => {
    el.setAttribute("data-d3t-on", "1"); let o = {}; try { o = JSON.parse(el.dataset.d3t); } catch (e) {}
    const sk = o.k && window.CORE && window.CORE.animOf ? window.CORE.animOf(o.k) : null;
    const go = () => d3p.then(m => { if (!m || !el.isConnected) return; const p = sk ? m.skillThumb(o.look, sk, o.w || 360) : m.thumb(o.look, o.pose || "stand", o.w || 360);
      p.then(u => { if (u && el.isConnected) el.innerHTML = `<img class="dog d3img ${sk ? "sk3" : ""} ${o.cls || ""}" src="${u}" alt="${(o.label || "Ilustracija psa").replace(/"/g, "")}">`; }); });
    if (sk) nearView(el, go); else go();   // slike vježbi crtaju se tek kad se približe zaslonu
  });
  (root || document).querySelectorAll("[data-shot]:not([data-shot-on])").forEach(el => { el.setAttribute("data-shot-on", "1"); if (!GL) return; const [id, i] = el.dataset.shot.split(":"), sk = window.CORE.animOf(id);
    nearView(el, () => import("./stage3d.js").then(m => m.stepShot(sk, sk.a, D.lookFor(dog()), +i, 360, 240, false, local.get("trainer", 0))).then(u => { if (u && el.isConnected) el.innerHTML = `<img src="${u}" alt="">`; }).catch(() => {})); });
};
window.addEventListener("online", () => hubFlush()); setTimeout(() => { hubFlush(); usageFlush(); }, 4000);
/* Garmin: nove šetnje sa sata pri otvaranju, povratku na zaslon i kad se vrati internet (najviše svakih 15 min) */
const garminAuto = () => { try { if ((JSON.parse(localStorage.getItem("sapa.garmin") || "null") || {}).key && person()) import("./views/walk.js").then(m => m.garminSync(false)); } catch (e) {} };
setTimeout(garminAuto, 5000); window.addEventListener("online", garminAuto);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") garminAuto(); });
window.APP = { render: () => render(true), pendingAttach: null };

/* ---------- događaji ---------- */
document.addEventListener("click", e => {
  if (e.target.closest("[data-gsearch]")) { openSearch(e.target.closest("[data-gsearch]").dataset.gsearch); return; }
  const el = e.target.closest("[data-fav],[data-ask],[data-favk],[data-go],[data-care],[data-harea],[data-fear],[data-farea],[data-skill],[data-start],[data-prob],[data-art],[data-close],[data-seg],[data-cat],[data-tf],[data-tprog],[data-enr],[data-acat],[data-ntype],[data-walk],[data-wq],[data-food],[data-meal],[data-meal-plan],[data-meal-new],[data-vet],[data-vet-new],[data-vetc],[data-vet-for],[data-appt],[data-appt-for],[data-appt-log],[data-appt-skip],[data-rem],[data-foodsw],[data-day],[data-view],[data-share-media],[data-ytlink],[data-yt],[data-chal],[data-progcard],[data-achcard],[data-copy],[data-consent],[data-avatar]");
  if (!el || el.tagName === "INPUT") return;
  const ds = el.dataset;
  if (ds.fav) { const on = toggleFav(ds.fav); if (on !== null) toast("heart", on ? L("Dodano u favorite", "Added to favourites") : L("Uklonjeno iz favorita", "Removed from favourites")); return; }
  if (ds.ask) { import("./askai.js").then(m => m.openAsk(ds.ask)); return; }
  if (ds.favk) { favTabs(ds.favk); return; }
  if (ds.go) { location.hash = "#" + ds.go; return; }
  if (ds.chal) { openChallenge(ds.chal); return; }
  if (ds.avatar) { const d = dog(); if (d) openAvatar(d, null, ds.avatar === "photo" ? "photo" : "avatar"); return; }
  if (ds.progcard) { const pg = programOf(ds.progcard); if (pg) programCard(pg); return; }
  if (ds.achcard) { const a = ACH.find(x => x.id === ds.achcard), d = dog(); if (a) shareCard({kicker: t("Postignuće"), title: a.n, sub: a.d}, L(`🏆 ${d.name}: ${a.n}! Trening bez sile uz aplikaciju Šapa po šapa. #SapaPoSapa`, `🏆 ${d.name}: ${a.n}! Force-free training with the Paw to Paw app. #PawToPaw`)); return; }
  if (ds.copy) { navigator.clipboard.writeText(ds.copy).then(() => toast("check", "Kopirano")); return; }
  if (ds.consent) { import("./hub.js").then(h => { h.setConsent(ds.consent === "1"); toast("check", ds.consent === "1" ? "Hvala! Šalju se samo anonimni podaci." : "U redu, ništa se ne šalje."); render(true); }); return; }
  if (ds.start) { startSession(ds.start); return; }
  if (ds.skill) { openSkill(ds.skill); return; }
  if (ds.care) { openCare(ds.care); return; }
  if (ds.fear) { openFear(ds.fear); return; }
  if (ds.farea) { fearTabs(ds.farea); return; }
  if (ds.harea) { careTabs(ds.harea); return; }
  if (ds.prob) { openProblem(ds.prob); return; }
  if (ds.art) { openArt(ds.art); return; }
  if (ds.close) { closeSheet(); return; }
  if (ds.view) { viewMedia(ds.view); return; }
  if (ds.yt) { ytEmbed(ds.yt, el.dataset.title); return; }
  if (ds.ytlink) { ytLink(ds.ytlink); return; }
  if (ds.shareMedia) { sysShare("📸 " + dog().name, [ds.shareMedia]).catch(() => {}); return; }
  if (ds.day && !el.classList.contains("chip")) { openDay(ds.day); return; }
  if (ds.mealNew) { mealSheet({}); return; }
  if (trainEvents(el, ds) || znanjeEvents(ds) || newsEvents(ds) || walkEvents(el, ds)) { render(true); return; }
  careEvents(el, ds);
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset && t.dataset.soc) { socToggle(t.dataset.soc, t.checked); return; }
  if (t.dataset && t.dataset.tfsel) { trainEvents(t, {tf: t.dataset.tfsel + ":" + t.value}); render(true); return; }
  if (t.dataset && t.dataset.attach) {
    const key = t.dataset.attach, files = [...(t.files || [])]; if (!files.length) return;
    t.value = ""; await attachFiles(key, files);
  }
});
async function attachFiles(key, files) {
  toast("camera", "Spremam " + files.length + (files.length === 1 ? " prilog…" : " priloga…"));
  const ids = []; for (const f of files) ids.push((await addMedia(f, {ctx: key})).id);
  routeAttach(key, ids);
}
function routeAttach(key, ids) {
  if (key === "ses") sessAttach(ids);
  else if (key === "walk") { walkAttach(ids); render(true); }
  else if (key.startsWith("walkrec:")) { const w = get(key.slice(8)); if (w) { save(Object.assign({}, w, {media: (w.media||[]).concat(ids)})); openWalk(w.id); } }
  else if (key === "day") { const d = dog(), k = dkey(Date.now()), id = `mood_${d.id}_${k}`, m = get(id) || {id, c:"mood", dog: d.id, day: k, mood: 0, tags: []}; save(Object.assign({}, m, {media: (m.media||[]).concat(ids)})); toast("check", "Dodano u dnevnik"); }
  else if (window.APP.pendingAttach) window.APP.pendingAttach(ids, key);
}
async function ytLink(key) {
  const v = await formBox("YouTube video", `<label class="f" for="ytU">Link do videa</label><input type="url" id="ytU" name="u" placeholder="https://youtu.be/…" required><label class="f" for="ytN">Opis (po želji)</label><input type="text" id="ytN" name="n" placeholder="npr. prvi opoziv u parku">`);
  if (!v) return; const id = ytId(v.u); if (!id) { toast("alert", "To nije ispravan YouTube link"); return; }
  const m = save({c:"media", kind:"yt", yt: id, note: v.n || "", at: Date.now(), dog: dog().id, ctx: key});
  routeAttach(key, [m.id]); toast("check", "YouTube video dodan");
}
document.addEventListener("input", e => { if (e.target.id === "q") setQ(e.target.value); else if (e.target.id === "tq") setTQ(e.target.value); else if (e.target.id === "hq") setHQ(e.target.value); else if (e.target.id === "fq") setFQ(e.target.value); else if (e.target.id === "fvq") setFavQ(e.target.value); else if (e.target.id === "gq") setGQ(e.target.value); });
document.addEventListener("focusout", () => setTimeout(() => { if (pendingRender && !$("#main").contains(document.activeElement)) render(true); }, 50));
/* tipkovnica: Ctrl+K (Cmd+K) ili / otvara pretragu svega */
document.addEventListener("keydown", e => { if (!person() || !dog() || sheetOpen() || document.querySelector(".lightbox, #tour, #dogWiz")) return;
  if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) { e.preventDefault(); openSearch(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !closeTopBox() && sheetOpen()) closeSheet(); });
window.addEventListener("popstate", onBack);
window.addEventListener("hashchange", async () => {
  if (PUB) { if (location.hash.length > 1) location.href = "/" + location.hash; return; }
  if (/[#&?](nw|bang)=/.test(location.hash)) { try { await import("./android.js").then(m => m.takeHandoff()); } catch (e) {} }
  takeGameCode();
  if (sheetOpen()) closeSheet(); render(true); window.scrollTo(0, 0);
});
bus.addEventListener("change", () => { if (!sheetOpen()) render(); else checkAch(); syncPill(); });
bus.addEventListener("sync-status", syncPill);

/* ---------- podsjetnici dok je aplikacija otvorena ---------- */
async function notify(title, body) {
  title = t(title); body = body ? t(body) : body;
  toast("bell", title + (body ? ": " + body : ""));
  try { if ("Notification" in window && Notification.permission === "granted") { const reg = await navigator.serviceWorker.getRegistration(); if (reg) reg.showNotification(title, {body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: title}); else new Notification(title, {body}); } } catch (e) {}
}
function checkReminders() {
  const now = new Date(), k = dkey(now), t = hm(now), wd = (now.getDay() + 6) % 7, seen = local.get("notified", {});
  dogs().forEach(d => list("rem", r => r.dog === d.id && r.active !== false && r.time === t && (r.date ? r.date === k : (!r.days || !r.days.length || r.days.includes(wd)) && (!r.from || k >= r.from) && (!r.until || k <= r.until)) && (!r.who || !r.who.length || r.who.includes(S.me))).forEach(r => {
    const key = r.id + "_" + k; if (seen[key]) return; seen[key] = 1; notify(`${d.name}: ${r.title}`, r.grams ? r.grams + " g" : r.note || "");
  }));
  /* termin kod veterinara javlja se i ranije (pre = minuta prije) */
  const soon = Object.fromEntries([60, 120, 1440].map(p => { const x = new Date(now.getTime() + p * 60000); return [p, dkey(x) + " " + hm(x)]; }));
  dogs().forEach(d => list("rem", r => r.dog === d.id && r.vetc && r.pre && r.active !== false && soon[r.pre] === r.date + " " + r.time).forEach(r => {
    const key = r.id + "_pre_" + k; if (seen[key]) return; seen[key] = 1; const v = get(r.vetc); notify(`${d.name}: ${r.title}`, `${dHR(r.date)} ${r.time}${v ? " · " + v.name : ""}`);
  }));
  Object.keys(seen).forEach(x => { if (!x.endsWith(k)) delete seen[x]; }); local.set("notified", seen);
}

/* ---------- pokretanje ---------- */
/* pozivnica u zatvorenu betu (?invite=…): pamti se i makne iz adrese */
{ const sp = new URLSearchParams(location.search), inv = sp.get("invite"); if (inv && /^[A-Za-z0-9_-]{6,40}$/.test(inv)) { local.set("invite", inv); sp.delete("invite"); history.replaceState(null, "", location.pathname + (sp.toString() ? "?" + sp : "") + location.hash); } }
(async () => {
  await boot();
  $("#syncBtn").onclick = () => { location.hash = "#ukucani"; };
  $("#helpBtn").onclick = () => TOUR.openHelp(); $("#helpBtn").setAttribute("aria-label", L("Pomoć: vodič i prijava problema", "Help: guide and reporting a problem"));
  $("#searchBtn").onclick = () => openSearch(); $("#searchBtn").setAttribute("aria-label", L("Traži u cijeloj aplikaciji", "Search the whole app"));
  $("#sheetBack").onclick = () => closeSheet();
  $("#dogChip").onclick = () => dog() && dogMenu();
  try { await import("./android.js").then(m => m.takeHandoff()); } catch (e) {}
  takeGameCode();
  render(true); if (PUB) return;
  if (get("mcp_cfg") && !get("mcp_cfg").x) import("./mcp-client.js").then(m => m.start());
  if (/[?&](text|title)=/.test(location.search)) import("./aiflow.js").then(m => m.shareTargetImport());
  loadNews(() => { if (route() === "novosti") render(true); });
  SY.startAuto();
  resumeIfActive();
  setTimeout(gameSyncAll, 6000); setInterval(gameSyncAll, 15 * 60 * 1000);   // povezani psi: novi XP u igru, napredak iz igre
  setInterval(checkReminders, 20000); checkReminders();
  startCalendar();
  startClicker();
  startCompanion();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
import * as CORE from "./core.js"; window.CORE = CORE;
