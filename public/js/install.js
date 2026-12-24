/* Instalacija aplikacije (PWA) na uređaj: kartica na dobrodošlici i na Danas te gumb pod Više.
   Chrome, Edge i Samsung Internet daju događaj beforeinstallprompt (hvata ga index.html prije učitavanja modula) pa je
   dovoljan jedan dodir. Ostali (iPhone, Safari, Firefox, preglednici unutar drugih aplikacija) dobivaju kratku uputu.
   Kartica se ne prikazuje kad je aplikacija već instalirana. Safari to ne može javiti stranici, pa postoji i X (30 dana). */
import { local, dogs, esc } from "./core.js";
import { L, APP_NAME } from "./i18n.js";
import { ic, toast, openSheet, closeSheet } from "./ui.js";
import { household } from "./sync.js";

const HIDE_MS = 30 * 864e5;
export const inApp = () => ["standalone", "fullscreen", "minimal-ui"].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
/* isti spremnik dijele instalirana aplikacija i Chrome/Edge, pa preglednik zna da je instalirana */
if (inApp()) local.set("installed", true);
const installed = () => inApp() || (local.get("installed", false) && !window.__bip);

/* uređaj i preglednik → koja uputa vrijedi */
export function device(ua = navigator.userAgent, touch = navigator.maxTouchPoints) {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1), android = /Android/.test(ua);
  const boxed = /FBAN|FBAV|FB_IAB|Instagram|Line\/|; wv\)|Snapchat|TikTok|musical_ly/.test(ua);
  if (ios) return boxed ? "ios-boxed" : /CriOS|FxiOS|EdgiOS/.test(ua) ? "ios-other" : "ios";
  if (android) return boxed ? "android-boxed" : /SamsungBrowser/.test(ua) ? "samsung" : /Firefox/.test(ua) ? "android-ff" : "android";
  if (/Firefox/.test(ua)) return "desktop-ff";
  if (/Macintosh/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return "mac-safari";
  return "desktop";
}
const isIos = () => device().startsWith("ios");

export function installCard() {
  if (installed() || Date.now() - local.get("instHide", 0) < HIDE_MS) return "";
  /* na iPhoneu instalirana aplikacija ne vidi pozivnicu iz Safarija: prvo prijava, pa instalacija */
  if (isIos() && local.get("invite", "") && !local.get("betaOk", false)) return "";
  return `<div class="card w instcard"><img src="/icons/icon-192.png" alt="" width="52" height="52"><div class="grow"><b>${L("Instaliraj aplikaciju", "Install the app")}</b><br><span class="small mute">${L("Besplatno, bez trgovine aplikacija. Otvara se s ikone i radi bez interneta.", "Free, no app store needed. Opens from its icon and works offline.")}</span></div>
   <button class="iconbtn" type="button" data-insthide="1" aria-label="${L("Zatvori: već je imam ili ne sada", "Close: I already have it or not now")}">${ic("x")}</button>
   <button class="btn" type="button" data-install="1">${ic("dl")}${L("Instaliraj", "Install")}</button></div>`;
}
export const installSlot = () => `<div data-instslot>${installCard()}</div>`;
export const installBtn = () => installed() ? "" : `<button class="btn" type="button" data-install="1">${ic("dl")}${L("Instaliraj aplikaciju", "Install the app")}</button>`;
const refresh = () => document.querySelectorAll("[data-instslot]").forEach(el => { el.innerHTML = installCard(); });

const SHARE = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>`;
const ADD = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const DOTS = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`;
const MENU = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`;
function steps(d) {
  const home = [ADD, L("Pomakni popis prema dolje i odaberi <b>Dodaj na početni zaslon</b>.", "Scroll down the list and choose <b>Add to Home Screen</b>.")];
  const done = [ic("check"), L("Potvrdi s <b>Dodaj</b>. Ikona je na početnom zaslonu.", "Confirm with <b>Add</b>. The icon is on your home screen.")];
  return {
    ios: [[SHARE, L(`Dodirni <b>Dijeli</b>. Ako ga ne vidiš, prvo dodirni ${DOTS} uz adresu.`, `Tap <b>Share</b>. If you don’t see it, first tap ${DOTS} next to the address.`)], home, done],
    "ios-other": [[SHARE, L("Dodirni <b>Dijeli</b> uz adresu ili u izborniku preglednika.", "Tap <b>Share</b> next to the address or in the browser menu.")], home, done],
    "ios-boxed": [[DOTS, L("Ova je stranica otvorena unutar druge aplikacije. U njezinu izborniku odaberi <b>Otvori u pregledniku</b> ili kopiraj adresu u Safari.", "This page is open inside another app. In its menu choose <b>Open in browser</b>, or copy the address into Safari.")], [ic("dl"), L("U Safariju ponovno dodirni <b>Instaliraj</b>.", "In Safari tap <b>Install</b> again.")]],
    "android-boxed": [[MENU, L("Ova je stranica otvorena unutar druge aplikacije. U njezinu izborniku odaberi <b>Otvori u pregledniku</b> ili kopiraj adresu u Chrome.", "This page is open inside another app. In its menu choose <b>Open in browser</b>, or copy the address into Chrome.")], [ic("dl"), L("U Chromeu ponovno dodirni <b>Instaliraj</b>.", "In Chrome tap <b>Install</b> again.")]],
    android: [[MENU, L("Otvori izbornik preglednika (tri točke).", "Open the browser menu (three dots).")], [ADD, L("Odaberi <b>Instaliraj aplikaciju</b> ili <b>Dodaj na početni zaslon</b>.", "Choose <b>Install app</b> or <b>Add to Home screen</b>.")], [ic("check"), L("Potvrdi s <b>Instaliraj</b>.", "Confirm with <b>Install</b>.")]],
    samsung: [[ic("grid"), L("Otvori izbornik preglednika (tri crte dolje).", "Open the browser menu (three lines at the bottom).")], [ADD, L("Odaberi <b>Dodaj stranicu na</b>, pa <b>Početni zaslon</b>.", "Choose <b>Add page to</b>, then <b>Home screen</b>.")]],
    "android-ff": [[MENU, L("Otvori izbornik Firefoxa (tri točke).", "Open the Firefox menu (three dots).")], [ADD, L("Odaberi <b>Dodaj na početni zaslon</b>.", "Choose <b>Add to Home screen</b>.")]],
    "mac-safari": [[SHARE, L("U Safariju otvori izbornik <b>Datoteka</b> (ili gumb Dijeli).", "In Safari open the <b>File</b> menu (or the Share button).")], [ADD, L("Odaberi <b>Dodaj u Dock</b> i potvrdi.", "Choose <b>Add to Dock</b> and confirm.")]],
    "desktop-ff": [[ic("dl"), L("Firefox na računalu ne može instalirati ovu aplikaciju. Otvori istu adresu u <b>Chromeu</b> ili <b>Edgeu</b> i klikni <b>Instaliraj</b>.", "Firefox on a computer can’t install this app. Open the same address in <b>Chrome</b> or <b>Edge</b> and click <b>Install</b>.")]],
    desktop: [[ic("dl"), L("Klikni ikonu za instalaciju na desnom kraju adresne trake.", "Click the install icon at the right end of the address bar.")], [MENU, L("Ako je nema: izbornik preglednika, pa <b>Instaliraj</b> (u Chromeu pod „Emitiranje, spremanje i dijeljenje”, u Edgeu pod „Aplikacije”).", "If it isn’t there: browser menu, then <b>Install</b> (in Chrome under “Cast, save and share”, in Edge under “Apps”).")]]
  }[d];
}
/* Safari (iPhone, Mac) instaliranoj aplikaciji daje prazan, odvojen spremnik */
function safariNote(d) {
  if (!(d.startsWith("ios") || d === "mac-safari") || !dogs().length) return "";
  return `<div class="alert" style="margin-top:14px">${ic("cloud")}<div>${household() ? L("Instalirana aplikacija prvi put se otvara prazna. Prijavi se u njoj istim Google računom i svi podaci će stići.", "The installed app opens empty the first time. Sign in there with the same Google account and all your data will arrive.")
    : L("Instalirana aplikacija prvi put se otvara prazna. Da ti se podaci prenesu, prije instalacije ovdje spoji Google Drive, a zatim se u njoj prijavi istim računom.", "The installed app opens empty the first time. To carry your data over, connect Google Drive here before installing, then sign in there with the same account.") + `<br><button class="btn ghost sm" type="button" data-instdrive="1" style="margin-top:10px">${ic("cloud")}${L("Spoji Google Drive", "Connect Google Drive")}</button>`}</div></div>`;
}
function howTo() {
  const d = device();
  openSheet(L("Instaliraj aplikaciju", "Install the app"), `<p>${L(`Dodaj <b translate="no">${esc(APP_NAME)}</b> na svoj uređaj:`, `Add <b translate="no">${esc(APP_NAME)}</b> to your device:`)}</p>
   <ol class="inststeps">${steps(d).map(([i, s]) => `<li><span class="instic">${i}</span><span>${s}</span></li>`).join("")}</ol>${safariNote(d)}`);
}
async function install() {
  const e = window.__bip; if (!e) { howTo(); return; }
  window.__bip = null;   // događaj vrijedi za samo jedan upit
  try { await e.prompt(); await e.userChoice; } catch (x) { howTo(); }
}

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-install],[data-insthide],[data-instdrive]"); if (!b) return;
  if (b.dataset.install) install();
  else if (b.dataset.insthide) { local.set("instHide", Date.now()); refresh(); }
  else { closeSheet(); setTimeout(() => { location.hash = "#ukucani"; }, 60); }
});
/* preglednik nudi instalaciju samo kad aplikacije nema (npr. nakon uklanjanja) */
const offered = () => { local.set("installed", false); refresh(); };
if (window.__bip) offered();
window.addEventListener("beforeinstallprompt", offered);
window.addEventListener("appinstalled", () => { window.__bip = null; local.set("installed", true); refresh(); document.querySelectorAll("[data-install]").forEach(b => b.remove()); toast("check", L("Aplikacija je instalirana", "The app is installed")); });
/* Chrome i Edge: je li već instalirana (related_applications u manifestu) */
if (navigator.getInstalledRelatedApps && !inApp()) navigator.getInstalledRelatedApps().then(a => { if (a.some(x => x.platform === "webapp") && !window.__bip) { local.set("installed", true); refresh(); } }).catch(() => {});
