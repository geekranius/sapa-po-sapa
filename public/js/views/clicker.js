/* Kliker (#kliker): isprobavanje, zvukovi, veličina, glasnoća, zaključan mobitel i vježbe s klikerom. Zvuk i gumb: ../clicker.js */
import { $, esc, D, SK, bus, stBest } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast } from "../ui.js";
import { device } from "../install.js";
import { skillCard } from "./skillfind.js";
import { SOUNDS, GROUPS } from "../click-sounds.js";
import * as C from "../clicker.js";
import { WATCHES } from "../garmin-watches.js";

const APK = "https://github.com/geekranius/sapa-po-sapa/releases/tag/android-latest";
const PRG = id => `https://github.com/geekranius/sapa-po-sapa/releases/download/garmin-latest/PawKliker-${id}.prg`;
/* otvara odjeljak Kliker u Android aplikaciji s istim zvukom; ako je nema, stranicu za preuzimanje */
const APP = () => `intent://clicker?snd=${C.cfg().snd}&no=${C.cfg().no ? C.cfg().nsnd : "off"}#Intent;scheme=pawtopaw;package=com.pawtopaw.app;S.browser_fallback_url=${encodeURIComponent(APK)};end`;
const android = () => device().startsWith("android") || device() === "samsung";
const MKEYS = [["kplay", "▶ ili glavna tipka slušalica", "▶ or the main headset button"], ["knext", "⏭ sljedeća pjesma", "⏭ next track"], ["kprev", "⏮ prethodna pjesma", "⏮ previous track"]];
const PROGS = ["kliker", "klikzivot", "kliktrik"];

export function vKliker() {
  const c = C.cfg(), and = android(), ios = device().startsWith("ios");
  return `<section class="band"><div class="wrap clkhero"><div><h1>${L("Kliker", "Clicker")}</h1><p>${L("Klik točno u trenutku kad pas napravi nešto dobro, pa nagrada. Isprobaj ga ovdje.", "Click the very moment your dog does something right, then give a treat. Try it here.")}</p>
     <label class="chk clkon"><input type="checkbox" id="ckOn" ${c.on ? "checked" : ""}><span><b>${L("Drži kliker iznad aplikacije", "Keep the clicker on top of the app")}</b><br><span class="small">${L("Vidljiv je na svakoj stranici. Povuci ga kamo ti paše.", "It stays visible on every page. Drag it wherever you like.")}</span></span></label></div>
     <button class="clkbig" id="ckTest" aria-label="${L("Klikni", "Click")}">${C.disc()}</button></div></section>
  <section class="sec"><div class="wrap grid2">
   <div>
    <div class="card" id="clkSnd"><h2>${c.no ? L("Zvuk za DA", "Sound for YES") : L("Zvuk", "Sound")}</h2>${sounds("yes", c.snd)}
     <p class="small mute">${L("Svaki klik zvuči potpuno isto i jednako glasno. Kad odabereš zvuk, drži se njega, i neka ga odaberu svi ukućani: pas uči baš taj.", "Every click sounds exactly the same, at the same volume. Once you choose a sound, stick with it, and have everyone in the household choose it too: your dog learns that exact one.")}</p>
     <p class="small mute">${L("Visoke i prodorne zvukove prvo isprobaj tiho i dalje od uha psa.", "Try high and piercing sounds quietly first, away from your dog’s ears.")}</p></div>
    <div class="card" id="clkNo" style="margin-top:14px"><h2>${L("Dva klikera: DA i NE", "Two clickers: YES and NO")}</h2>
     <label class="chk"><input type="checkbox" id="ckNo" ${c.no ? "checked" : ""}><span><b>${L("Dodaj kliker NE", "Add a NO clicker")}</b><br><span class="small">${L("NE dobije svoj gumb: pomičeš ga i mijenjaš mu veličinu posebno. DA uvijek znači nagradu. NE mirno kaže: ovaj put bez nagrade, probaj ponovno.", "NO gets its own button that you move and resize separately. YES always means a treat. NO calmly says: no treat this time, try again.")}</span></span></label>
     <p class="small mute">${L("NE koristi samo kod vježbi koje pas već zna i nikad kao kaznu. Dok uči nešto novo, greške samo prešuti. Zbuni li se ili odustane, isključi NE.", "Use NO only for exercises your dog already knows, and never as a punishment. While they’re learning something new, just ignore mistakes. If your dog gets confused or gives up, turn NO off.")}</p>
     <div id="ckNoBox" ${c.no ? "" : "hidden"}><div class="row wrapr" style="margin:6px 0"><button class="btn ghost" id="ckNoTest">${ic("speaker")}${L("Isprobaj NE", "Try NO")}</button><button class="btn ghost" data-skill="klne">${ic("train")}${L("Nauči psa što znači NE", "Teach your dog what NO means")}</button></div>
      <label class="f" for="ckNVol">${L("Glasnoća za NE", "Volume for NO")} · <span id="ckNVolT">${Math.round(c.nvol * 100)}%</span></label><input type="range" id="ckNVol" min="5" max="100" step="5" value="${Math.round(c.nvol * 100)}">
      <label class="f" for="ckNSize">${L("Veličina gumba NE", "Size of the NO button")}</label><input type="range" id="ckNSize" min="${C.MIN}" max="${C.MAX}" step="4" value="${c.nsize}">
      <h3 style="margin-top:12px">${L("Zvuk za NE", "Sound for NO")}</h3>${sounds("no", c.nsnd)}</div></div>
    <div class="card" style="margin-top:14px"><label class="f" for="ckVol">${L("Glasnoća", "Volume")}<span id="ckVolY">${c.no ? L(" za DA", " for YES") : ""}</span> · <span id="ckVolT">${Math.round(c.vol * 100)}%</span></label><input type="range" id="ckVol" min="5" max="100" step="5" value="${Math.round(c.vol * 100)}">
     <p class="small mute">${L("Kliker ne mijenja glasnoću sam. Glasnoću medija na mobitelu drži uvijek na istoj razini, jer i ona utječe na klik.", "The clicker never changes its own volume. Keep your phone’s media volume at the same level too, because it also affects the click.")}</p>
     <label class="f" for="ckSize">${L("Veličina gumba", "Button size")}<span id="ckSizeY">${c.no ? L(" DA", " (YES)") : ""}</span></label><input type="range" id="ckSize" min="${C.MIN}" max="${C.MAX}" step="4" value="${c.size}">
     ${navigator.vibrate && !ios ? `<label class="chk"><input type="checkbox" id="ckVib" ${c.vib ? "checked" : ""}><span>${L("Kratka vibracija uz klik", "Short vibration with each click")}</span></label>` : ""}</div>
   </div>
   <div>
    <div class="card" id="clkFullC"><h2>${L("Preko cijelog zaslona", "Full screen")}</h2><p>${L("Cijeli zaslon postaje tipka, pa klikneš bez gledanja. Zaslon ostaje upaljen, a izlaziš držanjem gumba.", "The whole screen becomes the button, so you can click without looking. The screen stays on, and you hold a button to exit.")}</p><button class="btn" id="ckFull">${ic("grid")}${L("Otvori veliki kliker", "Open the big clicker")}</button></div>
    <div class="card" id="clkLock" style="margin-top:14px"><h2>${L("Zaključan mobitel", "Locked phone")}</h2>
     ${ios ? "" : `<h3 style="margin-top:12px">${L("Tipke za glasnoću", "Volume buttons")}</h3><p>${L("Rade u dodatku za Android „Paw to Paw Suputnik”: uključi kliker, zaključaj mobitel, stavi ga u džep i klikni tipkom za glasnoću.", "They work in “Paw to Paw Companion”, the Android add-on: turn the clicker on, lock the phone, put it in your pocket and click with a volume button.")} ${L("S dva klikera glasnije je DA, a tiše NE, a u dodatku to možeš promijeniti.", "With two clickers, volume up is YES and volume down is NO, and you can change that in the add-on.")}</p>
     <a class="btn" id="ckApp" href="${and ? APP() : APK}" ${and ? "" : `target="_blank" rel="noopener"`}>${ic(and ? "play" : "dl")}${and ? L("Otvori u Suputniku", "Open in Companion") : L("Suputnik za Android", "Companion for Android")}</a>`}
     <h3 style="margin-top:18px">${L("Slušalice i zaključani zaslon", "Headset and lock screen")}</h3>
     <p>${ios ? L("Preglednik na iPhoneu ne vidi tipke za glasnoću. Umjesto njih klikaš tipkom na slušalicama ili gumbom ▶ na zaključanom zaslonu.", "The browser on an iPhone can’t see the volume buttons. Instead, you click with the button on your headset or with ▶ on the lock screen.") : L("Bez dodatne aplikacije klikaš tipkom na slušalicama ili gumbom ▶ na zaključanom zaslonu.", "Without another app, you click with the button on your headset or with ▶ on the lock screen.")}</p>
     <div id="ckKeys" ${c.no ? "" : "hidden"}><p class="small">${L("Odaberi što klikne koja tipka:", "Choose what each button clicks:")}</p>${MKEYS.map(k => `<label class="f" for="ck_${k[0]}">${L(k[1], k[2])}</label><select id="ck_${k[0]}" data-ckkey="${k[0]}">${[["yes", L("DA", "YES")], ["no", L("NE", "NO")], ["off", L("Ništa", "Nothing")]].map(o => `<option value="${o[0]}" ${c[k[0]] === o[0] ? "selected" : ""}>${o[1]}</option>`).join("")}</select>`).join("")}</div>
     <div id="ckLockBox">${lockHtml()}</div>
     <p class="small mute">${L("Isprobaj prije treninga: neki mobiteli radi štednje baterije zaustave aplikaciju u pozadini. Dok je uključeno, druga glazba se može zaustaviti.", "Try it before training: some phones stop background apps to save battery. While it’s on, other music may stop.")}</p></div>
    <div class="card" id="clkWatch" style="margin-top:14px"><h2>${L("Garmin sat", "Garmin watch")}</h2>
     <p>${L("Klikaj tipkama na satu: START je DA, DOWN je NE. Na satu s dodirom gornja polovica zaslona je DA, a donja NE.", "Click with the buttons on your watch: START is YES, DOWN is NO. On a touch watch, the top half of the screen is YES and the bottom half is NO.")}</p>
     <p>${L("Klik svira mobitel i čuje se malo nakon pritiska, jer do njega putuje preko Garmin Connecta. Isprobaj ga prije treninga. Klik koji zakasni više nego inače ne svira, da ne nagradi krivi trenutak.", "The phone makes the click, and you hear it shortly after you press, because it travels through Garmin Connect. Try it before training. A click that arrives much later than usual isn’t played, so it can’t reward the wrong moment.")}</p>
     <p class="small mute">${L("Bez mobitela može zapištati i sam sat, ali je vrlo tih. Drži se jednog zvuka, jer pas uči baš taj.", "Without a phone, the watch can beep instead, but it’s very quiet. Stick with one sound, because that’s the one your dog learns.")}</p>
     <label class="f" for="ckWatch">${L("Tvoj sat", "Your watch")}</label><select id="ckWatch">${WATCHES.map(w => `<option value="${w[0]}">${esc(w[1])}</option>`).join("")}</select>
     <a class="btn" id="ckWatchDl" style="margin-top:10px" href="${PRG(WATCHES[0][0])}">${ic("dl")}${L("Preuzmi za sat", "Download for the watch")}</a>
     <ol style="margin-top:12px"><li>${L("Preuzmi datoteku na računalo i spoji sat kabelom.", "Download the file on a computer and connect the watch with its cable.")}</li><li>${L("Kopiraj je u mapu GARMIN/Apps na satu, pa odspoji sat.", "Copy it to the GARMIN/Apps folder on the watch, then unplug the watch.")}</li><li>${L("Na satu pritisni START i u popisu otvori Paw to Paw Kliker.", "On the watch, press START and open Paw to Paw Clicker from the list.")}</li><li>${L("Drži UP da ugasiš ili upališ kliker. Dok je ugašen, tipkom START biraš tko svira klik: mobitel ili sat.", "Hold UP to turn the clicker off or on. While it’s off, press START to choose what makes the click: the phone or the watch.")}</li><li>${L("Aplikacija na satu pokazuje vrijeme, datum i bateriju, pa može ostati otvorena tijekom šetnje. Izlaziš s dva pritiska na BACK.", "The watch app shows the time, date and battery, so you can keep it open during a walk. Press BACK twice to exit.")}</li>${ios ? "" : `<li>${L("Za klik s mobitela prvo uključi kliker u Android dodatku Paw to Paw Suputnik.", "For clicks from the phone, first turn on the clicker in the Paw to Paw Companion add-on for Android.")} ${L("Uz „Samo sat” ostaje stalno uključen, a tipke mobitela rade kao inače.", "With “Watch only”, it stays on all the time and your phone’s buttons keep doing their normal job.")}</li>`}</ol>
     <h3>${L("Najbrže otvaranje: favoriti", "The quickest way to open it: favorites")}</h3>
     <ol id="ckFav"><li>${L("Na prikazu sata drži MENU (na Instinctu i Fenixu to je tipka UP).", "On the watch face, hold MENU (on Instinct and Fenix, that’s the UP button).")}</li><li>${L("Odaberi Aktivnosti i aplikacije (Activities & Apps), pa Paw to Paw Kliker.", "Choose Activities & Apps, then Paw to Paw Clicker.")}</li><li>${L("Odaberi Post.apl. kao fav. (Set as Favorite). Od tada je kliker u popisu koji otvara START.", "Choose Set as Favorite. From then on, the clicker is in the list that START opens.")}</li></ol>
     ${ios ? "" : `<p>${L("Nemaš računalo pri ruci? Suputnik za Android može instalirati i nadograditi kliker na satu: spoji sat na mobitel njegovim kabelom i USB-C (OTG) prilagodnikom.", "No computer nearby? Companion for Android can install and update the clicker on your watch: plug the watch into the phone with its cable and a USB-C (OTG) adapter.")}</p>`}
     ${ios ? `<p class="small mute">${L("Uz iPhone klik može svirati samo sat.", "With an iPhone, only the watch can make the click.")}</p>` : ""}</div>
   </div></div></section>
  <section class="sec"><div class="wrap"><div class="row wrapr"><h2>${L("Vježbe s klikerom", "Clicker exercises")}</h2><button class="btn ghost sm sp" data-art="kliker">${ic("book")}${L("Kako radi kliker", "How the clicker works")}</button></div>
   <div class="list" style="margin:12px 0 18px">${PROGS.map(id => D.programs.find(p => p.id === id)).filter(Boolean).map(p => `<button data-ckprog="${p.id}">${ic("train")}<span><b>${esc(p.name)}</b><br><span class="small mute">${esc(p.sub)} · ${p.steps.filter(s => stBest(s).done).length}/${p.steps.length}</span></span>${ic("next", "sp")}</button>`).join("")}</div>
   <div class="grid3">${D.skills.filter(s => s.cat === "Kliker").map(s => skillCard(s)).join("")}</div></div></section>`;
}
/* zvukovi po skupinama; zvuk koji već koristi drugi kliker ne može se odabrati, da DA i NE nikad ne zvuče isto */
function sounds(kind, cur) {
  const c = C.cfg(), taken = c.no ? (kind === "no" ? c.snd : c.nsnd) : "", B = Object.fromEntries(SOUNDS.map(s => [s[0], s]));
  return `<div role="radiogroup" data-cksnds="${kind}" aria-label="${kind === "no" ? L("Zvuk za NE", "Sound for NO") : L("Zvuk klikera", "Clicker sound")}">${(kind === "no" ? [...GROUPS].reverse() : GROUPS).map(g => `<h4 class="clkg">${L(g[0], g[1])}</h4><div class="clksnd">${g[2].map(id => B[id]).map(s => `<button role="radio" ${kind === "no" ? "data-cknsnd" : "data-cksnd"}="${s[0]}" aria-checked="${s[0] === cur}" ${s[0] === taken ? "disabled" : ""}>${ic("speaker")}<span><b>${L(s[1], s[2])}</b><br><span class="small mute">${s[0] === taken ? (kind === "no" ? L("Već je zvuk za DA", "Already the YES sound") : L("Već je zvuk za NE", "Already the NO sound")) : L(s[3], s[4])}</span></span></button>`).join("")}</div>`).join("")}</div>`;
}
function lockHtml() {
  if (!C.canLock()) return `<p class="alert">${L("Ovaj preglednik to ne podržava. Koristi veliki kliker preko cijelog zaslona.", "This browser doesn’t support it. Use the big full-screen clicker instead.")}</p>`;
  if (!C.lock.on) return `<button class="btn ghost" id="ckLock">${ic("lock")}${L("Uključi za zaključan mobitel", "Turn on for a locked phone")}</button>`;
  return `<div class="fb show up"><b>${C.lock.broken ? L("Prekinuto: drugi zvuk je preuzeo mobitel.", "Interrupted: another sound took over the phone.") : L("Uključeno. Sad možeš zaključati mobitel.", "On. You can lock your phone now.")}</b></div>
   <div class="row wrapr" style="margin-top:10px">${C.lock.broken ? `<button class="btn" id="ckLock">${ic("sync")}${L("Uključi ponovno", "Turn on again")}</button>` : ""}<button class="btn ghost" id="ckLockOff">${ic("x")}${L("Isključi", "Turn off")}</button></div>`;
}
function bindLock() {
  if ($("#ckLock")) $("#ckLock").onclick = async () => { if (!await C.lockOn()) toast("alert", L("Preglednik nije dopustio zvuk. Pokušaj ponovno.", "The browser didn’t allow sound. Try again.")); };
  if ($("#ckLockOff")) $("#ckLockOff").onclick = () => C.lockOff();
}
bus.addEventListener("clicker-lock", () => { const b = $("#ckLockBox"); if (b) { b.innerHTML = lockHtml(); bindLock(); } });
bus.addEventListener("clicker-cfg", () => { if (!$("#ckOn")) return; const c = C.cfg(); if (android() && $("#ckApp")) $("#ckApp").href = APP(); $("#ckOn").checked = c.on; $("#ckVol").value = Math.round(c.vol * 100); $("#ckVolT").textContent = Math.round(c.vol * 100) + "%"; $("#ckSize").value = c.size; $("#ckNSize").value = c.nsize; $("#ckSizeY").textContent = c.no ? L(" DA", " (YES)") : ""; $("#ckKeys").hidden = !c.no; $("#ckTest").style.setProperty("--s", c.size + "px");
  $("#ckNo").checked = c.no; $("#ckNoBox").hidden = !c.no; $("#ckNVol").value = Math.round(c.nvol * 100); $("#ckNVolT").textContent = Math.round(c.nvol * 100) + "%"; $("#clkSnd h2").textContent = c.no ? L("Zvuk za DA", "Sound for YES") : L("Zvuk", "Sound"); $("#ckVolY").textContent = c.no ? L(" za DA", " for YES") : ""; $("#ckTest").classList.toggle("two", c.no);
  const key = [c.snd, c.nsnd, c.no].join(); if (key === shown) return; shown = key;
  for (const k of ["yes", "no"]) { const o = $(`[data-cksnds=${k}]`), at = o.contains(document.activeElement); o.outerHTML = sounds(k, k === "no" ? c.nsnd : c.snd); if (at) $(`[data-cksnds=${k}] [aria-checked=true]`).focus({preventScroll: true}); } bindSounds(); });
let shown = "";
function bindSounds() {
  document.querySelectorAll("[data-cksnd]").forEach(b => b.onclick = () => { C.warm(); C.setCfg({snd: b.dataset.cksnd}); C.playSound(); });
  document.querySelectorAll("[data-cknsnd]").forEach(b => b.onclick = () => { C.warm(); C.setCfg({nsnd: b.dataset.cknsnd}); C.playSound("no"); });
}
export function bindKliker() {
  C.bindDisc($("#ckTest")); $("#ckTest").style.setProperty("--s", C.cfg().size + "px");
  $("#ckWatch").onchange = e => { $("#ckWatchDl").href = PRG(e.target.value); };
  $("#ckOn").onchange = e => { C.show(e.target.checked); if (e.target.checked) C.warm(); };
  $("#ckVol").oninput = e => C.setCfg({vol: e.target.value / 100}); $("#ckVol").onchange = () => { C.warm(); C.playSound(); };
  $("#ckSize").oninput = e => C.setCfg({size: +e.target.value});
  $("#ckNSize").oninput = e => C.setCfg({nsize: +e.target.value});
  document.querySelectorAll("[data-ckkey]").forEach(x => x.onchange = () => C.setCfg({[x.dataset.ckkey]: x.value}));
  if ($("#ckVib")) $("#ckVib").onchange = e => C.setCfg({vib: e.target.checked});
  { const c = C.cfg(); shown = [c.snd, c.nsnd, c.no].join(); $("#ckTest").classList.toggle("two", c.no); } bindSounds();
  $("#ckNo").onchange = e => { C.warm(); C.setCfg({no: e.target.checked}); };
  C.bindDisc($("#ckNoTest"), {kind: "no"});
  $("#ckNVol").oninput = e => C.setCfg({nvol: e.target.value / 100}); $("#ckNVol").onchange = () => { C.warm(); C.playSound("no"); };
  $("#ckFull").onclick = () => { C.warm(); C.openFull(); };
  document.querySelectorAll("[data-ckprog]").forEach(b => b.onclick = () => import("./train.js").then(m => { m.trainEvents(null, {tprog: b.dataset.ckprog}); location.hash = "#trening"; }));
  bindLock();
}
/* gumb za uključivanje klikera u kartici vježbe i u sesiji */
export const clickerToggle = () => `<button class="btn ghost sm" data-clkon="1" aria-pressed="${C.cfg().on}">${ic("speaker")}<span>${C.cfg().on ? L("Sakrij kliker", "Hide the clicker") : L("Pokaži kliker", "Show the clicker")}</span></button>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-clkon]"); if (!b) return; C.show(!C.cfg().on); if (C.cfg().on) C.warm(); document.querySelectorAll("[data-clkon]").forEach(x => { x.outerHTML = clickerToggle(); }); });
