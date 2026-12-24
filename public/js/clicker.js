/* Kliker: plutajući gumb iznad cijele aplikacije, zvuk, veliki kliker preko zaslona i rad na zaključanom mobitelu.
   - Klik se čuje na pritisak (pointerdown), ne na otpuštanje: u treningu klikerom vrijedi svaka desetinka.
   - Pomicanje: povuci ručicu (ne klikne) ili sam gumb. Dodir na ručicu otvara veličinu, zvuk, glasnoću i ostalo.
   - Zaključan mobitel u pregledniku: vrlo tiha petlja drži stranicu živom, a tipke medija (slušalice, zaključani zaslon,
     Bluetooth daljinski) klikaju kroz Media Session. Tipke za glasnoću preglednik ne daje stranici: to radi Android
     aplikacija (android/, ClickerService.kt).
   Dva klikera (uključuje korisnik), svaki svoj gumb s vlastitim mjestom, veličinom, zvukom i glasnoćom: DA uvijek znači nagradu, NE je miran znak „ovaj put bez nagrade, probaj ponovno”. NE nije kazna.
   Postavke su samo na ovom uređaju (local „clk”). */
import { $, local, person, bus } from "./core.js";
import { L } from "./i18n.js";
import { ic, toast, showBox, hideBox } from "./ui.js";
import { RATE, SOUNDS, SOUND_IDS, synth, wav } from "./click-sounds.js";

export const MIN = 56, MAX = 220;
const DEF = {on: false, x: .82, y: .62, size: 92, snd: "box", vol: .8, vib: true, no: false, nsnd: "nope", nvol: .5, nx: null, ny: null, nsize: 76, kplay: "yes", knext: "yes", kprev: "no"};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function cfg() { const c = Object.assign({}, DEF, local.get("clk", {})); if (!SOUND_IDS.includes(c.snd)) c.snd = DEF.snd; for (const k of ["size", "nsize"]) c[k] = clamp(+c[k] || DEF[k], MIN, MAX); for (const k of ["kplay", "knext", "kprev"]) if (!["yes", "no", "off"].includes(c[k])) c[k] = DEF[k]; for (const k of ["vol", "nvol"]) c[k] = clamp(Number.isFinite(+c[k]) ? +c[k] : DEF[k], 0, 1);
  /* DA i NE nikad ne zvuče isto */
  if (!SOUND_IDS.includes(c.nsnd) || c.nsnd === c.snd) c.nsnd = c.snd === "nope" ? "low" : "nope"; return c; }
export function setCfg(p) { local.set("clk", Object.assign(cfg(), p)); paintAll(); bus.dispatchEvent(new CustomEvent("clicker-cfg")); }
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

/* ---------- plutajući gumbi ----------
   DA i NE su odvojeni gumbi s istim ponašanjem; razlikuju se samo po ključevima postavki. */
const KEYSET = {yes: {x: "x", y: "y", size: "size", snd: "snd", vol: "vol", other: "nsnd", id: "clk", m: "cm"}, no: {x: "nx", y: "ny", size: "nsize", snd: "nsnd", vol: "nvol", other: "snd", id: "clk2", m: "cn"}};
const els = {}; let open = null;   // open: vrsta čiji je izbornik otvoren
const HANDLE = `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>`;
/* bez drugog klikera gumb nema natpis; s njim piše DA ili NE */
export const disc = (kind = "yes") => `<span class="clkface${kind === "no" ? " no" : ""}" aria-hidden="true"><i><b>${kind === "no" ? L("NE", "NO") : L("DA", "YES")}</b></i></span>`;
const EDGE = 8, GAP = 28;
const view = () => ({w: document.documentElement.clientWidth, h: window.innerHeight});
/* x i y su udjeli slobodnog prostora, pa gumb ostaje na zaslonu i nakon okretanja mobitela */
function spot(kind, c = cfg()) {
  const k = KEYSET[kind], v = view(), s = Math.min(c[k.size], v.w - 24, v.h - 24), rx = Math.max(0, v.w - s - 2 * EDGE), ry = Math.max(0, v.h - s - 2 * EDGE);
  if (Number.isFinite(c[k.x]) && Number.isFinite(c[k.y])) return {s, l: EDGE + clamp(c[k.x], 0, 1) * rx, t: EDGE + clamp(c[k.y], 0, 1) * ry};
  /* dok ga korisnik ne pomakne, NE stoji uz DA: lijevo, desno, iznad ili ispod, gdje ima mjesta */
  const p = spot("yes", c), mx = p.l + (p.s - s) / 2, my = p.t + (p.s - s) / 2, fits = q => q[0] >= EDGE && q[1] >= EDGE && q[0] + s <= v.w - EDGE && q[1] + s <= v.h - EDGE;
  const q = [[p.l - s - GAP, my], [p.l + p.s + GAP, my], [mx, p.t - s - GAP], [mx, p.t + p.s + GAP]].find(fits) || [EDGE, p.t > v.h / 2 ? EDGE : v.h - s - EDGE];
  return {s, l: q[0], t: q[1]};
}
/* pomak u pikselima natrag u udjele */
const place = (kind, l, t) => { const k = KEYSET[kind], v = view(), s = spot(kind).s; return {[k.x]: clamp((l - EDGE) / Math.max(1, v.w - s - 2 * EDGE), 0, 1), [k.y]: clamp((t - EDGE) / Math.max(1, v.h - s - 2 * EDGE), 0, 1)}; };
const label = (kind, two) => kind === "no" ? L("NE: probaj ponovno", "NO: try again") : two ? L("DA: klikni i nagradi", "YES: click and treat") : L("Klikni", "Click");
function paintAll() { if (!els.yes) return; if (cfg().no && !els.no) make("no"); if (open === "no" && !cfg().no) open = null; for (const kind of Object.keys(els)) paint(kind); }
/* full: veliki kliker je otvoren, pa su plutajući gumbi skriveni */
let shownNow = false, full = false;
function paint(kind) {
  const c = cfg(), el = els[kind], k = KEYSET[kind]; el.hidden = !shownNow || full || (kind === "no" && !c.no); if (el.hidden) return;
  const p = spot(kind, c), v = view(), menu = open === kind;
  el.style.left = p.l + "px"; el.style.top = p.t + "px"; el.style.setProperty("--s", p.s + "px"); el.classList.toggle("two", c.no); el.classList.toggle("clkopen", menu); el.querySelector(".clkd").setAttribute("aria-label", label(kind, c.no));
  el.classList.toggle("hl", p.l + p.s > v.w - 34); el.classList.toggle("hb", p.t < 34);   // ručica uvijek ostaje na zaslonu
  el.querySelector(".clkh").setAttribute("aria-expanded", menu);
  const m = el.querySelector(".clkm"); m.hidden = !menu; if (!menu) return;
  if (!m.firstChild) buildMenu(kind, m);
  const q = n => m.querySelector("#" + k.m + n);
  q("Snd").value = c[k.snd]; for (const o of q("Snd").options) o.disabled = c.no && o.value === c[k.other];
  if (document.activeElement !== q("Vol")) q("Vol").value = Math.round(c[k.vol] * 100); if (q("No")) q("No").checked = c.no; q("Minus").disabled = c[k.size] <= MIN; q("Plus").disabled = c[k.size] >= MAX;
  /* izbornik stane iznad ili ispod gumba, unutar zaslona */
  const w = m.offsetWidth, h = m.offsetHeight, up = p.t - h - 14, dn = p.t + p.s + 14, y = up >= 8 ? up : dn + h <= v.h - 8 ? dn : clamp(p.t + p.s / 2 - h / 2, 8, Math.max(8, v.h - h - 8));
  const beside = y !== up && y !== dn, x = beside ? (p.l > v.w - p.l - p.s ? p.l - w - 12 : p.l + p.s + 12) : p.l + p.s / 2 - w / 2;
  m.style.left = clamp(x, 8, Math.max(8, v.w - w - 8)) + "px"; m.style.top = y + "px";
}
function buildMenu(kind, m) {
  const k = KEYSET[kind], i = k.m, no = kind === "no", q = n => m.querySelector("#" + i + n);
  m.innerHTML = `<div class="row"><b>${L("Veličina", "Size")}</b><button class="iconbtn sp" id="${i}Minus" aria-label="${L("Manji kliker", "Smaller clicker")}">−</button><button class="iconbtn" id="${i}Plus" aria-label="${L("Veći kliker", "Bigger clicker")}">+</button></div>
   <label class="f" for="${i}Snd">${no ? L("Zvuk za NE", "Sound for NO") : L("Zvuk", "Sound")}</label><select id="${i}Snd">${SOUNDS.map(s => `<option value="${s[0]}">${L(s[1], s[2])}</option>`).join("")}</select>
   <label class="f" for="${i}Vol">${no ? L("Glasnoća za NE", "Volume for NO") : L("Glasnoća", "Volume")}</label><input type="range" id="${i}Vol" min="5" max="100" step="5">
   ${no ? `<div class="clkbtns"><button class="btn ghost sm" id="cnOff">${ic("x")}${L("Ukloni kliker NE", "Remove the NO clicker")}</button></div>` : `<label class="chk"><input type="checkbox" id="cmNo"><span>${L("Dva klikera: DA i NE", "Two clickers: YES and NO")}</span></label>
   <div class="clkbtns"><button class="btn ghost sm" id="cmFull">${ic("grid")}${L("Preko zaslona", "Full screen")}</button><button class="btn ghost sm" id="cmLock">${ic("lock")}${L("Zaključan mobitel", "Locked phone")}</button><button class="btn ghost sm" id="cmHide">${ic("x")}${L("Sakrij kliker", "Hide the clicker")}</button></div>`}`;
  const size = d => () => setCfg({[k.size]: clamp(Math.round(cfg()[k.size] + d), MIN, MAX)});
  q("Minus").onclick = size(-16); q("Plus").onclick = size(16);
  q("Snd").onchange = e => { setCfg({[k.snd]: e.target.value}); warm(); playSound(kind); };
  q("Vol").oninput = e => setCfg({[k.vol]: e.target.value / 100}); q("Vol").onchange = () => { warm(); playSound(kind); };
  if (no) { q("Off").onclick = () => setCfg({no: false}); return; }
  q("No").onchange = e => { warm(); setCfg({no: e.target.checked}); };
  q("Full").onclick = () => { closeMenu(); openFull(); };
  q("Lock").onclick = () => { closeMenu(); import("./ui.js").then(u => u.sheetOpen() && u.closeSheet()); setTimeout(() => { location.hash = "#kliker"; setTimeout(() => { const s = $("#clkLock"); s && s.scrollIntoView({block: "start"}); }, 250); }, 60); };
  q("Hide").onclick = () => { show(false); toast("check", L("Kliker je sakriven. Vratiš ga pod Trening → Kliker.", "The clicker is hidden. Bring it back under Training → Clicker.")); };
}
const closeMenu = () => { if (open) { open = null; paintAll(); } };
/* povlačenje: s ručice odmah, s gumba tek nakon 12 px (kratak drhtaj ruke nije pomicanje) */
function drag(kind, e, from, need, tap) {
  const el = els[kind], p = spot(kind), sx = e.clientX, sy = e.clientY, id = e.pointerId; let on = false;
  try { from.setPointerCapture(id); } catch (x) {}
  const mv = q => { if (q.pointerId !== id) return; const dx = q.clientX - sx, dy = q.clientY - sy; if (!on && Math.hypot(dx, dy) < need) return; on = true; el.classList.add("drag"); setCfg(Object.assign(pin(), place(kind, p.l + dx, p.t + dy))); };
  const up = q => { if (q.pointerId !== id) return; ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => from.removeEventListener(n, i ? up : mv)); el.classList.remove("drag"); if (!on && tap && q.type === "pointerup") tap(); };
  from.addEventListener("pointermove", mv); from.addEventListener("pointerup", up); from.addEventListener("pointercancel", up);
}
/* prvo pomicanje bilo kojeg gumba učvrsti i NE na mjestu, da ne putuje za DA */
const pin = () => { const c = cfg(); if (!c.no || Number.isFinite(c.nx)) return {}; const p = spot("no", c); return place("no", p.l, p.t); };
function make(kind) {
  const el = els[kind] = document.createElement("div"), no = kind === "no"; el.id = KEYSET[kind].id; el.className = "clk"; el.setAttribute("role", "group"); el.setAttribute("aria-label", no ? L("Kliker NE", "NO clicker") : L("Kliker", "Clicker"));
  el.innerHTML = `<button class="clkd">${disc(kind)}</button><button class="clkh" aria-expanded="false" aria-label="${no ? L("Pomakni kliker NE (strelice) ili otvori njegove postavke", "Move the NO clicker (arrow keys) or open its settings") : L("Pomakni kliker (strelice) ili otvori postavke klikera", "Move the clicker (arrow keys) or open clicker settings")}">${HANDLE}</button><div class="clkm card" hidden></div>`;
  document.body.appendChild(el);
  const d = el.querySelector(".clkd"), h = el.querySelector(".clkh"), toggle = () => { open = open === kind ? null : kind; paintAll(); };
  bindDisc(d, {kind, down: e => drag(kind, e, d, 12)});
  let ptr = false; h.addEventListener("pointerdown", e => { if (e.button) return; ptr = true; drag(kind, e, h, 5, toggle); });
  h.addEventListener("click", () => { if (ptr) { ptr = false; return; } toggle(); });
  h.addEventListener("keydown", e => { const k = {ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20]}[e.key]; if (!k) return; e.preventDefault(); const p = spot(kind); setCfg(Object.assign(pin(), place(kind, p.l + k[0], p.t + k[1]))); });
  document.addEventListener("pointerdown", e => { if (open === kind && !el.contains(e.target)) closeMenu(); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && open === kind) { e.stopImmediatePropagation(); closeMenu(); h.focus(); } }, true);
}
export function show(on, quiet) {
  if (!quiet) local.set("clk", Object.assign(cfg(), {on})); open = null; shownNow = on;
  if (on && !els.yes) make("yes"); paintAll();
  if (!quiet) bus.dispatchEvent(new CustomEvent("clicker-cfg"));
}
export function startClicker() {
  if (cfg().on && person()) show(true, true);
  addEventListener("resize", paintAll); addEventListener("orientationchange", () => setTimeout(paintAll, 200));
  /* prvi dodir u aplikaciji budi zvuk; u pozadini ga gasi da ne troši bateriju */
  document.addEventListener("pointerup", () => { if (shownNow) warm(); }, true);
  document.addEventListener("visibilitychange", () => { if (!ctx || lock.on) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (shownNow) ctx.resume().catch(() => {}); });
}

/* ---------- veliki kliker: cijeli zaslon je tipka, zaslon ostaje upaljen ---------- */
export function openFull() {
  if ($(".clkfull")) return;
  const box = document.createElement("div"); box.className = "lightbox clkfull"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", L("Veliki kliker", "Big clicker"));
  const two = cfg().no; if (two) box.classList.add("two");
  box.innerHTML = `<button class="clkarea" aria-label="${two ? L("DA: klikni i nagradi", "YES: click and treat") : L("Klikni", "Click")}">${disc()}<b class="clkn">0</b><span>${two ? L("Gore je DA: klik i nagrada", "Top is YES: click and treat") : L("Dodirni bilo gdje", "Tap anywhere")}</span></button>${two ? `<button class="clkarea no" aria-label="${L("NE: probaj ponovno", "NO: try again")}">${disc("no")}<span>${L("Dolje je NE: probaj ponovno", "Bottom is NO: try again")}</span></button>` : ""}<button class="btn ghost clkx">${L("Drži za izlaz", "Hold to exit")}</button>`;
  let n = 0, wl = null, hold = null;
  const wake = async () => { try { if (navigator.wakeLock && !document.hidden) wl = await navigator.wakeLock.request("screen"); } catch (e) {} };
  const end = () => { document.removeEventListener("visibilitychange", wake); clearTimeout(hold); try { wl && wl.release(); } catch (e) {} full = false; paintAll(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  showBox(box, end); document.addEventListener("visibilitychange", wake); wake(); full = true; paintAll();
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
/* s dva klikera korisnik bira što radi koja tipka; s jednim svaka klikne */
const mediaKind = k => { const c = cfg(); return c.no ? c[{nexttrack: "knext", previoustrack: "kprev"}[k] || "kplay"] : "yes"; };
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
  for (const k of KEYS) try { ms.setActionHandler(k, () => { const kind = mediaKind(k); if (kind !== "off") click("media", kind); ms.playbackState = "playing"; if (keep.paused) keep.play().catch(() => {}); }); } catch (e) {}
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
