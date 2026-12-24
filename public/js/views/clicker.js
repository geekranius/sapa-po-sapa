/* Kliker (#kliker): isprobavanje, zvukovi, veličina, glasnoća, zaključan mobitel i vježbe s klikerom. Zvuk i gumb: ../clicker.js */
import { $, esc, D, SK, bus, stBest } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast } from "../ui.js";
import { device } from "../install.js";
import { skillCard } from "./skillfind.js";
import { SOUNDS } from "../click-sounds.js";
import * as C from "../clicker.js";

const APK = "https://github.com/geekranius/sapa-po-sapa/releases/tag/android-latest";
/* otvara odjeljak Kliker u Android aplikaciji s istim zvukom; ako je nema, stranicu za preuzimanje */
const APP = () => `intent://clicker?snd=${C.cfg().snd}#Intent;scheme=pawtopaw;package=com.pawtopaw.app;S.browser_fallback_url=${encodeURIComponent(APK)};end`;
const android = () => device().startsWith("android") || device() === "samsung";
const PROGS = ["kliker", "klikzivot", "kliktrik"];

export function vKliker() {
  const c = C.cfg(), and = android(), ios = device().startsWith("ios");
  return `<section class="band"><div class="wrap clkhero"><div><h1>${L("Kliker", "Clicker")}</h1><p>${L("Klik točno u trenutku kad pas napravi nešto dobro, pa nagrada. Isprobaj ga ovdje.", "Click the very moment your dog does something right, then give a treat. Try it here.")}</p>
     <label class="chk clkon"><input type="checkbox" id="ckOn" ${c.on ? "checked" : ""}><span><b>${L("Drži kliker iznad aplikacije", "Keep the clicker on top of the app")}</b><br><span class="small">${L("Vidljiv je na svakoj stranici. Povuci ga kamo ti paše.", "It stays visible on every page. Drag it wherever you like.")}</span></span></label></div>
     <button class="clkbig" id="ckTest" aria-label="${L("Klikni", "Click")}">${C.DISC}</button></div></section>
  <section class="sec"><div class="wrap grid2">
   <div>
    <div class="card"><h2>${L("Zvuk", "Sound")}</h2><div class="clksnd" role="radiogroup" aria-label="${L("Zvuk klikera", "Clicker sound")}">${SOUNDS.map(s => `<button role="radio" data-cksnd="${s[0]}" aria-checked="${s[0] === c.snd}">${ic("speaker")}<span><b>${L(s[1], s[2])}</b><br><span class="small mute">${L(s[3], s[4])}</span></span></button>`).join("")}</div>
     <p class="small mute">${L("Svaki klik zvuči potpuno isto i jednako glasno. Kad odabereš zvuk, drži se njega, i neka ga odaberu svi ukućani: pas uči baš taj.", "Every click sounds exactly the same, at the same volume. Once you choose a sound, stick with it, and have everyone in the household choose it too: your dog learns that exact one.")}</p></div>
    <div class="card" style="margin-top:14px"><label class="f" for="ckVol">${L("Glasnoća", "Volume")} · <span id="ckVolT">${Math.round(c.vol * 100)}%</span></label><input type="range" id="ckVol" min="5" max="100" step="5" value="${Math.round(c.vol * 100)}">
     <p class="small mute">${L("Kliker ne mijenja glasnoću sam. Glasnoću medija na mobitelu drži uvijek na istoj razini, jer i ona utječe na klik.", "The clicker never changes its own volume. Keep your phone’s media volume at the same level too, because it also affects the click.")}</p>
     <label class="f" for="ckSize">${L("Veličina gumba", "Button size")}</label><input type="range" id="ckSize" min="${C.MIN}" max="${C.MAX}" step="4" value="${c.size}">
     ${navigator.vibrate && !ios ? `<label class="chk"><input type="checkbox" id="ckVib" ${c.vib ? "checked" : ""}><span>${L("Kratka vibracija uz klik", "Short vibration with each click")}</span></label>` : ""}</div>
   </div>
   <div>
    <div class="card" id="clkFullC"><h2>${L("Preko cijelog zaslona", "Full screen")}</h2><p>${L("Cijeli zaslon postaje tipka, pa klikneš bez gledanja. Zaslon ostaje upaljen, a izlaziš držanjem gumba.", "The whole screen becomes the button, so you can click without looking. The screen stays on, and you hold a button to exit.")}</p><button class="btn" id="ckFull">${ic("grid")}${L("Otvori veliki kliker", "Open the big clicker")}</button></div>
    <div class="card" id="clkLock" style="margin-top:14px"><h2>${L("Zaključan mobitel", "Locked phone")}</h2>
     ${ios ? "" : `<h3 style="margin-top:12px">${L("Tipke za glasnoću", "Volume buttons")}</h3><p>${L("Rade u Android aplikaciji Paw to Paw: uključi kliker, zaključaj mobitel, stavi ga u džep i klikni tipkom za glasnoću.", "They work in the Paw to Paw Android app: turn the clicker on, lock the phone, put it in your pocket and click with a volume button.")}</p>
     <a class="btn" id="ckApp" href="${and ? APP() : APK}" ${and ? "" : `target="_blank" rel="noopener"`}>${ic(and ? "play" : "dl")}${and ? L("Otvori u Android aplikaciji", "Open in the Android app") : L("Android aplikacija", "Android app")}</a>`}
     <h3 style="margin-top:18px">${L("Slušalice i zaključani zaslon", "Headset and lock screen")}</h3>
     <p>${ios ? L("Preglednik na iPhoneu ne vidi tipke za glasnoću. Umjesto njih klikaš tipkom na slušalicama ili gumbom ▶ na zaključanom zaslonu.", "The browser on an iPhone can’t see the volume buttons. Instead, you click with the button on your headset or with ▶ on the lock screen.") : L("Bez dodatne aplikacije klikaš tipkom na slušalicama ili gumbom ▶ na zaključanom zaslonu.", "Without another app, you click with the button on your headset or with ▶ on the lock screen.")}</p>
     <div id="ckLockBox">${lockHtml()}</div>
     <p class="small mute">${L("Isprobaj prije treninga: neki mobiteli radi štednje baterije zaustave aplikaciju u pozadini. Dok je uključeno, druga glazba se može zaustaviti.", "Try it before training: some phones stop background apps to save battery. While it’s on, other music may stop.")}</p></div>
   </div></div></section>
  <section class="sec"><div class="wrap"><div class="row wrapr"><h2>${L("Vježbe s klikerom", "Clicker exercises")}</h2><button class="btn ghost sm sp" data-art="kliker">${ic("book")}${L("Kako radi kliker", "How the clicker works")}</button></div>
   <div class="list" style="margin:12px 0 18px">${PROGS.map(id => D.programs.find(p => p.id === id)).filter(Boolean).map(p => `<button data-ckprog="${p.id}">${ic("train")}<span><b>${esc(p.name)}</b><br><span class="small mute">${esc(p.sub)} · ${p.steps.filter(s => stBest(s).done).length}/${p.steps.length}</span></span>${ic("next", "sp")}</button>`).join("")}</div>
   <div class="grid3">${D.skills.filter(s => s.cat === "Kliker").map(s => skillCard(s)).join("")}</div></div></section>`;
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
bus.addEventListener("clicker-cfg", () => { if (!$("#ckOn")) return; const c = C.cfg(); if (android() && $("#ckApp")) $("#ckApp").href = APP(); $("#ckOn").checked = c.on; $("#ckVol").value = Math.round(c.vol * 100); $("#ckVolT").textContent = Math.round(c.vol * 100) + "%"; $("#ckSize").value = c.size; $("#ckTest").style.setProperty("--s", c.size + "px");
  document.querySelectorAll("[data-cksnd]").forEach(b => b.setAttribute("aria-checked", b.dataset.cksnd === c.snd)); });
export function bindKliker() {
  C.bindDisc($("#ckTest")); $("#ckTest").style.setProperty("--s", C.cfg().size + "px");
  $("#ckOn").onchange = e => { C.show(e.target.checked); if (e.target.checked) C.warm(); };
  $("#ckVol").oninput = e => C.setCfg({vol: e.target.value / 100}); $("#ckVol").onchange = () => { C.warm(); C.playSound(); };
  $("#ckSize").oninput = e => C.setCfg({size: +e.target.value});
  if ($("#ckVib")) $("#ckVib").onchange = e => C.setCfg({vib: e.target.checked});
  const all = [...document.querySelectorAll("[data-cksnd]")];
  all.forEach(b => b.onclick = () => { C.warm(); C.setCfg({snd: b.dataset.cksnd}); C.playSound(); });
  $("#ckFull").onclick = () => { C.warm(); C.openFull(); };
  document.querySelectorAll("[data-ckprog]").forEach(b => b.onclick = () => import("./train.js").then(m => { m.trainEvents(null, {tprog: b.dataset.ckprog}); location.hash = "#trening"; }));
  bindLock();
}
/* gumb za uključivanje klikera u kartici vježbe i u sesiji */
export const clickerToggle = () => `<button class="btn ghost sm" data-clkon="1" aria-pressed="${C.cfg().on}">${ic("speaker")}<span>${C.cfg().on ? L("Sakrij kliker", "Hide the clicker") : L("Pokaži kliker", "Show the clicker")}</span></button>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-clkon]"); if (!b) return; C.show(!C.cfg().on); if (C.cfg().on) C.warm(); document.querySelectorAll("[data-clkon]").forEach(x => { x.outerHTML = clickerToggle(); }); });
