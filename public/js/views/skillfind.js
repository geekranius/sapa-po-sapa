/* Pronalaženje vježbi: skupine po temi, pretraga svakodnevnim riječima (HR i EN, bez kvačica), filtri i prijedlog „što sada”.
   Početni prikaz: pločice skupina, prijedlog i po nekoliko vježbi iz svake skupine. Skupina, filtar ili upit otvaraju popis. */
import { esc, D, SK, PR, S, dog, grp, ageM, norm, st, stBest, reqMet, activeProbs, stageOf, local, sesLen, plural, isEn } from "../core.js";
import { L, t } from "../i18n.js";
import { ic, dogPic } from "../ui.js";
import { score, focus } from "./train.js";
import { favWrap } from "../favs.js";
import { progState } from "./challenge.js";

const NONE = {place: "", diff: 0, state: "", age: "", pace: "", gear: "", aim: ""};
export const F = {q: "", cat: "Sve", all: false, ...NONE, open: false, skip: 0, whereNow: ""};
/* skupina: vježba za sličicu i kratak opis */
const CATS = () => CATS.m ||= {
  "Kliker": ["klupoznaj", L("Klik točno u pravom trenutku, pa nagrada", "Click at just the right moment, then reward")],
  "Temelji": ["sjedi", L("Odavde kreće svaki pas", "Where every dog starts")],
  "Mir i samokontrola": ["mjesto", L("Čekanje, opuštanje i strpljenje", "Waiting, relaxing and patience")],
  "Šetnja i povodac": ["povodac", L("Bez povlačenja i napetih susreta", "No pulling, no tense encounters")],
  "Dolazak na poziv": ["dolazak", L("Vrati se i kad je vani zanimljivo", "Comes back even when it’s exciting out there")],
  "Kuća, gosti i grad": ["pozdrav", L("Zvono, gosti, kafić, auto i ostajanje samo", "Doorbell, guests, cafés, the car and being alone")],
  "Njega i veterinar": ["nokti", L("Nokti, zubi, uši i pregled bez straha", "Nails, teeth, ears and exams without fear")],
  "Donošenje i igra": ["donesi", L("Igra s pravilima i donošenje korak po korak", "Play with rules and step-by-step retrieving")],
  "Trikovi": ["vrti", L("Zabava koja gradi suradnju", "Fun that builds teamwork")],
  "Njuškanje i mozak": ["kutije", L("Umori glavu, a ne samo noge", "Tire out the brain, not just the legs")]};
const ALSO = () => ALSO.m ||= Object.fromEntries(Object.entries(D.skillAlso).map(([c, l]) => [c, new Set(l.split(" "))]));
const GEAR = () => GEAR.m ||= Object.fromEntries(Object.entries(D.skillGear).map(([k, l]) => [k, new Set(l.split(" "))]));
const ACTIVE = () => ACTIVE.m ||= new Set(D.skillActive.split(" "));
export const inCat = (s, c) => s.cat === c || !!(ALSO()[c] && ALSO()[c].has(s.id));
const PLACE = () => PLACE.m ||= {k: new Set(D.skillPlace.k.split(" ")), v: new Set(D.skillPlace.v.split(" "))};
const DIFF = () => [[0, L("Sve", "All")], [1, L("Lako", "Easy")], [2, L("Srednje", "Medium")], [3, L("Zahtjevno", "Challenging")]];
export const diffName = n => DIFF()[n] ? DIFF()[n][1] : "";

/* ---------- pretraga ---------- */
let index = null;
const flat = s => s.levels.map(l => [l.t, ...l.s, l.c, l.h].join(" ")).join(" ");
function build() {
  const probs = {}; D.problems.forEach(p => p.plan.forEach(id => (probs[id] ||= []).push(p.name)));
  return index = D.skills.map(s => ({s, name: norm(s.name), tags: norm((D.skillTags[s.id] || "") + " " + s.en), mid: norm([s.cat, t(s.cat), ...(probs[s.id] || [])].join(" ")), body: norm([s.why, s.gear, flat(s), ...s.tips, ...s.mistakes].join(" "))}));
}
/* riječ se traži od početka riječi; dulje riječi bez zadnja dva slova, zbog padeža */
const words = q => norm(q).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !/^(se|na|po|za|sa|od|do|ne|mi|moj|moja|pas|psa|psu|the|my|to|a|is|on|in|dog|how|kako)$/.test(w)).map(w => w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
const has = (hay, w) => hay.startsWith(w) || hay.includes(" " + w) || hay.includes("„" + w) || hay.includes("(" + w);
export function findSkills(q) {
  const ws = words(q); if (!ws.length) return null;
  return (index || build()).map(x => { let sc = 0, hit = 0; for (const w of ws) { const v = has(x.name, w) ? 9 : has(x.tags, w) ? 6 : has(x.mid, w) ? 4 : w.length > 3 && has(x.body, w) ? 1 : 0; sc += v; if (v) hit++; } return [x.s, hit === ws.length ? sc + 20 : sc * hit / ws.length]; })
    .filter(a => a[1] >= (ws.length > 1 ? 1 : .5)).sort((a, b) => b[1] - a[1]).map(a => a[0]);
}
const findBy = (arr, q, f) => { const ws = words(q); return ws.length ? arr.filter(x => { const h = norm(f(x)); return ws.every(w => has(h, w)); }) : []; };

/* ---------- filtri ---------- */
const young = s => ageM(dog()) * 4.35 < s.minW;
const aimOf = v => { const [k, id] = v.split(":"); return k === "g" ? D.goals.find(g => g.id === id) : D.problems.find(p => p.id === id); };
function pass(s, fids) {
  const x = st(s.id);
  if (F.cat === "Preporučeno" ? !fids.includes(s.id) : F.cat !== "Sve" && !inCat(s, F.cat)) return false;
  if (F.place && !PLACE()[F.place].has(s.id)) return false; if (F.diff && s.diff !== F.diff) return false;
  if (F.state === "ready" && (x.done || young(s) || s.req.some(r => !reqMet(r)))) return false; if (F.state === "now" && (x.done || !x.ses)) return false; if (F.state === "new" && (x.ses || x.done)) return false; if (F.state === "done" && !x.done) return false;
  if (F.age === "my" && young(s) || F.age === "pup" && s.minW > 10) return false;
  if (F.pace && ACTIVE().has(s.id) !== (F.pace === "z")) return false; if (F.gear && !GEAR()[F.gear].has(s.id)) return false;
  if (F.aim) { const a = aimOf(F.aim); if (a && !(a.skills || a.plan).includes(s.id)) return false; }
  return true;
}
/* [polje, naslov, [[vrijednost, natpis], …]] */
const GROUPS = () => [
  ["place", L("Gdje", "Where"), [["k", L("Kod kuće", "At home")], ["v", L("Vani", "Outdoors")]]],
  ["diff", L("Težina", "Difficulty"), DIFF().slice(1)],
  ["state", L("Napredak", "Progress"), [["ready", L("Možemo odmah", "Ready to start")], ["now", L("U tijeku", "In progress")], ["new", L("Još nismo", "Not tried yet")], ["done", L("Svladano", "Mastered")]]],
  ["pace", L("Tempo", "Pace"), [["m", L("Mirna vježba", "Calm exercise")], ["z", L("Puno kretanja", "Lots of movement")]]],
  ["gear", L("Što trebaš", "What you need"), [["t", L("Samo poslastice", "Just treats")], ["p", L("Povodac ili ham", "Lead or harness")], ["i", L("Igračka ili predmet", "Toy or object")]]],
  ["age", L("Dob psa", "Dog’s age"), [["my", L("Primjereno dobi mog psa", "Right for my dog’s age")], ["pup", L("Već od 10 tjedana", "From 10 weeks")]]]];
const active = () => Object.keys(NONE).filter(k => F[k]).length;
const isHome = () => !F.all && F.cat === "Sve" && !F.q.trim() && !active();
const exN = n => `${n} ${isEn ? (n === 1 ? "exercise" : "exercises") : plural(n, "vježba", "vježbe", "vježbi")}`;
const matches = () => { const fids = focus(dog()); return (findSkills(F.q) || D.skills).filter(s => pass(s, fids)); };
const chip = (k, v, label, on) => `<button class="chip" data-tf="${k}:${v}" aria-pressed="${on}">${label}</button>`;
export function skillCard(s, fids = []) {
  const x = st(s.id), b = stBest(s.id), locked = s.req.some(r => !reqMet(r)), yg = young(s);
  return favWrap("skill:" + s.id, `<button class="skill" data-skill="${s.id}">${dogPic({pose: s.pose, prop: s.prop, label: s.name, skill: s.id})}
    <span class="row wrapr">${fids.includes(s.id) ? '<span class="tag b">Fokus</span>' : ""}${x.done ? '<span class="tag c">' + ic("star") + " Svladano</span>" : b.done ? '<span class="tag">Zna s drugim ukućanom</span>' : ""}${locked ? '<span class="tag">' + ic("lock") + " prvo osnove</span>" : ""}${yg ? '<span class="tag">od ' + s.minW + ". tj.</span>" : ""}<span class="sp small mute dif" title="${diffName(s.diff)}">${diffName(s.diff)}</span></span>
    <b>${esc(s.name)}</b><span class="small mute">${esc(s.cat)} · razina ${x.done ? s.levels.length : x.lvl + 1}/${s.levels.length}</span>
    <span class="meter"><i style="width:${Math.round((x.done ? 1 : x.lvl / s.levels.length) * 100)}%"></i></span></button>`);
}
const tile = c => `<button class="tcat" data-cat="${c}">${dogPic({pose: SK[CATS()[c][0]].pose, prop: SK[CATS()[c][0]].prop, label: "", skill: CATS()[c][0]})}<span><b>${c}</b><span class="small mute">${exN(D.skills.filter(s => inCat(s, c)).length)}</span></span></button>`;
/* zatvoreni filtri: gumb, uključeni filtri (dodir ih miče) i nekoliko čestih */
function quickHTML() {
  const n = active(), on = [], more = [];
  GROUPS().forEach(([k, , o]) => o.forEach(([v, l]) => { if (F[k] === v) on.push(chip(k, v, l + ic("x"), true)); else if (!F[k] && ["ready", "k", "v", 1, "t"].includes(v)) more.push([v, chip(k, v, l, false)]); }));
  if (F.aim && aimOf(F.aim)) on.push(chip("aim", F.aim, esc(aimOf(F.aim).name) + ic("x"), true));
  more.sort((a, b) => (b[0] === "ready") - (a[0] === "ready"));
  return `<div class="chips catrow tquick" role="group" aria-label="${L("Filtri", "Filters")}"><button class="chip tfbtn" data-tf="open" aria-expanded="false">${ic("filter")}${L("Filtri", "Filters")}${n ? ` <i>${n}</i>` : ""}</button>${on.join("")}${more.map(a => a[1]).join("")}</div>`;
}
function filtersHTML() {
  const opt = (k, o) => `<option value="${k}:${o.id}" ${F.aim === k + ":" + o.id ? "selected" : ""}>${esc(o.name)}</option>`;
  return `<div class="card filt" id="tFilt"><div class="row"><h2>${L("Filtri", "Filters")}</h2><button class="iconbtn sp" data-tf="open" aria-expanded="true" aria-label="${L("Zatvori filtre", "Close filters")}">${ic("x")}</button></div>
    ${GROUPS().map(([k, l, o]) => `<div role="group" aria-label="${l}"><b>${l}</b><div class="chips">${chip(k, "", L("Sve", "All"), !F[k])}${o.map(a => chip(k, a[0], a[1], F[k] === a[0])).join("")}</div></div>`).join("")}
    <div><label for="tAim"><b>${L("Cilj ili problem", "Goal or problem")}</b></label><select id="tAim" data-tfsel="aim"><option value="">${L("Sve", "All")}</option><optgroup label="${L("Ciljevi", "Goals")}">${D.goals.map(g => opt("g", g)).join("")}</optgroup><optgroup label="${L("Problemi", "Problems")}">${D.problems.map(p => opt("p", p)).join("")}</optgroup></select></div>
    <div class="row wrapr"><button class="btn" data-tf="open">${L("Prikaži: ", "Show: ")}${exN(matches().length)}</button>${active() ? `<button class="btn ghost" data-tf="clear">${ic("undo")}${L("Poništi filtre", "Clear filters")}</button>` : ""}</div></div>`;
}
export function finderHTML() {
  const home = isHome();
  return `<div id="tFind"><div class="search tsearch">${ic("search")}<input id="tq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${L("Što želiš naučiti? npr. vuče na povodcu", "What do you want to teach? e.g. pulls on the lead")}" value="${esc(F.q)}" aria-label="${L("Pretraži treninge", "Search training")}"></div>
  <div id="tHome" ${home ? "" : "hidden"}><h2 class="sr">${L("Skupine vježbi", "Exercise categories")}</h2><div class="tcats" id="tCats">${D.cats.map(tile).join("")}</div></div>
  <div id="tCatRow" ${home ? "hidden" : ""}><div class="chips catrow" role="group" aria-label="${L("Skupine vježbi", "Exercise categories")}"><button class="chip" data-tf="home">${ic("back")}${L("Skupine", "Categories")}</button>${["Sve", "Preporučeno", ...D.cats].map(c => `<button class="chip" data-cat="${c}" aria-pressed="${c === F.cat}">${c}</button>`).join("")}</div></div>
  ${F.open ? filtersHTML() : quickHTML()}
  <div id="tPickBox" ${home ? "" : "hidden"}>${pickHTML()}</div>
  <div id="tRes" aria-live="polite">${resultsHTML()}</div></div>`;
}
const PREVIEW = 4;
/* početni prikaz: iz svake skupine prve vježbe koje još nisu svladane */
const groupsHTML = fids => D.cats.map(c => { const ls = D.skills.filter(s => inCat(s, c)), own = ls.filter(s => s.cat === c).sort((a, b) => st(a.id).done - st(b.id).done);
  return `<section class="tgrp"><div class="row"><div><h2>${c}</h2><p class="small mute">${CATS()[c][1]}</p></div><button class="btn ghost sm sp" data-cat="${c}" aria-label="${L("Sve vježbe: ", "All exercises: ")}${esc(t(c))}">${L("Sve", "All")} (${ls.length})</button></div><div class="grid3">${own.slice(0, PREVIEW).map(s => skillCard(s, fids)).join("")}</div></section>`; }).join("")
  + `<p style="text-align:center;margin-top:20px"><button class="btn ghost" data-tf="all">${L("Prikaži sve: ", "Show all: ")}${exN(D.skills.length)}</button></p>`;
export function resultsHTML() {
  const fids = focus(dog()); if (isHome()) return groupsHTML(fids);
  const found = findSkills(F.q), ls = matches(), q = F.q.trim(), info = CATS()[F.cat];
  if (!found && info) ls.sort((a, b) => a.diff - b.diff || (b.cat === F.cat) - (a.cat === F.cat));   // u skupini od lakših prema težima, prvo njezine
  const prog = found ? findBy(D.programs, q, p => p.name + " " + p.sub).slice(0, 3) : [], pr = found ? findBy(D.problems, q, p => p.name).slice(0, 3) : [];
  const extra = prog.length || pr.length ? `<div class="list" style="margin-bottom:14px">${prog.map(p => `<button data-tprog="${p.id}">${ic("train")}<span><b>${esc(p.name)}</b><br><span class="small mute">${L("Program", "Programme")} · ${esc(p.weeks)}</span></span>${ic("next", "sp")}</button>`).join("")}${pr.map(p => `<button data-prob="${p.id}">${ic("help")}<span><b>${esc(p.name)}</b><br><span class="small mute">${L("Problem s planom rješavanja", "Problem with a step-by-step plan")}</span></span>${ic("next", "sp")}</button>`).join("")}</div>` : "";
  const head = `${info ? `<h2>${F.cat}</h2><p class="mute">${info[1]}</p>` : ""}<p class="small mute" style="margin:0 0 10px">${exN(ls.length)}</p>`;
  if (!ls.length) { const hid = active() || found && found.length; return `${extra}<div class="card" style="text-align:center;padding:26px"><h3>${hid ? L("Filtri skrivaju rezultate", "Filters are hiding the results") : L("Nema takve vježbe", "No such exercise")}</h3><p class="mute">${hid ? L("Vježbe postoje, ali ne uz ove filtre.", "There are matches, but not with these filters.") : L("Probaj kraću riječ, npr. „laje”, „nokti” ili „trik”.", "Try a shorter word, such as “barks”, “nails” or “trick”.")}</p><div class="row wrapr" style="justify-content:center;margin-top:10px"><button class="btn ghost" data-tf="reset">${ic("undo")}${L("Prikaži sve vježbe", "Show all exercises")}</button>${q ? `<button class="btn ghost" data-gsearch="${esc(q)}">${ic("search")}${L("Traži u cijeloj aplikaciji", "Search the whole app")}</button>` : ""}</div></div>`; }
  return `${extra}${head}<div class="grid3">${ls.map(s => skillCard(s, fids)).join("")}</div>`;
}
/* ponovni dodir na uključen filtar ga isključuje */
export function filterEvent(v) {
  const i = v.indexOf(":"), k = i < 0 ? v : v.slice(0, i), x = v.slice(i + 1);
  if (k === "open") F.open = !F.open; else if (k === "clear") Object.assign(F, NONE); else if (k === "home") Object.assign(F, NONE, {q: "", cat: "Sve", all: false, open: false}); else if (k === "reset" || k === "all") Object.assign(F, NONE, {q: "", cat: "Sve", all: true, open: false});
  else if (k === "here") { F.whereNow = x; F.skip = 0; } else if (k === "skip") F.skip++; else if (k in NONE) { const n = k === "diff" ? +x : x; F[k] = F[k] === n ? NONE[k] : n; }
}
export const setCat = c => { F.cat = c; F.all = c === "Sve"; if (c !== "Sve") F.q = ""; };
export function setTQ(v) {
  F.q = v; if (v.trim()) F.cat = "Sve"; const el = document.getElementById("tRes"); if (!el) return; el.innerHTML = resultsHTML();
  const home = isHome(); for (const [id, h] of [["tHome", !home], ["tPickBox", !home], ["tCatRow", home]]) { const b = document.getElementById(id); if (b) b.hidden = h; }
  document.querySelectorAll("#tCatRow [data-cat]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cat === F.cat)); window.initRigs && window.initRigs(el);
}
/* nakon ponovnog crtanja: fokus ostaje na istom gumbu, odabrana skupina je vidljiva u redu, a novi popis počinje na vrhu */
export function afterFilter(sel, top) {
  setTimeout(() => {
    const b = document.querySelector(sel); if (b && b.getClientRects().length) b.focus({preventScroll: true});
    document.querySelectorAll("#tFind .catrow").forEach(r => { const p = r.querySelector('[aria-pressed="true"]'); if (p && !r.classList.contains("tquick")) r.scrollLeft = p.offsetLeft - r.offsetLeft - (r.clientWidth - p.offsetWidth) / 2; });
    const f = document.getElementById("tFind"); if (top && f) f.scrollIntoView({block: "start"});
  }, 0);
}

/* ---------- pametan prijedlog ---------- */
function why(d, s) {
  const x = st(s.id), pr = activeProbs(d.id).find(p => p.plan.includes(s.id)), go = (d.goals || []).map(g => D.goals.find(z => z.id === g)).find(g => g && g.skills.includes(s.id));
  if (x.ses && !x.done) return L(`Već ste počeli: nastavite na razini ${x.lvl + 1}.`, `You’ve already started: carry on at level ${x.lvl + 1}.`);
  if (pr) return L(`Pomaže kod problema: ${pr.name}.`, `Helps with: ${pr.name}.`);
  if (go) return L(`Vodi prema tvom cilju: ${go.name}.`, `Works towards your goal: ${go.name}.`);
  if (grp(d).focus.includes(s.id)) return L("Posebno važno za ovakve pse.", "Especially useful for dogs like yours.");
  if (s.diff === 1) return L("Lagan početak s brzim uspjehom.", "An easy start with quick success.");
  return L("Dobar sljedeći korak za vas.", "A good next step for you both.");
}
export function pickHTML() {
  const d = dog(), pl = F.whereNow, pool = D.skills.filter(s => !st(s.id).done && (!pl || PLACE()[pl].has(s.id))).map(s => [s, score(d, s)]).filter(a => a[1] > -20).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!pool.length) return ""; const s = pool[F.skip % pool.length][0], x = st(s.id), min = sesLen(d);
  return `<div class="pick" id="tPick"><div class="pickpic">${dogPic({pose: s.pose, prop: s.prop, label: s.name, skill: s.id, w: 480})}</div><div class="picktx"><span class="small"><b>${L("Što vježbati sada?", "What to practise now?")}</b></span><h2>${esc(s.name)}</h2><p>${esc(why(d, s))}</p>
   <p class="small pickm">${ic("timer")}${min} min · ${diffName(s.diff)} · ${L("razina", "level")} ${x.lvl + 1}/${s.levels.length}</p>
   <div class="row wrapr"><button class="btn" data-start="${s.id}">${ic("play")}${L("Vodi me", "Guide me")}</button><button class="btn ghost" data-skill="${s.id}">${L("Pogledaj", "Take a look")}</button><button class="btn ghost" data-tf="skip" aria-label="${L("Predloži drugu vježbu", "Suggest another exercise")}">${ic("sync")}${L("Druga", "Another")}</button></div>
   <div class="chips" style="margin-top:12px">${[["", L("Svejedno", "Anywhere")], ["k", L("Kod kuće", "At home")], ["v", L("Vani", "Outdoors")]].map(a => chip("here", a[0], a[1], pl === a[0])).join("")}</div></div></div>`;
}
