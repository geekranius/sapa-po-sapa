/* Kliker: plutajući gumb iznad cijele aplikacije, zvuk, veliki kliker preko zaslona i rad na zaključanom mobitelu.
   - Klik se čuje na pritisak (pointerdown), ne na otpuštanje: u treningu klikerom vrijedi svaka desetinka.
   - Pomicanje: povuci ručicu (ne klikne) ili sam gumb. Dodir na ručicu otvara veličinu, zvuk, glasnoću i ostalo.
   - Zaključan mobitel u pregledniku: vrlo tiha petlja drži stranicu živom, a tipke medija (slušalice, zaključani zaslon,
     Bluetooth daljinski) klikaju kroz Media Session. Tipke za glasnoću preglednik ne daje stranici: to radi Android
     aplikacija (android/, ClickerService.kt).
   Dva klikera (uključuje korisnik): DA uvijek znači nagradu, NE je miran znak „ovaj put bez nagrade, probaj ponovno”. NE nije kazna.
   Postavke su samo na ovom uređaju (local „clk”). */
import { $, local, person, bus } from "./core.js";
import { L } from "./i18n.js";
import { ic, toast, showBox, hideBox } from "./ui.js";
import { RATE, SOUNDS, SOUND_IDS, synth, wav } from "./click-sounds.js";

export const MIN = 56, MAX = 220;
const DEF = {on: false, x: .82, y: .62, size: 92, snd: "box", vol: .8, vib: true, no: false, nsnd: "nope", nvol: .5};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function cfg() { const c = Object.assign({}, DEF, local.get("clk", {})); if (!SOUND_IDS.includes(c.snd)) c.snd = DEF.snd; c.size = clamp(+c.size || DEF.size, MIN, MAX); for (const k of ["vol", "nvol"]) c[k] = clamp(Number.isFinite(+c[k]) ? +c[k] : DEF[k], 0, 1);
  /* DA i NE nikad ne zvuče isto */
  if (!SOUND_IDS.includes(c.nsnd) || c.nsnd === c.snd) c.nsnd = c.snd === "nope" ? "low" : "nope"; return c; }
export function setCfg(p) { local.set("clk", Object.assign(cfg(), p)); if (el) paint(); bus.dispatchEvent(new CustomEvent("clicker-cfg")); }
export const soundName = id => { const s = SOUNDS.find(x => x[0] === id) || SOUNDS[0]; return L(s[1], s[2]); };

/* ---------- zvuk ----------
   Pas uči točno jedan zvuk, pa je svaki klik jednak: isti uzorci i ista glasnoća, bez slučajnosti, bez obzira na to klikne li
   se plutajućim gumbom, preko cijelog zaslona, slušalicama ili na zaključanom mobitelu. Novi klik utiša rep prethodnoga,
   da se brzi klikovi ne zbrajaju u glasniji. */
let ctx = null; const bufs = {}, urls = {};
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC({latencyHint: "interactive"});
    /* iPhone: kliker se čuje i kad je prekidač zvuka na tihom */
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
  }
  return ctx;
}
const buffer = id => bufs[id] ||= (() => { const d = synth(id), b = ctx.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); return b; })();
/* glasnoća je upisana u samu datoteku: iPhone ne dopušta mijenjanje Audio.volume, pa bi inače klik bio glasniji */
const fileUrl = (id, vol, kind) => { const k = id + "|" + vol, o = urls[kind] ||= {}; if (o.k !== k) { if (o.u) URL.revokeObjectURL(o.u); o.k = k; o.u = URL.createObjectURL(new Blob([wav(synth(id).map(v => v * vol))], {type: "audio/wav"})); } return o.u; };
/* pripremi zvuk na prvi dodir bilo gdje, da ni prvi klik ne kasni */
export function warm() { const c = audio(); if (c && c.state !== "running") c.resume().catch(() => {}); if (c) { const o = cfg(); buffer(o.snd); if (o.no) buffer(o.nsnd); } }
let tail = null; const files = {};
function playFile(id, vol, kind) { const a = files[kind] ||= new Audio(), u = fileUrl(id, vol, kind); if (a.src !== u) a.src = u; a.currentTime = 0; const p = a.play(); if (p) p.catch(() => {}); return a; }
export function playSound(kind = "yes") {
  const o = cfg(), id = kind === "no" ? o.nsnd : o.snd, vol = kind === "no" ? o.nvol : o.vol;
  const c = audio(), go = () => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer(id); g.gain.value = vol; s.connect(g).connect(c.destination); if (tail) tail.gain.setTargetAtTime(0, c.currentTime, .002); tail = g; s.start(); };
  if (c && c.state === "running") { go(); return; }
  /* zaključan iPhone zaustavi Web Audio: tada svira obična datoteka */
  if (!c || (document.hidden && lock.on)) { playFile(id, vol, kind); return; }
  const at = performance.now(); c.resume().then(() => { if (performance.now() - at < 700) go(); }).catch(() => {});
}

/* ---------- klik ---------- */
let count = 0;
export const clicks = () => count;
export function click(src = "tap", kind = "yes") {
  const c = cfg(); playSound(kind); if (kind === "yes") count++;
  if (c.vib && navigator.vibrate && src !== "media") try { navigator.vibrate(kind === "no" ? [12, 60, 12] : 18); } catch (e) {}
  bus.dispatchEvent(new CustomEvent("clicker", {detail: {src, kind, n: count}}));
}
/* gumb koji klikne na pritisak; tipkovnica i čitači zaslona preko običnog događaja click */
export function bindDisc(b, o = {}) {
  let down = false;
  b.addEventListener("pointerdown", e => { if (e.button) return; down = true; warm(); click("tap", o.kind); flash(b); o.down && o.down(e); });
  b.addEventListener("pointerup", () => { if (ctx && ctx.state !== "running") ctx.resume().catch(() => {}); });
  b.addEventListener("click", e => { e.preventDefault(); if (down) { down = false; return; } warm(); click("tap", o.kind); flash(b); });
  b.addEventListener("pointercancel", () => { down = false; });
  b.addEventListener("contextmenu", e => e.preventDefault());
}
const flash = b => { b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); };

/* ---------- plutajući gumb ---------- */
let el = null, menu = false;
const HANDLE = `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>`;
/* bez drugog klikera gumb nema natpis; s njim piše DA ili NE */
export const disc = (kind = "yes") => `<span class="clkface${kind === "no" ? " no" : ""}" aria-hidden="true"><i><b>${kind === "no" ? L("NE", "NO") : L("DA", "YES")}</b></i></span>`;
const GAP = 16;
const view = () => ({w: document.documentElement.clientWidth, h: window.innerHeight});
/* x i y su udjeli slobodnog prostora, pa gumb ostaje na zaslonu i nakon okretanja mobitela */
function spot(c = cfg()) { const v = view(), s = Math.min(c.size, c.no ? (v.w - 24 - GAP) / 2 : v.w - 24, v.h - 24), w = c.no ? s * 2 + GAP : s; return {s, w, l: 8 + clamp(c.x, 0, 1) * Math.max(0, v.w - w - 16), t: 8 + clamp(c.y, 0, 1) * Math.max(0, v.h - s - 16)}; }
function paint() {
  const c = cfg(), p = spot(c), v = view();
  el.style.left = p.l + "px"; el.style.top = p.t + "px"; el.style.setProperty("--s", p.s + "px"); el.style.setProperty("--w", p.w + "px"); el.classList.toggle("two", c.no); el.querySelector(".clkd2").hidden = !c.no; el.querySelector(".clkd").setAttribute("aria-label", c.no ? L("DA: klikni i nagradi", "YES: click and treat") : L("Klikni", "Click"));
  el.classList.toggle("hl", p.l + p.w > v.w - 34); el.classList.toggle("hb", p.t < 34);   // ručica uvijek ostaje na zaslonu
  el.querySelector(".clkh").setAttribute("aria-expanded", menu);
  const m = el.querySelector(".clkm"); m.hidden = !menu; if (!menu) return;
  if (!m.firstChild) buildMenu(m);
  m.querySelector("#cmSnd").value = c.snd; if (document.activeElement !== m.querySelector("#cmVol")) m.querySelector("#cmVol").value = Math.round(c.vol * 100); m.querySelector("#cmNo").checked = c.no; m.querySelector("#cmMinus").disabled = c.size <= MIN; m.querySelector("#cmPlus").disabled = c.size >= MAX;
  /* izbornik stane iznad ili ispod gumba, unutar zaslona */
  const w = m.offsetWidth, h = m.offsetHeight, up = p.t - h - 14, dn = p.t + p.s + 14, y = up >= 8 ? up : dn + h <= v.h - 8 ? dn : clamp(p.t + p.s / 2 - h / 2, 8, Math.max(8, v.h - h - 8));
  const beside = y !== up && y !== dn, x = beside ? (p.l > v.w - p.l - p.w ? p.l - w - 12 : p.l + p.w + 12) : p.l + p.w / 2 - w / 2;
  m.style.left = clamp(x, 8, Math.max(8, v.w - w - 8)) + "px"; m.style.top = y + "px";
}
function buildMenu(m) {
  m.innerHTML = `<div class="row"><b>${L("Veličina", "Size")}</b><button class="iconbtn sp" id="cmMinus" aria-label="${L("Manji kliker", "Smaller clicker")}">−</button><button class="iconbtn" id="cmPlus" aria-label="${L("Veći kliker", "Bigger clicker")}">+</button></div>
   <label class="f" for="cmSnd">${L("Zvuk", "Sound")}</label><select id="cmSnd">${SOUNDS.map(s => `<option value="${s[0]}">${L(s[1], s[2])}</option>`).join("")}</select>
   <label class="f" for="cmVol">${L("Glasnoća", "Volume")}</label><input type="range" id="cmVol" min="5" max="100" step="5">
   <label class="chk"><input type="checkbox" id="cmNo"><span>${L("Dva klikera: DA i NE", "Two clickers: YES and NO")}</span></label>
   <div class="clkbtns"><button class="btn ghost sm" id="cmFull">${ic("grid")}${L("Preko zaslona", "Full screen")}</button><button class="btn ghost sm" id="cmLock">${ic("lock")}${L("Zaključan mobitel", "Locked phone")}</button><button class="btn ghost sm" id="cmHide">${ic("x")}${L("Sakrij kliker", "Hide the clicker")}</button></div>`;
  const size = d => () => setCfg({size: clamp(Math.round(cfg().size + d), MIN, MAX)});
  m.querySelector("#cmMinus").onclick = size(-16); m.querySelector("#cmPlus").onclick = size(16);
  m.querySelector("#cmSnd").onchange = e => { setCfg({snd: e.target.value}); warm(); playSound(); };
  m.querySelector("#cmVol").oninput = e => setCfg({vol: e.target.value / 100}); m.querySelector("#cmVol").onchange = () => { warm(); playSound(); };
  m.querySelector("#cmNo").onchange = e => { warm(); setCfg({no: e.target.checked}); };
  m.querySelector("#cmFull").onclick = () => { closeMenu(); openFull(); };
  m.querySelector("#cmLock").onclick = () => { closeMenu(); import("./ui.js").then(u => u.sheetOpen() && u.closeSheet()); setTimeout(() => { location.hash = "#kliker"; setTimeout(() => { const s = $("#clkLock"); s && s.scrollIntoView({block: "start"}); }, 250); }, 60); };
  m.querySelector("#cmHide").onclick = () => { show(false); toast("check", L("Kliker je sakriven. Vratiš ga pod Trening → Kliker.", "The clicker is hidden. Bring it back under Training → Clicker.")); };
}
const closeMenu = () => { if (menu) { menu = false; paint(); } };
/* povlačenje: s ručice odmah, s gumba tek nakon 12 px (kratak drhtaj ruke nije pomicanje) */
function drag(e, from, need, tap) {
  const p = spot(), sx = e.clientX, sy = e.clientY, id = e.pointerId; let on = false;
  try { from.setPointerCapture(id); } catch (x) {}
  const mv = q => { if (q.pointerId !== id) return; const dx = q.clientX - sx, dy = q.clientY - sy; if (!on && Math.hypot(dx, dy) < need) return; on = true; el.classList.add("drag");
    const v = view(); setCfg({x: clamp((p.l + dx - 8) / Math.max(1, v.w - p.w - 16), 0, 1), y: clamp((p.t + dy - 8) / Math.max(1, v.h - p.s - 16), 0, 1)}); };
  const up = q => { if (q.pointerId !== id) return; ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => from.removeEventListener(n, i ? up : mv)); el.classList.remove("drag"); if (!on && tap && q.type === "pointerup") tap(); };
  from.addEventListener("pointermove", mv); from.addEventListener("pointerup", up); from.addEventListener("pointercancel", up);
}
function make() {
  el = document.createElement("div"); el.id = "clk"; el.setAttribute("role", "group"); el.setAttribute("aria-label", L("Kliker", "Clicker"));
  el.innerHTML = `<button class="clkd" aria-label="${L("Klikni", "Click")}">${disc()}</button><button class="clkd2" aria-label="${L("NE: probaj ponovno", "NO: try again")}" hidden>${disc("no")}</button><button class="clkh" aria-expanded="false" aria-label="${L("Pomakni kliker (strelice) ili otvori postavke klikera", "Move the clicker (arrow keys) or open clicker settings")}">${HANDLE}</button><div class="clkm card" hidden></div>`;
  document.body.appendChild(el);
  const d = el.querySelector(".clkd"), d2 = el.querySelector(".clkd2"), h = el.querySelector(".clkh"), toggle = () => { menu = !menu; paint(); };
  bindDisc(d, {down: e => drag(e, d, 12)}); bindDisc(d2, {kind: "no", down: e => drag(e, d2, 12)});
  let ptr = false; h.addEventListener("pointerdown", e => { if (e.button) return; ptr = true; drag(e, h, 5, toggle); });
  h.addEventListener("click", () => { if (ptr) { ptr = false; return; } toggle(); });
  h.addEventListener("keydown", e => { const k = {ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05]}[e.key]; if (!k) return; e.preventDefault(); const c = cfg(); setCfg({x: clamp(c.x + k[0], 0, 1), y: clamp(c.y + k[1], 0, 1)}); });
  document.addEventListener("pointerdown", e => { if (menu && el && !el.contains(e.target)) closeMenu(); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && menu) { e.stopImmediatePropagation(); closeMenu(); h.focus(); } }, true);
}
export function show(on, quiet) {
  if (!quiet) local.set("clk", Object.assign(cfg(), {on})); menu = false;
  if (on && !el) make(); if (el) { el.hidden = !on; if (on) paint(); }
  if (!quiet) bus.dispatchEvent(new CustomEvent("clicker-cfg"));
}
export function startClicker() {
  if (cfg().on && person()) show(true, true);
  const fit = () => { if (el && !el.hidden) paint(); };
  addEventListener("resize", fit); addEventListener("orientationchange", () => setTimeout(fit, 200));
  /* prvi dodir u aplikaciji budi zvuk; u pozadini ga gasi da ne troši bateriju */
  document.addEventListener("pointerup", () => { if (el && !el.hidden) warm(); }, true);
  document.addEventListener("visibilitychange", () => { if (!ctx || lock.on) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (el && !el.hidden) ctx.resume().catch(() => {}); });
}

/* ---------- veliki kliker: cijeli zaslon je tipka, zaslon ostaje upaljen ---------- */
export function openFull() {
  if ($(".clkfull")) return;
  const box = document.createElement("div"); box.className = "lightbox clkfull"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", L("Veliki kliker", "Big clicker"));
  const two = cfg().no; if (two) box.classList.add("two");
  box.innerHTML = `<button class="clkarea" aria-label="${two ? L("DA: klikni i nagradi", "YES: click and treat") : L("Klikni", "Click")}">${disc()}<b class="clkn">0</b><span>${two ? L("Gore je DA: klik i nagrada", "Top is YES: click and treat") : L("Dodirni bilo gdje", "Tap anywhere")}</span></button>${two ? `<button class="clkarea no" aria-label="${L("NE: probaj ponovno", "NO: try again")}">${disc("no")}<span>${L("Dolje je NE: probaj ponovno", "Bottom is NO: try again")}</span></button>` : ""}<button class="btn ghost clkx">${L("Drži za izlaz", "Hold to exit")}</button>`;
  let n = 0, wl = null, hold = null;
  const wake = async () => { try { if (navigator.wakeLock && !document.hidden) wl = await navigator.wakeLock.request("screen"); } catch (e) {} };
  const end = () => { document.removeEventListener("visibilitychange", wake); clearTimeout(hold); try { wl && wl.release(); } catch (e) {} if (el && cfg().on) { el.hidden = false; paint(); } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  showBox(box, end); document.addEventListener("visibilitychange", wake); wake(); if (el) el.hidden = true;
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  const a = box.querySelector(".clkarea"), x = box.querySelector(".clkx"), tell = () => { box.querySelector(".clkn").textContent = ++n; };
  bindDisc(a); if (two) bindDisc(box.querySelector(".clkarea.no"), {kind: "no"}); a.addEventListener("pointerdown", e => { if (!e.button) tell(); }); a.addEventListener("click", e => { if (e.detail === 0) tell(); });
  const quit = () => { hideBox(box); end(); };
  /* drži pola sekunde: slučajan dodir ne zatvara kliker */
  x.addEventListener("pointerdown", () => { x.classList.add("holding"); hold = setTimeout(quit, 600); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(k => x.addEventListener(k, () => { x.classList.remove("holding"); clearTimeout(hold); }));
  x.addEventListener("click", e => { if (e.detail === 0) quit(); }); x.addEventListener("contextmenu", e => e.preventDefault());
}

/* ---------- zaključan mobitel (Media Session) ---------- */
export const lock = {on: false, broken: false};
let keep = null;
const KEYS = ["play", "pause", "previoustrack", "nexttrack"];
export const canLock = () => "mediaSession" in navigator;
/* 12 s gotovo nečujnog šuma: preglednik zvuk kraći od 5 s ne pokazuje na zaključanom zaslonu */
function keepUrl() { const r = 8000, f = new Float32Array(r * 12); for (let i = 0; i < f.length; i++) f[i] = (i % 2 ? 1 : -1) * 2 / 32767; return URL.createObjectURL(new Blob([wav(f, r)], {type: "audio/wav"})); }
export async function lockOn() {
  if (!canLock()) return false; warm();
  if (!keep) { keep = new Audio(keepUrl()); keep.loop = true; keep.addEventListener("pause", () => { if (lock.on) { lock.broken = true; tellLock(); } }); keep.addEventListener("playing", () => { lock.broken = false; tellLock(); }); }
  try { await keep.play(); } catch (e) { return false; }
  /* na iPhoneu i drugi zvuk mora jednom krenuti na dodir, da poslije smije svirati u pozadini */
  const o = cfg(); for (const [id, vol, kind] of [[o.snd, o.vol, "yes"], [o.nsnd, o.nvol, "no"]]) { const a = files[kind] ||= new Audio(); a.muted = true; playFile(id, vol, kind); setTimeout(() => { a.muted = false; }, 400); }
  lock.on = true; lock.broken = false; const ms = navigator.mediaSession;
  try { ms.metadata = new MediaMetadata({title: L("Kliker je spreman", "Clicker is ready"), artist: L("Pritisni ▶ ili tipku na slušalicama", "Press ▶ or the button on your headset"), artwork: [{src: "/icons/icon-512.png", sizes: "512x512", type: "image/png"}]}); } catch (e) {}
  for (const k of KEYS) try { ms.setActionHandler(k, () => { click("media", k === "previoustrack" && cfg().no ? "no" : "yes"); ms.playbackState = "playing"; if (keep.paused) keep.play().catch(() => {}); }); } catch (e) {}
  try { ms.setActionHandler("stop", lockOff); } catch (e) {}
  ms.playbackState = "playing"; tellLock(); return true;
}
export function lockOff() {
  lock.on = lock.broken = false; if (keep) keep.pause();
  if (canLock()) { for (const k of [...KEYS, "stop"]) try { navigator.mediaSession.setActionHandler(k, null); } catch (e) {} navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = "none"; }
  tellLock();
}
const tellLock = () => bus.dispatchEvent(new CustomEvent("clicker-lock"));
/* poziv ili druga glazba prekine kliker: nastavi čim se aplikacija opet otvori */
document.addEventListener("visibilitychange", () => { if (!document.hidden && lock.on && keep && keep.paused) keep.play().catch(() => {}); });
