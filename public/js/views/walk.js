/* Šetnja: GPS praćenje, trening tijekom šetnje, fotografije, uvoz sa sata (GPX/TCX) */
import { $, esc, S, list, get, save, dog, person, people, local, fmtDur, fmtKm, dHR, hm, DAY, SK, st, setSt, plural, uid } from "../core.js";
import { t, L } from "../i18n.js";
import { parseTrack, thin } from "../tracks.js";
import * as GM from "../garmin.js";
import { ic, toast, openSheet, closeSheet, attachBtn, mediaThumbs, hydrate } from "../ui.js";
import { walkSkills, openSkill, applyWalkTraining } from "./train.js";
import { autoShare, sysShare, tgReady, tgSend } from "../share.js";

let W = local.get("walkActive", null), watch = null, tick = null, wake = null;
const persist = () => local.set("walkActive", W);
const hav = (a, b) => { const R = 6371000, r = x => x*Math.PI/180, dl = r(b[0]-a[0]), dn = r(b[1]-a[1]); const h = Math.sin(dl/2)**2 + Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };
export const walking = () => !!W;
const elapsed = () => !W ? 0 : (W.acc + (W.paused ? 0 : Date.now() - W.resumed)) / 1000;

export function trackSVG(pts, h = 180) {
  if (!pts || pts.length < 2) return `<div class="track empty">${ic("pin")}<span class="small mute">Nema GPS traga</span></div>`;
  const lat0 = pts.reduce((a,p) => a + p[0], 0) / pts.length, k = Math.cos(lat0*Math.PI/180);
  const xs = pts.map(p => p[1]*k), ys = pts.map(p => -p[0]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(maxX-minX, 1e-6), hh = Math.max(maxY-minY, 1e-6), s = Math.min(300/w, (h-20)/hh);
  const P = pts.map((p,i) => [10 + (xs[i]-minX)*s + (300 - w*s)/2, 10 + (ys[i]-minY)*s + ((h-20) - hh*s)/2]);
  const d = P.map((p,i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return `<svg class="track" viewBox="0 0 320 ${h}" role="img" aria-label="Trag šetnje"><path d="${d}" fill="none" stroke="var(--coral)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="6" fill="var(--leaf)"/><circle cx="${P[P.length-1][0]}" cy="${P[P.length-1][1]}" r="6" fill="var(--ink)"/></svg>`;
}

export async function startWalk() {
  import("../reg.js").then(m => m.useFeat("setnja")).catch(() => {});
  if (W) return;
  const d = dog();
  W = {id: uid("walk-"), dog: d.id, start: Date.now(), resumed: Date.now(), acc: 0, paused: false, pts: [], dist: 0, quick: {}, media: [], sniffs: 0, gps: "start"};
  persist(); beginTracking(); if (location.hash === "#setnja") window.APP.render(); else location.hash = "#setnja";
}
function beginTracking() {
  if (!W) return;
  if ("geolocation" in navigator) {
    watch = navigator.geolocation.watchPosition(p => {
      if (!W || W.paused) return;
      W.gps = "ok";
      const c = p.coords; if (c.accuracy > 35) return;
      const pt = [+c.latitude.toFixed(6), +c.longitude.toFixed(6), Date.now()];
      const last = W.pts[W.pts.length-1];
      if (!last) { W.pts.push(pt); persist(); return; }
      const dd = hav(last, pt); if (dd < 5) return;
      if (dd / Math.max(1, (pt[2]-last[2])/1000) > 8) return; /* brže od 8 m/s: šum GPS-a */
      W.dist += dd; W.pts.push(pt); persist(); upd();
    }, err => { if (W) { W.gps = err.code === 1 ? "denied" : "err"; persist(); upd(); } }, {enableHighAccuracy:true, maximumAge:3000, timeout:20000});
  } else W.gps = "none";
  wakeLock(); clearInterval(tick); tick = setInterval(upd, 1000);
}
async function wakeLock() { try { if ("wakeLock" in navigator) { wake = await navigator.wakeLock.request("screen"); } } catch (e) {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && W && !W.paused) wakeLock(); });
function stopTracking() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; clearInterval(tick); try { wake && wake.release(); } catch (e) {} wake = null; }
function upd() {
  if (!W) return;
  const t = $("#wTime"), k = $("#wDist"), g = $("#wGps"), tr = $("#wTrack");
  if (t) t.textContent = fmtDur(elapsed());
  if (k) k.textContent = fmtKm(W.dist);
  if (g) g.textContent = {start:"Tražim GPS signal…", ok:"GPS aktivan", denied:"GPS nije dopušten: dopusti lokaciju u postavkama preglednika", err:"GPS signal slab", none:"Uređaj nema GPS"}[W.gps] || "";
  if (tr && W.pts.length % 3 === 0) tr.innerHTML = trackSVG(W.pts, 150);
}
export function resumeIfActive() { if (W && watch === null) beginTracking(); }

export function vSetnja() {
  const d = dog();
  if (W) {
    const wd = get(W.dog) || d, skills = walkSkills(wd);
    return `<section class="band"><div class="wrap" style="padding-block:18px">
      <div class="row wrapr"><h1 style="font-size:32px">Šetnja u tijeku</h1><span class="sp tag">${esc((person()||{}).name||"")}</span></div>
      <div class="stats" style="margin-top:12px"><div class="stat"><b id="wTime">${fmtDur(elapsed())}</b><span class="small">vrijeme</span></div><div class="stat"><b id="wDist">${fmtKm(W.dist)}</b><span class="small">udaljenost</span></div><div class="stat"><b>${W.sniffs}</b><span class="small">njuškalica</span></div></div>
      <p class="small" id="wGps" style="margin:6px 0 0"></p>
      <div id="wTrack" style="margin-top:10px">${trackSVG(W.pts, 150)}</div>
      <div class="row wrapr" style="margin-top:12px"><button class="btn ink" id="wPause">${W.paused ? ic("play") + "Nastavi" : ic("pause") + "Pauza"}</button>${attachBtn("walk", "Foto / video")}<button class="btn ghost" id="wSniff">${ic("paw")}Idi njuškaj (+1)</button><a class="btn ghost" href="#pucnjava">${ic("speaker")}${L("Pucnjava", "Bangs")}</a><button class="btn" id="wEnd">${ic("check")}Završi šetnju</button></div>
      ${W.media.length ? `<div style="margin-top:10px">${mediaThumbs(W.media)}</div>` : ""}
    </div></section>
    <section class="sec"><div class="wrap"><h2>Trening na šetnji</h2><p class="small mute">Prijedlozi za ovu šetnju, prema tvojoj razini. Nakon svakog pokušaja dodirni ✓ ili ✗. Sve se sprema kad završiš šetnju.</p>
    <div class="grid3" style="margin-top:12px">${skills.map(s => { const x = st(s.id, S.me, W.dog), qk = W.quick[s.id] || {ok:0, n:0}; const L = s.levels[x.done ? s.levels.length-1 : x.lvl];
      return `<div class="card w"><div class="row"><b>${esc(s.name)}</b><button class="iconbtn sp" data-skill="${s.id}" aria-label="Upute">${ic("help")}</button></div><p class="small mute">Razina ${x.lvl+1}: ${esc(L.t)}</p><p class="small">${esc(L.s[0])}</p>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-wq="${s.id}" data-v="1">${ic("check")}</button><button class="btn ghost sm" data-wq="${s.id}" data-v="0">${ic("x")}</button><span class="sp"><b>${qk.ok}</b>/${qk.n}</span></div></div>`; }).join("")}</div>
    <div class="card" style="margin-top:14px"><b>Savjet</b><p class="small">Izmjenjuj kratke dionice treninga (1–2 minute) i slobodno njuškanje. „Idi njuškaj!” je nagrada za labavi povodac i odličan odmor za mozak.</p></div>
    </div></section>`;
  }
  const walks = list("walk", r => r.dog === d.id).sort((a,b) => b.start - a.start);
  const wk = walks.filter(w => w.start > Date.now() - 7*DAY), km = wk.reduce((a,w) => a + (w.dist||0), 0);
  const ppl = Object.fromEntries(people().map(p => [p.id, p]));
  return `<section class="band"><div class="wrap" style="padding-block:24px">
    <h1>Šetnja</h1><p>GPS bilježi trajanje i udaljenost, a aplikacija tijekom šetnje predlaže kratke treninge. Dodaj fotografije i video.</p>
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="wStart" style="min-height:56px;font-size:18px">${ic("walk")}Kreni u šetnju</button>
    <label class="btn ghost">${ic("dl")}${L("Uvezi sa sata (GPX, TCX, FIT)", "Import from a watch (GPX, TCX, FIT)")}<input type="file" accept=".gpx,.tcx,.fit,.zip,application/gpx+xml,application/xml,text/xml,application/zip" id="wImport" multiple hidden></label><button class="btn ghost" id="wManual">${ic("plus")}Upiši ručno</button><a class="btn ghost" href="#mjesta">${ic("map")}${L("Gdje prošetati?", "Where to walk?")}</a></div>
    <p class="small" style="margin-top:10px">Ovaj tjedan: <b>${wk.length}</b> ${plural(wk.length,"šetnja","šetnje","šetnji")}, <b>${fmtKm(km)}</b>.</p>
  </div></section>
  <section class="sec"><div class="wrap"><h2 style="margin-bottom:10px">Povijest</h2>
  ${walks.length ? `<div class="list">${walks.slice(0, 60).map(w => `<button data-walk="${w.id}"><span class="dot" style="background:${esc((ppl[w.by]||{}).color||"#888")}"></span><span>${dHR(w.start)} ${hm(w.start)}<br><span class="small mute">${fmtDur(w.dur||0)} · ${fmtKm(w.dist||0)}${w.trainings && w.trainings.length ? " · " + w.trainings.reduce((a,t) => a + t.n, 0) + " pokušaja treninga" : ""}${w.media && w.media.length ? " · " + w.media.length + " " + plural(w.media.length,"prilog","priloga","priloga") : ""}${w.source === "garmin" ? " · Garmin" : ""} · ${esc((ppl[w.by]||{}).name||"")}</span></span>${ic("next","sp")}</button>`).join("")}</div>` : `<p class="mute">Još nema šetnji.</p>`}
  ${garminCard()}
  </div></section>`;
}
export function walkEvents(t, ds) {
  if (ds.wq && W) { const q = W.quick[ds.wq] || {ok:0, n:0}; q.n++; if (ds.v === "1") q.ok++; W.quick[ds.wq] = q; persist(); return true; }
  if (ds.walk) { openWalk(ds.walk); return false; }
  return false;
}
export function walkAttach(ids) { if (!W) return; W.media.push(...ids); persist(); }
export function bindWalk() {
  if ($("#wStart")) $("#wStart").onclick = startWalk;
  if ($("#wPause")) $("#wPause").onclick = () => { if (W.paused) { W.paused = false; W.resumed = Date.now(); } else { W.acc += Date.now() - W.resumed; W.paused = true; } persist(); window.APP.render(); };
  if ($("#wSniff")) $("#wSniff").onclick = () => { W.sniffs++; persist(); save({c:"act", dog: W.dog, at: Date.now(), t:"sniff"}); };
  if ($("#wEnd")) $("#wEnd").onclick = endWalk;
  if ($("#wImport")) $("#wImport").onchange = e => importTracks([...e.target.files]);
  if ($("#gmOpen")) $("#gmOpen").onclick = garminSheet;
  if ($("#gmNow")) $("#gmNow").onclick = () => garminSync(true);
  if ($("#gmSteps")) $("#gmSteps").onclick = () => stepsSheet();
  if ($("#wManual")) $("#wManual").onclick = manualWalk;
  upd();
}
function simplify(pts) { if (pts.length <= 400) return pts; const k = Math.ceil(pts.length / 400); return pts.filter((p,i) => i % k === 0 || i === pts.length - 1); }
async function endWalk() {
  if (!W) return;
  if (!W.paused) W.acc += Date.now() - W.resumed;
  stopTracking();
  const d = get(W.dog) || dog(), trainings = Object.entries(W.quick).filter(([,v]) => v.n).map(([sk, v]) => ({sk, ok: v.ok, n: v.n}));
  const rec = save({id: W.id, c:"walk", dog: d.id, start: W.start, end: Date.now(), dur: Math.round(W.acc/1000), dist: Math.round(W.dist), track: simplify(W.pts).map(p => [p[0], p[1]]), media: W.media, trainings, sniffs: W.sniffs, source: "gps"});
  /* Rezultati treninga u šetnji: pas šetnje (ne trenutni pas), ista provjera kriterija kao u sesiji, pravo trajanje. */
  trainings.forEach(t => applyWalkTraining(t.sk, t.ok, t.n, d.id, rec.id, rec.end, rec.dur));
  W = null; persist();
  autoShare("walk", walkText(rec), rec.media);
  openWalk(rec.id, true);
}
export function walkText(w) {
  const d = get(w.dog) || dog(), p = get(w.by);
  return `🐕 ${d.name} · ${t("šetnja")} ${dHR(w.start)}\n⏱ ${fmtDur(w.dur||0)} · 📍 ${fmtKm(w.dist||0)}${w.trainings && w.trainings.length ? "\n🎯 " + w.trainings.map(t => `${SK[t.sk] ? SK[t.sk].name : t.sk} ${t.ok}/${t.n}`).join(", ") : ""}${p ? "\n👤 " + p.name : ""}`;
}
export function openWalk(id, fresh) {
  const w = get(id); if (!w) return;
  openSheet(fresh ? "Šetnja spremljena" : "Šetnja", `<div class="stats"><div class="stat card"><b>${fmtDur(w.dur||0)}</b><span class="small mute">trajanje</span></div><div class="stat card"><b>${fmtKm(w.dist||0)}</b><span class="small mute">udaljenost</span></div><div class="stat card"><b>${w.dur && w.dist ? ((w.dur/60)/(w.dist/1000)).toFixed(1).replace(".",",") : "–"}</b><span class="small mute">min/km</span></div></div>
   <div class="card" style="margin-top:12px">${trackSVG(w.track, 200)}</div>
   ${w.trainings && w.trainings.length ? `<h3 style="margin-top:14px">Trening na šetnji</h3><ul>${w.trainings.map(t => `<li>${esc(SK[t.sk] ? SK[t.sk].name : t.sk)}: ${t.ok}/${t.n}</li>`).join("")}</ul>` : ""}
   ${w.media && w.media.length ? `<h3 style="margin-top:14px">Fotografije i video</h3>${mediaThumbs(w.media)}` : ""}
   <label class="f" for="wNote">Bilješka</label><textarea id="wNote" placeholder="Kako je prošlo? Susreti, reakcije, vrijeme…">${esc(w.note||"")}</textarea>
   <div class="row wrapr" style="margin-top:12px">${attachBtn("walkrec:" + w.id, "Dodaj foto / video")}<button class="btn ghost" id="wSave">Spremi bilješku</button><button class="btn ghost" id="wWa">${ic("send")}WhatsApp / dijeli</button>${tgReady() ? `<button class="btn ghost" id="wTg">${ic("send")}Telegram</button>` : ""}<button class="btn ghost" id="wDel">${ic("trash")}Obriši</button></div>`);
  $("#wSave").onclick = () => { save(Object.assign({}, get(id), {note: $("#wNote").value})); toast("check", "Spremljeno"); };
  $("#wWa").onclick = () => sysShare(walkText(get(id)) + (get(id).note ? "\n" + get(id).note : ""), get(id).media).catch(() => {});
  if ($("#wTg")) $("#wTg").onclick = () => tgSend(walkText(get(id)), get(id).media).then(() => toast("check","Poslano u Telegram"), e => toast("alert", e.message));
  $("#wDel").onclick = () => { save(Object.assign({}, get(id), {x:true})); closeSheet(); };
}
function manualWalk() {
  openSheet("Upiši šetnju", `<form id="mw"><div class="two"><div><label class="f" for="mwD">Datum</label><input type="date" id="mwD" value="${new Date().toISOString().slice(0,10)}"></div><div><label class="f" for="mwT">Početak</label><input type="time" id="mwT" value="${hm(Date.now() - 3600e3)}"></div></div>
   <div class="two"><div><label class="f" for="mwM">Trajanje (min)</label><input type="number" inputmode="numeric" id="mwM" value="30" min="1"></div><div><label class="f" for="mwK">Udaljenost (km)</label><input type="number" inputmode="decimal" step="0.1" id="mwK" value="2"></div></div>
   <button class="btn" type="submit" style="margin-top:16px">Spremi</button></form>`);
  $("#mw").onsubmit = e => { e.preventDefault(); const start = new Date($("#mwD").value + "T" + $("#mwT").value).getTime(), dur = +$("#mwM").value * 60;
    const r = save({c:"walk", dog: dog().id, start, end: start + dur*1000, dur, dist: Math.round(parseFloat(String($("#mwK").value).replace(",", ".")) * 1000) || 0, track: [], media: [], trainings: [], source: "manual"}); openWalk(r.id, true); };
}
async function importTracks(files) {
  if (!files.length) return; let n = 0, lastId = null, fail = "";
  for (const file of files) {
    try {
      const tr = await parseTrack(file.name, await file.arrayBuffer());
      if (tr.pts.length < 2) throw new Error(L("u datoteci nema GPS točaka", "the file has no GPS points"));
      const start = tr.start || Date.now();
      if (list("walk").some(w => w.dog === dog().id && Math.abs((w.start || 0) - start) < 3 * 60e3)) continue;   // već postoji
      const r = save({c:"walk", dog: dog().id, start, end: tr.end || start, dur: tr.dur || 0, dist: Math.round(tr.dist), track: thin(tr.pts).map(p => [p[0], p[1]]), media: [], trainings: [], source: tr.kind});
      n++; lastId = r.id;
    } catch (e) { fail = file.name + ": " + e.message; }
  }
  if (fail && !n) { toast("alert", L("Uvoz nije uspio: ", "Import failed: ") + fail); return; }
  toast("check", n === 1 ? L("Šetnja uvezena", "Walk imported") : L(`Uvezeno šetnji: ${n}`, `Walks imported: ${n}`));
  if (n === 1 && files.length === 1) openWalk(lastId, true); else window.APP.render();
}

/* Garmin sat: povezivanje osobnim API ključem i automatski uvoz (public/js/garmin.js) */
const gmErr = c => ({key: L("Ključ nije ispravan, istekao je ili je obrisan. Napravi novi i zalijepi ga.", "The key is invalid, expired or deleted. Create a new one and paste it."),
  rate: L("Garmin je privremeno ograničio zahtjeve. Pokušat ću ponovno kasnije.", "Garmin is temporarily limiting requests. I’ll try again later."),
  format: L("To ne izgleda kao Garminov ključ. Kopiraj cijeli ključ.", "That doesn’t look like a Garmin key. Copy the whole key."),
  steps: L("Garmin s ovim ključem ne daje korake po satima. Pokreni Hodanje na satu ili šetnju dodaj ručno.", "Garmin doesn’t share hourly steps with this key. Start a Walk on the watch or add the walk manually."),
  net: L("Garmin trenutno ne odgovara. Pokušat ću ponovno kasnije.", "Garmin isn’t responding right now. I’ll try again later.")})[c] || c;
function garminCard() {
  const c = GM.cfg();
  return `<div class="card w" style="margin-top:18px" id="gmCard"><h3>${ic("walk")} Garmin</h3>${c && c.key
    ? `<p class="small">${L("Povezano. Šetnje sa sata same stižu kad otvoriš aplikaciju.", "Connected. Walks from your watch arrive on their own when you open the app.")}${c.last ? ` ${L("Zadnja provjera", "Last check")}: ${dHR(c.last)} ${hm(c.last)}.` : ""}</p>${c.err ? `<p class="small" style="color:var(--coral);font-weight:700">${ic("alert")} ${esc(gmErr(c.err))}</p>` : ""}
       <div class="row wrapr"><button class="btn sm" id="gmNow">${ic("sync")}${L("Uvezi sada", "Import now")}</button><button class="btn ghost sm" id="gmOpen">${ic("gear")}${L("Postavke", "Settings")}</button></div>`
    : `<p class="small">${L("Poveži Garmin jednom i šetnje snimljene na satu (Hodanje, Planinarenje) same stižu u aplikaciju, s trasom. Besplatno, bez dodatne aplikacije.", "Connect Garmin once and walks recorded on your watch (Walk, Hike) arrive in the app on their own, with the route. Free, no extra app.")}</p>
       <button class="btn sm" id="gmOpen">${ic("plus")}${L("Poveži Garmin", "Connect Garmin")}</button>`}
   <p class="small mute" style="margin-top:8px">${L("Drugi satovi (Apple, Samsung, Polar, Suunto…): izvezi aktivnost kao GPX, TCX ili FIT i uvezi je gore.", "Other watches (Apple, Samsung, Polar, Suunto…): export the activity as GPX, TCX or FIT and import it above.")}</p></div>`;
}
/* ---------- šetnja iz koraka (Garmin, bez pokrenute aktivnosti) ---------- */
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const atTime = (date, hhmm) => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); const d = new Date(date + "T00:00:00"); d.setHours(h || 0, m || 0, 0, 0); return d.getTime(); };
const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
function stepsSheet(date) {
  date = date || ymd(Date.now());
  openSheet(L("Šetnja iz koraka", "Walk from steps"), `<p class="small">${L("Garmin broji korake cijeli dan. Odaberi dan, a aplikacija predloži kad si hodao. Dodaj šetnju jednim dodirom ili upiši vrijeme sam.", "Garmin counts steps all day. Pick a day and the app suggests when you were walking. Add a walk with one tap or enter the time yourself.")}</p>
   <label class="f" for="gsDate">${L("Dan", "Day")}</label><input type="date" id="gsDate" value="${date}" max="${ymd(Date.now())}">
   <div id="gsBody" style="margin-top:12px"><p class="small mute">${L("Učitavam korake s Garmina…", "Loading steps from Garmin…")}</p></div>`);
  $("#gsDate").onchange = e => stepsSheet(e.target.value);
  loadSteps(date);
}
async function loadSteps(date) {
  const box = $("#gsBody"); let d;
  try { d = await GM.stepsDay(date); }
  catch (e) { if (box) box.innerHTML = `<p class="small" style="color:var(--coral);font-weight:700">${ic("alert")} ${esc(gmErr(e.code || "net"))}</p>`; return; }
  if (!$("#gsBody") || $("#gsDate").value !== date) return;
  const b = d.buckets.filter(r => ymd(r.t) === date), max = Math.max(500, ...b.map(r => r.steps));
  const spans = GM.walkSpans(b), km = n => fmtKm(n * d.stride);
  const taken = (a, z) => list("walk").some(w => !w.x && w.start < z && (w.end || w.start) > a);
  const first = b.find(r => r.steps > 0), last = [...b].reverse().find(r => r.steps > 0);
  $("#gsBody").innerHTML = b.length ? `
    <div class="gsbars" aria-hidden="true" style="display:flex;align-items:flex-end;gap:1px;height:64px;margin:4px 0 2px">${b.map(r => `<i title="${hhmm(r.t)} · ${r.steps}" style="flex:1;background:${r.steps >= 350 ? "var(--coral)" : "var(--line)"};height:${Math.max(2, Math.round(r.steps / max * 64))}px;border-radius:2px"></i>`).join("")}</div>
    <p class="small mute">${L(`Ukupno ${d.total} koraka`, `${d.total} steps in total`)}</p>
    <p class="f" style="margin-top:10px">${L("Prijedlozi", "Suggestions")}</p>
    ${spans.length ? spans.map((x, i) => `<div class="row" style="justify-content:space-between;gap:8px;margin:6px 0"><span><b>${hhmm(x.start)}–${hhmm(x.end)}</b> · ${x.steps} ${L("koraka", "steps")} · ~${km(x.steps)}</span>${taken(x.start, x.end) ? `<span class="small mute">${L("već dodano", "already added")}</span>` : `<button class="btn sm" data-gsadd="${i}">${ic("plus")}${L("Dodaj", "Add")}</button>`}</div>`).join("")
      : `<p class="small mute">${L("Nema dužeg hodanja tog dana. Upiši vrijeme ispod.", "No longer walking that day. Enter the time below.")}</p>`}
    <p class="f" style="margin-top:12px">${L("Ili upiši vrijeme šetnje", "Or enter the walk time")}</p>
    <div class="row wrapr"><label class="small">${L("od", "from")} <input type="time" id="gsFrom" value="${first ? hhmm(first.t) : "08:00"}"></label><label class="small">${L("do", "to")} <input type="time" id="gsTo" value="${last ? hhmm(last.end) : "09:00"}"></label><button class="btn ghost sm" id="gsAdd">${ic("plus")}${L("Dodaj šetnju", "Add walk")}</button></div>
    <p class="small mute" id="gsPrev"></p>` : `<p class="small mute">${L("Za taj dan Garmin nema koraka (sat možda još nije sinkroniziran s mobitelom).", "Garmin has no steps for that day (the watch may not have synced with the phone yet).")}</p>`;
  const add = (a, z, n) => {
    if (!(z > a)) { toast("alert", L("Kraj mora biti nakon početka.", "The end must be after the start.")); return; }
    if (taken(a, z)) { toast("alert", L("U to vrijeme već postoji šetnja.", "There’s already a walk at that time.")); return; }
    if (n < 100) { toast("alert", L("U to vrijeme gotovo nema koraka.", "There are almost no steps in that time.")); return; }
    const c = GM.cfg() || {}, target = get(c.dog) && !get(c.dog).x ? c.dog : (dog() && dog().id);
    save({c: "walk", dog: target, start: a, end: z, dur: Math.round((z - a) / 1000), dist: Math.round(n * d.stride), steps: n, track: [], media: [], trainings: [], source: "garmin-steps", by: S.me});
    toast("check", L(`Šetnja dodana: ${n} koraka, ~${km(n)}`, `Walk added: ${n} steps, ~${km(n)}`)); loadSteps(date); window.APP.render();
  };
  document.querySelectorAll("[data-gsadd]").forEach(bt => bt.onclick = () => { const x = spans[+bt.dataset.gsadd]; add(x.start, x.end, x.steps); });
  const prev = () => { if (!$("#gsFrom")) return; const a = atTime(date, $("#gsFrom").value), z = atTime(date, $("#gsTo").value), n = GM.stepsIn(b, a, z); $("#gsPrev").textContent = z > a ? L(`${n} koraka · ~${km(n)}`, `${n} steps · ~${km(n)}`) : ""; return {a, z, n}; };
  if ($("#gsAdd")) { $("#gsFrom").oninput = $("#gsTo").oninput = prev; prev(); $("#gsAdd").onclick = () => { const r = prev(); add(r.a, r.z, r.n); }; }
}
/* zašto nema novih šetnji: sat iz samih koraka ne pravi aktivnost, ili je zadnja aktivnost druge vrste */
function gmNone(a) {
  const dt = t => `${dHR(t)} ${hm(t)}`;
  const today = a && new Date(a.t).toDateString() === new Date().toDateString();
  if (!a || !today && Date.now() - a.t > 86400e3)
    return L(`Danas na Garminu nema snimljene aktivnosti${a ? ` (zadnja: ${dt(a.t)})` : ""}. Koraci se ne uvoze kao šetnja: sljedeći put na satu pokreni Hodanje i na kraju ga spremi.`,
      `No activity recorded on Garmin today${a ? ` (last: ${dt(a.t)})` : ""}. Steps alone aren’t imported as a walk: next time start a Walk on the watch and save it at the end.`);
  if (!a.wanted) return L(`Zadnja aktivnost na Garminu (${dt(a.t)}, vrsta „${a.type}”) nije označena za uvoz. Uključi je u Postavkama ispod.`,
      `The last Garmin activity (${dt(a.t)}, type “${a.type}”) isn’t selected for import. Turn it on in Settings below.`);
  return L(`Nema novih šetnji. Zadnja na Garminu (${dt(a.t)}) je već uvezena.`, `No new walks. The last one on Garmin (${dt(a.t)}) is already imported.`);
}
export async function garminSync(force) {
  try { const r = await GM.sync({force}); if (r.n) toast("check", L(`S Garmina uvezeno šetnji: ${r.n}`, `Walks imported from Garmin: ${r.n}`)); else if (force) toast("check", gmNone(r.latest), 8000);
    if (r.n || force) window.APP.render(); }
  catch (e) { if (force) toast("alert", gmErr(e.code || "net")); if (location.hash === "#setnja") window.APP.render(); }
}
function garminSheet() {
  const c = GM.cfg() || {}, ds = list("dog").filter(d => !d.x), types = c.types || ["walk", "hike"];
  const tc = (k, lbl) => `<label class="chk"><input type="checkbox" data-gmt="${k}" ${types.includes(k) ? "checked" : ""}><span>${lbl}</span></label>`;
  openSheet("Garmin", `${c.key ? "" : `<ol class="steps">
     <li>${L("Otvori Garmin Connect u pregledniku i prijavi se računom koji koristiš na satu.", "Open Garmin Connect in your browser and sign in with the account you use on your watch.")}<br><a class="btn ghost sm" href="${GM.KEY_URL}" target="_blank" rel="noopener" style="margin-top:6px">${ic("ext")}${L("Otvori stranicu za ključ", "Open the key page")}</a></li>
     <li>${L("Stisni <b>Create Key</b>, prihvati uvjete, za trajanje odaberi <b>1 godinu</b> i stisni <b>Create</b>.", "Tap <b>Create Key</b>, accept the terms, choose <b>1 year</b> as the duration and tap <b>Create</b>.")}</li>
     <li>${L("Kopiraj ključ (Garmin ga prikaže samo jednom) i zalijepi ga ovdje.", "Copy the key (Garmin shows it only once) and paste it here.")}</li></ol>
   <label class="f" for="gmKey">${L("Garminov ključ", "Garmin key")}</label><input type="password" id="gmKey" autocomplete="off" spellcheck="false" placeholder="${L("zalijepi ključ", "paste the key")}">`}
   <p class="f" style="margin-top:12px">${L("Što uvoziti", "What to import")}</p><div class="row wrapr">${tc("walk", L("Hodanje", "Walk"))}${tc("hike", L("Planinarenje", "Hike"))}${tc("run", L("Trčanje", "Run"))}${tc("other", L("Ostalo / šetnja psa", "Other / dog walk"))}</div>
   ${ds.length > 1 ? `<label class="f" for="gmDog">${L("Šetnje dodaj psu", "Add walks to")}</label><select id="gmDog">${ds.map(d => `<option value="${d.id}" ${(c.dog || (dog() && dog().id)) === d.id ? "selected" : ""} translate="no">${esc(d.name)}</option>`).join("")}</select>` : ""}
   <p class="small mute" style="margin-top:10px">${L("Ključ ostaje samo na ovom uređaju. Uvoze se šetnje iz zadnja dva tjedna i sve nove. Garmin ti tjedan dana prije isteka ključa pošalje e-mail: tada napravi novi i zalijepi ga ovdje.", "The key stays only on this device. Walks from the last two weeks and all new ones are imported. Garmin emails you a week before the key expires: then create a new one and paste it here.")}</p>
   <div id="gmMsg"></div>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" id="gmSave">${ic("check")}${c.key ? L("Spremi", "Save") : L("Poveži", "Connect")}</button>${c.key ? `<button class="btn ghost" id="gmOff">${L("Odspoji", "Disconnect")}</button>` : ""}</div>`);
  const opts = () => ({types: [...document.querySelectorAll("[data-gmt]:checked")].map(x => x.dataset.gmt), dog: $("#gmDog") ? $("#gmDog").value : (dog() && dog().id)});
  $("#gmSave").onclick = async () => {
    const o = opts(); if (!o.types.length) { $("#gmMsg").innerHTML = `<p class="small" style="color:var(--coral)">${L("Odaberi barem jednu vrstu aktivnosti.", "Choose at least one activity type.")}</p>`; return; }
    if (c.key) { GM.setOpts(o); closeSheet(); garminSync(true); return; }
    $("#gmSave").disabled = true; $("#gmMsg").innerHTML = `<p class="small mute">${L("Povezujem…", "Connecting…")}</p>`;
    try { const r = await GM.connect($("#gmKey").value, o); closeSheet(); toast("check", L(`Garmin povezan. Spremnih šetnji: ${r.found}`, `Garmin connected. Walks ready: ${r.found}`)); garminSync(true); }
    catch (e) { $("#gmSave").disabled = false; $("#gmMsg").innerHTML = `<p class="small" style="color:var(--coral);font-weight:700">${ic("alert")} ${esc(gmErr(e.code || "net"))}</p>`; }
  };
  if ($("#gmOff")) $("#gmOff").onclick = () => { GM.disconnect(); closeSheet(); toast("check", L("Garmin odspojen. Ključ možeš obrisati i na Garmin Connectu.", "Garmin disconnected. You can also delete the key on Garmin Connect.")); window.APP.render(); };
}
