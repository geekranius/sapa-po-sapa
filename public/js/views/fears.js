/* Strahovi i fobije (#strahovi): 29 vodiča s 3D koracima, prva pomoć, plan po razinama s praćenjem, zvukovi za vježbu, crteži i videi.
   Sadržaj: ../data-fear.js · 3D upute: ../stage-fear.js · rekviziti i efekti: ../fear-fx.js · crteži: ../fear-art.js · pravila razina: ../fear-core.js.
   Zapisi: fear {dog, f, r | set, at, by}. Sve ostaje na uređaju i u Driveu. */
import { $, esc, D, FG, CG, SK, S, dog, list, get, save, remove, dHR, plural } from "../core.js";
import { L, isEn } from "../i18n.js";
import { ic, toast, openSheet, dogPic } from "../ui.js";
import { prep, search } from "../search-core.js";
import { skillAnim, storyHTML, bindStory, vidCards, ytSearch } from "./train.js";
import { favWrap } from "../favs.js";
import { fearArt } from "../fear-art.js";
import { NEED, progress } from "../fear-core.js";
import * as A from "../fear-sounds.js";

const F = {q: "", area: ""};
const recsOf = (f, d) => list("fear", r => r.dog === d.id && r.f === f.id);
export const fearState = (f, d = dog()) => progress(recsOf(f, d), f.lv.length);
const areaName = id => (D.fearAreas.find(a => a.id === id) || {}).name || "";
const lvTxt = (s, f) => s.done ? L("Svladano", "Mastered") : L("Razina ", "Level ") + (s.lv + 1) + L(" od ", " of ") + f.lv.length;
export const fearText = f => [f.why, f.gear, ...f.a.map(x => x[4]), ...f.now, ...f.lv, ...f.set, ...f.no, ...f.vet, ...f.tips].join(" ");

/* ---------- popis ---------- */
let index = null;
const find = q => { index ||= D.fears.map(f => prep({f, title: f.name, tags: f.tags + " " + f.en, sub: areaName(f.area), body: fearText(f)})); return search(index, q).hits.map(h => h.it.f); };
export function fearCard(f) {
  const n = recsOf(f, dog()).length, s = n ? fearState(f) : null;
  return favWrap("fear:" + f.id, `<button class="skill" data-fear="${f.id}">${dogPic({pose: f.pose, label: f.name, skill: f.id})}<span class="row wrapr">${s ? `<span class="tag ${s.done ? "g" : "c"}">${lvTxt(s, f)}</span>` : `<span class="small mute">${f.lv.length} ${isEn ? "levels" : plural(f.lv.length, "razina", "razine", "razina")}</span>`}</span><b>${esc(f.name)}</b></button>`);
}
function resHTML() {
  if (F.q.trim()) { const r = find(F.q); return r.length ? `<div class="grid3">${r.map(fearCard).join("")}</div>` : `<p class="mute">${L("Nema vodiča za taj pojam. Prva pomoć i osnovni plan vrijede za svaki strah.", "No guide for that. The first aid guide and the basic plan work for any fear.")}</p><button class="btn ghost" data-gsearch="${esc(F.q)}">${ic("search")}${L("Pretraži sve", "Search everything")}</button>`; }
  return D.fearAreas.filter(a => !F.area || a.id === F.area).map(a => `<h2 style="margin-top:22px">${esc(a.name)}</h2><div class="grid3" style="margin-top:10px">${D.fears.filter(f => f.area === a.id).map(fearCard).join("")}</div>`).join("");
}
function planHTML() {
  const d = dog(), on = D.fears.map(f => ({f, r: recsOf(f, d)})).filter(x => x.r.length).map(x => ({f: x.f, s: fearState(x.f, d)})).sort((a, b) => a.s.done - b.s.done || b.s.last - a.s.last);
  return `<div class="card w" id="fPlan"><h2>${L("Radimo na tome: ", "Working on it: ")}${esc(d.name)}</h2>${on.length ? on.map(({f, s}) => `<button class="frow" data-fear="${f.id}"><span><b>${esc(f.name)}</b><br><span class="small mute">${lvTxt(s, f)}${s.done ? "" : " · " + esc(f.lv[s.lv])}</span></span>${bar(s, f)}</button>`).join("")
    : `<p class="small mute">${L("Otvori strah, odradi prvu razinu i zabilježi kako je prošlo. Ovdje ćeš vidjeti dokle ste stigli.", "Open a fear, do the first level and note how it went. You’ll see how far you’ve got here.")}</p>`}</div>`;
}
const bar = (s, f) => `<span class="fbar" aria-hidden="true">${f.lv.map((_, i) => `<i class="${s.done || i < s.lv ? "d" : i === s.lv ? "n" : ""}"></i>`).join("")}</span>`;
export function vStrahovi() {
  return `<section class="sec"><div class="wrap"><h1>${L("Strahovi i fobije", "Fears and phobias")}</h1><p class="mute">${L("Od petardi i kupanja do samoće i vožnje. Mali koraci, tempo određuje pas.", "From fireworks and baths to being alone and car rides. Small steps, at your dog’s pace.")}</p>
   <div class="search tsearch" style="margin-top:12px">${ic("search")}<input id="fq" type="search" enterkeyhint="search" autocomplete="off" value="${esc(F.q)}" placeholder="${L("npr. petarde, voda, usisavač, djeca", "e.g. fireworks, water, vacuum, children")}" aria-label="${L("Pretraži strahove", "Search fears")}"></div>
   <div class="grid2" style="margin-top:14px" id="fTop" ${F.q.trim() ? "hidden" : ""}><div class="card w" id="fNow"><h2>${L("Pas se upravo boji?", "Is your dog scared right now?")}</h2><p class="small">${L("Prvo mu pomozi, vježba dolazi poslije. Tješenje ne pojačava strah.", "Help them first, training comes later. Comforting doesn’t reinforce fear.")}</p><div class="row wrapr" style="margin-top:10px"><button class="btn" data-fear="fsada">${ic("heart")}${L("Prva pomoć", "First aid")}</button><button class="btn ghost" data-fear="fplan">${ic("train")}${L("Kako vježba radi", "How training works")}</button></div></div>${planHTML()}</div>
   <div class="chips catrow" style="margin-top:18px" id="fAreas" ${F.q.trim() ? "hidden" : ""}><button class="chip" data-farea="*" aria-pressed="${!F.area}">${L("Sve", "All")}</button>${D.fearAreas.map(a => `<button class="chip" data-farea="${a.id}" aria-pressed="${F.area === a.id}">${esc(a.name)}</button>`).join("")}</div>
   <div id="fRes" aria-live="polite">${resHTML()}</div>
   <p class="small mute" style="margin-top:20px">${L("Vodiči su opće upute prema veterinarskim izvorima. Kod panike, ugriza ili naglog straha u odraslog psa prvo se javi veterinaru, a po potrebi i stručnjaku za ponašanje.", "The guides are general advice based on veterinary sources. For panic, biting or sudden fear in an adult dog, see your vet first and a behaviour specialist if needed.")}</p></div></section>`;
}
const refresh = () => { const r = $("#fRes"); if (r) { r.innerHTML = resHTML(); window.initRigs && window.initRigs(r); } };
export function fearTabs(a) { F.area = a === "*" ? "" : a; document.querySelectorAll("[data-farea]").forEach(b => b.setAttribute("aria-pressed", b.dataset.farea === (F.area || "*"))); refresh(); }
export function setFQ(q) { F.q = q; for (const s of ["#fTop", "#fAreas"]) if ($(s)) $(s).hidden = !!q.trim(); refresh(); }

/* ---------- vodič ---------- */
const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`, ol = a => `<ol>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
const RES = [["calm", "check", "Miran", "Calm"], ["tense", "alert", "Napet", "Tense"], ["panic", "x", "Panika", "Panic"]];
const soundHTML = f => !f.snd ? "" : `<div class="card" id="fSnd" style="margin-top:14px"><h3>${ic("speaker")} ${L("Zvuk za vježbu: ", "Practice sound: ")}${L(...A.KINDS[f.snd])}</h3><p class="small">${L("Prvo stišaj mobitel. Kreni tako da ga jedva čuješ: pas čuje puno bolje od tebe. Poslastice stižu dok zvuk svira, a prestanu kad stane.", "Turn your phone down first. Start so you can barely hear it: your dog hears far better than you. Treats come while the sound plays and stop when it stops.")}</p>
   <div class="row wrapr"><button class="btn" id="fsPlay" aria-pressed="false">${ic("play")}<span>${L("Pusti", "Play")}</span></button><label class="fvol">${L("Glasnoća", "Volume")} <output id="fsOut">${A.START}</output> %<input type="range" id="fsVol" min="1" max="100" value="${A.START}"></label></div>
   <p class="small mute">${L("Zvuk je izrađen računalno. Kad ga pas mirno sluša, nastavi s pravom snimkom.", "The sound is computer generated. Once your dog listens calmly, move on to a real recording.")}</p></div>`;
function levelsHTML(f, s) {
  return `<h3 style="margin-top:24px">${L("Plan po razinama", "Level by level")}</h3><p class="small mute">${L("Tri mirna puta zaredom vode na iduću razinu. Kod panike se vraćaš jednu natrag. Dodirni razinu ako želite krenuti od nje.", "Three calm goes in a row move you up a level. After panic you go back one. Tap a level to start from it.")}</p>
  <ol class="flv" id="fLv">${f.lv.map((x, i) => { const now = !s.done && i === s.lv; return `<li><button data-flv="${i}" class="${s.done || i < s.lv ? "d" : now ? "n" : ""}" ${now ? 'aria-current="step"' : ""}><b>${s.done || i < s.lv ? ic("check") : i + 1}</b><span>${esc(x)}${now ? `<br><span class="small">${L("Mirnih puta zaredom: ", "Calm goes in a row: ")}${s.run}/${NEED}</span>` : ""}</span></button></li>`; }).join("")}</ol>
  <div class="card" style="margin-top:12px"><b>${s.done ? L("Svladano! Ponovi povremeno i zabilježi", "Mastered! Repeat now and then and note it") : L("Kako je danas prošlo?", "How did it go today?")}</b><div class="fres" style="margin-top:10px">${RES.map(([k, i, hr, en]) => `<button class="btn ghost r-${k}" data-fres="${k}">${ic(i)}${L(hr, en)}</button>`).join("")}</div></div>`;
}
const MSG = {up: () => L("Bravo, sljedeća razina!", "Well done, next level!"), done: () => L("Strah svladan, bravo!", "Fear mastered, well done!"), down: () => L("Zabilježeno. Vrati se jednu razinu i napravi lakše.", "Logged. Go back one level and make it easier."), far: () => L("Zabilježeno. Povećaj razmak ili stišaj, pa probaj sutra.", "Logged. Add distance or turn it down, then try tomorrow."), stay: () => L("Zabilježeno. Ostani na ovoj razini i malo olakšaj.", "Logged. Stay on this level and make it a bit easier.")};
export function openFear(id, at) {
  const f = FG[id]; if (!f) return; A.stop(); const d = dog(), s = fearState(f, d), hist = recsOf(f, d).filter(r => r.r).sort((a, b) => b.at - a.at).slice(0, 8), care = CG[f.care], pr = f.prob && D.problems.find(p => p.id === f.prob);
  const links = [...f.skills.filter(k => SK[k]).map(k => [`data-skill="${k}"`, "train", SK[k].name]), ...(care ? [[`data-care="${care.id}"`, "drop", care.name]] : []), ...(pr ? [[`data-prob="${pr.id}"`, "help", pr.name]] : [])];
  openSheet(f.name, `<div class="run"><div>${skillAnim(f)}</div>
  <div><p>${esc(f.why)}</p><p class="small"><b>${L("Pripremi:", "Get ready:")}</b> ${esc(f.gear)}</p>
   <div class="card fnow" style="margin-top:12px"><h3>${ic("heart")} ${L("Ako se pas sada boji", "If your dog is scared now")}</h3>${ol(f.now)}</div></div></div>
  ${storyHTML(f)}
  ${f.viz2 ? fearArt(f.viz2) : ""}
  ${levelsHTML(f, s)}
  ${soundHTML(f)}
  <div class="grid2" style="margin-top:14px"><div class="card"><h3>${L("Priprema i okolina", "Preparation and surroundings")}</h3>${ul(f.set)}</div>${f.no.length ? `<div class="card"><h3>${ic("x", "bad")} ${L("Nemoj", "Don’t")}</h3>${ul(f.no)}</div>` : ""}</div>
  ${f.vet.length ? `<div class="alert" style="margin-top:14px">${ic("heart")}<div><b>${L("Potraži stručnu pomoć ako", "Get professional help if")}</b>${ul(f.vet)}</div></div>` : ""}
  ${f.tips.length ? `<div class="card" style="margin-top:14px"><h3>${L("Savjeti", "Tips")}</h3>${ul(f.tips)}</div>` : ""}
  ${links.length ? `<h3 style="margin-top:20px">${L("Povezano u aplikaciji", "Related in the app")}</h3><div class="list">${links.map(([a, i, n]) => `<button ${a}>${ic(i)}<span>${esc(n)}</span>${ic("next", "sp")}</button>`).join("")}</div>` : ""}
  <h3 style="margin-top:24px">${L("Videi", "Videos")}</h3>${(D.vid[id] || []).length ? `<div class="vids" style="margin-top:8px">${vidCards(D.vid[id])}</div>` : ""}
  <div class="row wrapr" style="margin-top:10px"><a class="btn ghost sm" href="${ytSearch(f.en + " positive reinforcement desensitization")}" target="_blank" rel="noopener">${ic("search")}${L("Još videa na YouTubeu", "More videos on YouTube")}</a></div>
  <h3 style="margin-top:20px">${L("Izvori", "Sources")}</h3><div class="list">${f.web.map(w => `<a href="${esc(w[1])}" target="_blank" rel="noopener">${ic("ext")}<span>${esc(w[0])}</span></a>`).join("")}</div>
  ${hist.length ? `<h3 style="margin-top:20px">${L("Povijest", "History")}</h3><div class="list">${hist.map(h => { const r = RES.find(x => x[0] === h.r) || RES[0]; return `<div class="row"><span>${dHR(h.at)} · ${L(r[2], r[3])}${get(h.by) ? " · " + esc(get(h.by).name) : ""}</span><button class="btn ghost sm sp" data-fdel="${h.id}" aria-label="${L("Obriši zapis", "Delete entry")}">${ic("trash")}</button></div>`; }).join("")}</div>` : ""}`, {fav: "fear:" + id});
  bindStory(); if (at && $(at)) $(at).scrollIntoView({block: "center"});
  const add = o => save(Object.assign({c: "fear", dog: d.id, f: id, at: Date.now(), by: S.me}, o));
  const all = s => $("#sheetBody").querySelectorAll(s);
  all("[data-fres]").forEach(b => b.onclick = () => { add({r: b.dataset.fres}); const n = fearState(f, d); toast(n.event === "up" || n.event === "done" ? "star" : "check", (MSG[n.event] || (() => L("Zabilježeno. Još malo pa iduća razina.", "Logged. Nearly at the next level.")))()); openFear(id, "#fLv"); });
  all("[data-flv]").forEach(b => b.onclick = () => { add({set: +b.dataset.flv}); openFear(id, "#fLv"); });
  all("[data-fdel]").forEach(b => b.onclick = () => { remove(b.dataset.fdel); openFear(id); });
  if (f.snd) {
    const P = $("#fsPlay"), V = $("#fsVol"), sync = () => { const on = A.playing(); P.setAttribute("aria-pressed", on); P.innerHTML = `${ic(on ? "x" : "play")}<span>${on ? L("Zaustavi", "Stop") : L("Pusti", "Play")}</span>`; };
    P.onclick = async () => { if (A.playing()) A.stop(); else await A.play(f.snd, +V.value).catch(() => toast("alert", L("Zvuk se ne može pustiti", "The sound can’t be played"))); if (!P.isConnected) A.stop(); else sync(); };
    V.oninput = () => { $("#fsOut").textContent = V.value; A.volume(+V.value); };
    document.addEventListener("visibilitychange", () => P.isConnected && sync(), {once: true});
    /* zvuk staje čim se vodič zatvori; kad ga zamijeni drugi, openFear ga je već zaustavio, a novi se ne dira */
    const w = setInterval(() => { if (P.isConnected && P.offsetParent) return; clearInterval(w); if (!$("#fsPlay")?.offsetParent) A.stop(); }, 250);
  }
}
