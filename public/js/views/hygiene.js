/* Higijena i njega (#higijena): karta tijela na tvom psu, 25 vodiča s 3D koracima, videima i crtežima izbliza, plan po vrsti dlake i podsjetnici.
   Sadržaj: ../data-care.js · 3D upute: ../stage-care.js · crteži: ../care-art.js.
   Zapisi: hyg {dog, g, at, by} = obavljeno; hygset_<pas> {days: {vodič: dani}} = vlastiti razmak; podsjetnik je rem s poljem hyg. Sve ostaje na uređaju i u Driveu. */
import { $, esc, D, CG, SK, S, DAY, dog, list, get, save, remove, dkey, dHR, dShort, norm, plural } from "../core.js";
import { L, t, isEn } from "../i18n.js";
import { ic, toast, openSheet, dogPic } from "../ui.js";
import { prep, search } from "../search-core.js";
import { skillAnim, storyHTML, bindStory, vidCards, ytSearch } from "./train.js";
import { favWrap } from "../favs.js";
import { careArt } from "../care-art.js";

const F = {q: "", area: ""};

/* ---------- plan: koliko često, prema vrsti dlake ---------- */
const COAT = {short: {}, wire: {hsisanje: 0}, fluffy: {hcetka: 4, hlinja: 7}, long: {hcetka: 1, hcvor: 7}, silky: {hcetka: 1, hcvor: 7}, curly: {hcetka: 2, hcvor: 7, hsisanje: 42}};
const coatOf = d => D.lookFor(d).coat || "short";
export function careDays(g, d = dog()) {
  const own = (get("hygset_" + d.id) || {}).days || {}; if (own[g.id] != null) return own[g.id];
  const c = coatOf(d), m = COAT[c] || {}; if (m[g.id] != null) return m[g.id];
  if (g.id === "hstene" || g.id === "hsenior") return 0; if (g.id === "hlinja") return c === "short" ? 14 : 0; if (g.id === "hsisanje" || g.id === "hnabori") return 0;
  return g.days;
}
export const everyTxt = n => !n ? L("po potrebi", "when needed") : n === 1 ? L("svaki dan", "every day") : n === 7 ? L("jednom tjedno", "once a week") : n % 7 === 0 && n < 90 ? (isEn ? `every ${n / 7} weeks` : `svaka ${n / 7} tjedna`.replace(/svaka (\d+) tjedna/, (m, k) => k > 4 ? `svakih ${k} tjedana` : m)) : isEn ? `every ${n} days` : `svaka ${n} dana`.replace(/svaka (\d+) dana/, (m, k) => k > 4 ? `svakih ${k} dana` : m);
const last = (g, d) => list("hyg", r => r.dog === d.id && r.g === g.id).sort((a, b) => b.at - a.at)[0];
const dayNo = x => Math.round(new Date(dkey(x) + "T12:00:00").getTime() / DAY);
/* koliko dana do idućeg puta (negativno = kasni); null = po potrebi ili još nije zabilježeno */
const left = (g, d) => { const n = careDays(g, d), l = last(g, d); return n && l ? dayNo(l.at) + n - dayNo(Date.now()) : null; };
const leftTxt = n => n < 0 ? L("kasni ", "overdue by ") + -n + " " + plural(-n, "dan", "dana", "dana") : n === 0 ? L("danas", "today") : L("za ", "in ") + n + " " + plural(n, "dan", "dana", "dana");
const remOf = (g, d) => list("rem", r => r.dog === d.id && r.hyg === g.id)[0];
const nextDate = (g, d) => { const l = left(g, d); return dkey(Date.now() + Math.max(l == null ? 1 : l, l === 0 ? 0 : 1) * DAY); };

export function careDone(id) {
  const g = CG[id], d = dog(); save({c: "hyg", dog: d.id, g: id, at: Date.now(), by: S.me});
  const r = remOf(g, d); if (r && careDays(g, d)) save(Object.assign({}, r, {date: nextDate(g, d)}));
  toast("check", L("Zabilježeno: ", "Logged: ") + g.name);
}

/* ---------- karta tijela ---------- */
/* [točka na dlaci, vodič, hr, en, pomak oznake od točke u % širine i visine slike] */
const MAP = [["ear", "husi", "Uši", "Ears", -9, -13], ["eye", "hoci", "Oči", "Eyes", 6, -16], ["teeth", "hzubi", "Zubi", "Teeth", 11, 3], ["chinfront", "hnjuska", "Njuška i brada", "Muzzle and beard", 8, 16], ["neckside", "hvrat", "Vrat i pazusi", "Neck and armpits", 9, 17], ["back", "hcetka", "Dlaka", "Coat", -4, -17], ["flank", "hkupka", "Koža i kupanje", "Skin and baths", -2, 0], ["belly", "hintimno", "Trbuh i prepone", "Belly and groin", 0, 17], ["tail", "hstraga", "Rep i stražnjica", "Tail and rear", -9, -17], ["pawin", "hsape", "Šape", "Paws", 9, -8], ["pawdown", "hnokti", "Nokti", "Nails", 11, 3]];
function mapHTML() {
  return `<div class="card w hmap"><div class="hmpic" id="hmPic" hidden></div><div class="chips hmkey">${MAP.map((m, i) => `<button class="chip" data-care="${m[1]}"><b class="hmn">${i + 1}</b>${L(m[2], m[3])}</button>`).join("")}</div></div>`;
}
async function drawMap() {
  const box = $("#hmPic"); if (!box || !window.HAS3D) return; const d = dog();
  try { const m = await (await import("../stage3d.js")).bodyMap(D.lookFor(d), MAP.map(x => x[0])); if (!m || !box.isConnected) return;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v)), at = MAP.map(x => { const p = m.pts[x[0]].map(v => v * 100); return [p, [cl(p[0] + x[4], 5, 95), cl(p[1] + x[5], 7, 93)]]; });
    box.innerHTML = `<img src="${m.src}" alt="${esc(L("Karta tijela: ", "Body map: ") + d.name)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${at.map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`).join("")}</svg>${at.map(([p]) => `<i class="hmp" style="left:${p[0]}%;top:${p[1]}%"></i>`).join("")}${MAP.map((x, i) => `<button class="hmb" data-care="${x[1]}" style="left:${at[i][1][0]}%;top:${at[i][1][1]}%" aria-label="${esc(L(x[2], x[3]))}">${i + 1}</button>`).join("")}`; box.hidden = false;
  } catch (e) { console.warn("karta tijela", e); }
}

/* ---------- popis ---------- */
let index = null;
const areaName = id => (D.careAreas.find(a => a.id === id) || {}).name || "";
export const careText = g => [g.why, g.gear, ...g.a.map(f => f[4]), ...g.parts.flatMap(p => [p.t, ...p.s]), g.ok, ...g.no, ...g.vet, ...g.tips].join(" ");
const find = q => { index ||= D.care.map(g => prep({g, title: g.name, tags: g.tags + " " + g.en, sub: areaName(g.area), body: careText(g)})); return search(index, q).hits.map(h => h.it.g); };
export function careCard(g) {
  const d = dog(), n = left(g, d);
  return favWrap("care:" + g.id, `<button class="skill" data-care="${g.id}">${dogPic({pose: g.pose, label: g.name, skill: g.id})}<span class="row wrapr">${n != null && n <= 0 ? `<span class="tag c">${leftTxt(n)}</span>` : ""}<span class="small mute">${everyTxt(careDays(g, d))} · ${g.min} min</span></span><b>${esc(g.name)}</b></button>`);
}
function resHTML() {
  if (F.q.trim()) { const r = find(F.q); return r.length ? `<div class="grid3">${r.map(careCard).join("")}</div>` : `<p class="mute">${L("Nema vodiča za taj pojam. Pokušaj drugom riječi ili pretraži cijelu aplikaciju.", "No guide for that. Try another word or search the whole app.")}</p><button class="btn ghost" data-gsearch="${esc(F.q)}">${ic("search")}${L("Pretraži sve", "Search everything")}</button>`; }
  return D.careAreas.filter(a => !F.area || a.id === F.area).map(a => `<h2 style="margin-top:22px">${esc(a.name)}</h2><div class="grid3" style="margin-top:10px">${D.care.filter(g => g.area === a.id).map(careCard).join("")}</div>`).join("");
}
function planHTML() {
  const d = dog(), all = D.care.filter(g => careDays(g, d)).map(g => ({g, n: left(g, d)})), due = all.filter(x => x.n != null).sort((a, b) => a.n - b.n), fresh = all.filter(x => x.n == null).sort((a, b) => careDays(a.g, d) - careDays(b.g, d));
  const row = x => `<div class="hrow"><button class="li" data-care="${x.g.id}"><span><b>${esc(x.g.name)}</b><br><span class="small ${x.n != null && x.n <= 0 ? "bad" : "mute"}">${x.n != null ? leftTxt(x.n) + " · " : ""}${everyTxt(careDays(x.g, d))}</span></span></button><button class="btn ghost sm" data-hdone="${x.g.id}" aria-label="${esc(L("Obavljeno: ", "Done: ") + x.g.name)}">${ic("check")}${L("Obavljeno", "Done")}</button></div>`;
  const show = due.concat(fresh), top = show.slice(0, 4), rest = show.slice(4);
  return `<div class="card w" id="hPlan"><h2>${L("Plan njege: ", "Care plan: ")}${esc(d.name)}</h2><p class="small mute">${L("Razmaci su okvirni, prema vrsti dlake. U svakom vodiču možeš postaviti svoj.", "Intervals are a guide based on coat type. You can set your own in each guide.")}</p>${top.map(row).join("")}${rest.length ? `<details><summary>${L("Ostalo", "Everything else")} (${rest.length})</summary>${rest.map(row).join("")}</details>` : ""}</div>`;
}
export function vHigijena() {
  return `<section class="sec"><div class="wrap"><h1>${L("Higijena i njega", "Hygiene and care")}</h1><p class="mute">${L("Od njuške do repa, korak po korak. Dodirni dio tijela ili potraži.", "From nose to tail, step by step. Tap a body part or search.")}</p>
   <div class="search tsearch" style="margin-top:12px">${ic("search")}<input id="hq" type="search" enterkeyhint="search" autocomplete="off" value="${esc(F.q)}" placeholder="${L("npr. smrdi iz uha, nokti, krpelj", "e.g. smelly ear, nails, tick")}" aria-label="${L("Pretraži higijenu", "Search hygiene")}"></div>
   <div class="grid2" style="margin-top:14px" id="hTop" ${F.q.trim() ? "hidden" : ""}>${mapHTML()}${planHTML()}</div>
   <div class="chips catrow" style="margin-top:18px" id="hAreas" ${F.q.trim() ? "hidden" : ""}><button class="chip" data-harea="*" aria-pressed="${!F.area}">${L("Sve", "All")}</button>${D.careAreas.map(a => `<button class="chip" data-harea="${a.id}" aria-pressed="${F.area === a.id}">${esc(a.name)}</button>`).join("")}</div>
   <div id="hRes" aria-live="polite">${resHTML()}</div>
   <p class="small mute" style="margin-top:20px">${L("Vodiči su opće upute prema veterinarskim izvorima i ne zamjenjuju pregled. Kad nešto izgleda drugačije nego inače, javi se veterinaru.", "The guides are general advice based on veterinary sources and don’t replace an examination. If something looks different from usual, contact your vet.")}</p></div></section>`;
}
const refresh = () => { const r = $("#hRes"); if (r) { r.innerHTML = resHTML(); window.initRigs && window.initRigs(r); } };
export function careTabs(a) { F.area = a === "*" ? "" : a; document.querySelectorAll("[data-harea]").forEach(b => b.setAttribute("aria-pressed", b.dataset.harea === (F.area || "*"))); refresh(); }
export function setHQ(q) { F.q = q; for (const s of ["#hTop", "#hAreas"]) if ($(s)) $(s).hidden = !!q.trim(); refresh(); }
export function bindHigijena() {
  drawMap(); $("#main").querySelectorAll("[data-hdone]").forEach(b => b.onclick = () => careDone(b.dataset.hdone));
}

/* ---------- vodič ---------- */
const EVERY = [0, 1, 2, 3, 4, 7, 14, 21, 28, 42, 56, 90];
const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
export function openCare(id) {
  const g = CG[id]; if (!g) return; const d = dog(), n = careDays(g, d), l = last(g, d), r = remOf(g, d), lf = left(g, d), hist = list("hyg", x => x.dog === d.id && x.g === id).sort((a, b) => b.at - a.at).slice(0, 5);
  openSheet(g.name, `<div class="run"><div>${skillAnim(g)}</div>
  <div><p>${esc(g.why)}</p><p class="small"><b>${L("Pripremi:", "Get ready:")}</b> ${esc(g.gear)}</p>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" id="hgDone">${ic("check")}${L("Obavljeno", "Done")}</button><button class="btn ghost" id="hgRem" aria-pressed="${!!r}">${ic("bell")}${r ? L("Podsjetnik: ", "Reminder: ") + dShort(r.date) : L("Podsjeti me", "Remind me")}</button></div>
   <div class="row wrapr" style="margin-top:12px"><label class="small" for="hgEvery"><b>${L("Koliko često", "How often")}</b></label><select id="hgEvery" style="width:auto">${[...new Set([...EVERY, n])].sort((a, b) => a - b).map(x => `<option value="${x}" ${x === n ? "selected" : ""}>${everyTxt(x)}</option>`).join("")}</select></div>
   <p class="small mute" style="margin-top:8px">${l ? L("Zadnji put: ", "Last time: ") + dHR(l.at) + (lf != null ? " · " + L("iduće ", "next ") + leftTxt(lf) : "") : L("Još nije zabilježeno.", "Not logged yet.")}</p></div></div>
  ${storyHTML(g)}
  ${g.viz2 ? `<h3 style="margin-top:24px">${L("Pogledaj izbliza", "A closer look")}</h3>${careArt(g.viz2)}` : ""}
  <h3 style="margin-top:24px">${L("Detaljno", "In detail")}</h3><div class="grid2" style="margin-top:10px">${g.parts.map(p => `<div class="card"><h3>${esc(p.t)}</h3>${ul(p.s)}</div>`).join("")}</div>
  <div class="grid2" style="margin-top:14px"><div class="card"><h3>${ic("check", "ok")} ${L("Zdravo izgleda ovako", "What healthy looks like")}</h3><p>${esc(g.ok)}</p></div>${g.no.length ? `<div class="card"><h3>${ic("x", "bad")} ${L("Nemoj", "Don’t")}</h3>${ul(g.no)}</div>` : ""}</div>
  ${g.vet.length ? `<div class="alert" style="margin-top:14px">${ic("heart")}<div><b>${L("Javi se veterinaru ako", "Contact your vet if")}</b>${ul(g.vet)}</div></div>` : ""}
  ${g.tips.length ? `<div class="card" style="margin-top:14px"><h3>${L("Savjeti", "Tips")}</h3>${ul(g.tips)}</div>` : ""}
  ${g.skills.length ? `<h3 style="margin-top:20px">${L("Vježbe koje pomažu", "Training that helps")}</h3><div class="list">${g.skills.filter(k => SK[k]).map(k => `<button data-skill="${k}">${ic("train")}<span>${esc(SK[k].name)}</span>${ic("next", "sp")}</button>`).join("")}</div>` : ""}
  ${(fs => fs.length ? `<h3 style="margin-top:20px">${L("Ako se pas toga boji", "If your dog is scared of it")}</h3><div class="list">${fs.map(f => `<button data-fear="${f.id}">${ic("heart")}<span>${esc(f.name)}</span>${ic("next", "sp")}</button>`).join("")}</div>` : "")(D.fears.filter(f => f.care === id))}
  <h3 style="margin-top:24px">${L("Videi", "Videos")}</h3>${(D.vid[id] || []).length ? `<div class="vids" style="margin-top:8px">${vidCards(D.vid[id])}</div>` : ""}
  <div class="row wrapr" style="margin-top:10px"><a class="btn ghost sm" href="${ytSearch(g.en + " veterinarian how to")}" target="_blank" rel="noopener">${ic("search")}${L("Još videa na YouTubeu", "More videos on YouTube")}</a></div>
  <h3 style="margin-top:20px">${L("Izvori", "Sources")}</h3><div class="list">${g.web.map(w => `<a href="${esc(w[1])}" target="_blank" rel="noopener">${ic("ext")}<span>${esc(w[0])}</span></a>`).join("")}</div>
  ${hist.length ? `<h3 style="margin-top:20px">${L("Povijest", "History")}</h3><div class="list">${hist.map(h => `<div class="row"><span>${dHR(h.at)}${get(h.by) ? " · " + esc(get(h.by).name) : ""}</span><button class="btn ghost sm sp" data-hdel="${h.id}" aria-label="${L("Obriši zapis", "Delete entry")}">${ic("trash")}</button></div>`).join("")}</div>` : ""}`, {fav: "care:" + id});
  bindStory();
  $("#hgDone").onclick = () => { careDone(id); openCare(id); };
  $("#hgEvery").onchange = e => { const k = "hygset_" + d.id, o = get(k) || {id: k, c: "hygset", dog: d.id, days: {}}; save(Object.assign({}, o, {days: Object.assign({}, o.days, {[id]: +e.target.value})}));
    const x = remOf(g, d); if (x) { if (+e.target.value) save(Object.assign({}, x, {date: nextDate(g, d)})); else remove(x.id); } openCare(id); };
  $("#hgRem").onclick = () => { const x = remOf(g, d);
    if (x) { remove(x.id); toast("check", L("Podsjetnik je obrisan", "Reminder deleted")); }
    else { save({c: "rem", dog: d.id, kind: "groom", title: g.hr || g.name, time: "18:00", date: nextDate(g, d), days: [], active: true, hyg: id}); toast("bell", L("Podsjetnik je dodan. Nakon „Obavljeno” sam se pomakne na idući put.", "Reminder added. After “Done” it moves to the next time by itself.")); }
    openCare(id); };
  $("#sheetBody").querySelectorAll("[data-hdel]").forEach(b => b.onclick = () => { remove(b.dataset.hdel); openCare(id); });
}
/* Danas: samo ono što se već radilo i sada je opet na redu */
export function careCardToday() {
  const d = dog(), due = D.care.map(g => ({g, n: left(g, d)})).filter(x => x.n != null && x.n <= 0).sort((a, b) => a.n - b.n).slice(0, 3); if (!due.length) return "";
  return `<h3 style="margin:16px 0 8px">${L("Njega na redu", "Care due")}</h3><div class="list">${due.map(x => `<button data-care="${x.g.id}">${ic("drop")}<span>${esc(x.g.name)}<br><span class="small mute">${leftTxt(x.n)}</span></span>${ic("next", "sp")}</button>`).join("")}</div>`;
}
