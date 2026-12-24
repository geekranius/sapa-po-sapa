/* Pronalaženje vježbi: pretraga svakodnevnim riječima (HR i EN, bez kvačica), filtri i prijedlog „što sada”. */
import { esc, D, SK, PR, S, dog, grp, ageM, norm, st, stBest, reqMet, activeProbs, stageOf, local, sesLen } from "../core.js";
import { L, t } from "../i18n.js";
import { ic, dogPic } from "../ui.js";
import { score, focus } from "./train.js";
import { progState } from "./challenge.js";

export const F = {q: "", cat: "Sve", place: "", diff: 0, state: "", open: false, skip: 0, whereNow: ""};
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
function pass(s, fids) {
  const x = st(s.id);
  if (F.cat === "Preporučeno" ? !fids.includes(s.id) : F.cat !== "Sve" && s.cat !== F.cat) return false;
  if (F.place && !PLACE()[F.place].has(s.id)) return false; if (F.diff && s.diff !== F.diff) return false;
  if (F.state === "ready" && (x.done || young(s) || s.req.some(r => !reqMet(r)))) return false; if (F.state === "now" && (x.done || !x.ses)) return false; if (F.state === "new" && (x.ses || x.done)) return false; if (F.state === "done" && !x.done) return false;
  return true;
}
const active = () => (F.place ? 1 : 0) + (F.diff ? 1 : 0) + (F.state ? 1 : 0);
const chip = (k, v, label, on) => `<button class="chip" data-tf="${k}:${v}" aria-pressed="${on}">${label}</button>`;
export function skillCard(s, fids = []) {
  const x = st(s.id), b = stBest(s.id), locked = s.req.some(r => !reqMet(r)), yg = young(s);
  return `<button class="skill" data-skill="${s.id}">${dogPic({pose: s.pose, prop: s.prop, label: s.name, skill: s.id})}
    <span class="row wrapr">${fids.includes(s.id) ? '<span class="tag b">Fokus</span>' : ""}${x.done ? '<span class="tag c">' + ic("star") + " Svladano</span>" : b.done ? '<span class="tag">Zna s drugim ukućanom</span>' : ""}${locked ? '<span class="tag">' + ic("lock") + " prvo osnove</span>" : ""}${yg ? '<span class="tag">od ' + s.minW + ". tj.</span>" : ""}<span class="sp small mute dif" title="${diffName(s.diff)}">${diffName(s.diff)}</span></span>
    <b>${esc(s.name)}</b><span class="small mute">${esc(s.cat)} · razina ${x.done ? s.levels.length : x.lvl + 1}/${s.levels.length}</span>
    <span class="meter"><i style="width:${Math.round((x.done ? 1 : x.lvl / s.levels.length) * 100)}%"></i></span></button>`;
}
export function finderHTML() {
  const n = active();
  return `<div class="search tsearch">${ic("search")}<input id="tq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${L("Što želiš naučiti? npr. vuče na povodcu", "What do you want to teach? e.g. pulls on the lead")}" value="${esc(F.q)}" aria-label="${L("Pretraži treninge", "Search training")}"><button class="fbtn ${n ? "on" : ""}" data-tf="open" aria-expanded="${F.open}" aria-label="${L("Filtri", "Filters")}">${ic("filter")}${n ? `<i>${n}</i>` : ""}</button></div>
  ${F.open ? `<div class="card filt"><div><b>${L("Gdje", "Where")}</b><div class="chips">${chip("place", "", L("Svugdje", "Anywhere"), !F.place)}${chip("place", "k", L("Kod kuće", "At home"), F.place === "k")}${chip("place", "v", L("Vani", "Outdoors"), F.place === "v")}</div></div>
    <div><b>${L("Težina", "Difficulty")}</b><div class="chips">${DIFF().map(d => chip("diff", d[0], d[1], F.diff === d[0])).join("")}</div></div>
    <div><b>${L("Napredak", "Progress")}</b><div class="chips">${[["", L("Sve", "All")], ["ready", L("Možemo odmah", "Ready to start")], ["now", L("U tijeku", "In progress")], ["new", L("Još nismo", "Not tried yet")], ["done", L("Svladano", "Mastered")]].map(a => chip("state", a[0], a[1], F.state === a[0])).join("")}</div></div>
    ${n ? `<button class="btn ghost sm" data-tf="clear">${ic("undo")}${L("Poništi filtre", "Clear filters")}</button>` : ""}</div>` : ""}
  <div class="chips catrow">${["Sve", "Preporučeno", ...D.cats].map(c => `<button class="chip" data-cat="${c}" aria-pressed="${c === F.cat}">${c}</button>`).join("")}</div>
  <div id="tRes" aria-live="polite">${resultsHTML()}</div>`;
}
export function resultsHTML() {
  const fids = focus(dog()), found = findSkills(F.q), ls = (found || D.skills).filter(s => pass(s, fids)), q = F.q.trim();
  const prog = found ? findBy(D.programs, q, p => p.name + " " + p.sub).slice(0, 3) : [], pr = found ? findBy(D.problems, q, p => p.name).slice(0, 3) : [];
  const extra = prog.length || pr.length ? `<div class="list" style="margin-bottom:14px">${prog.map(p => `<button data-tprog="${p.id}">${ic("train")}<span><b>${esc(p.name)}</b><br><span class="small mute">${L("Program", "Programme")} · ${esc(p.weeks)}</span></span>${ic("next", "sp")}</button>`).join("")}${pr.map(p => `<button data-prob="${p.id}">${ic("help")}<span><b>${esc(p.name)}</b><br><span class="small mute">${L("Problem s planom rješavanja", "Problem with a step-by-step plan")}</span></span>${ic("next", "sp")}</button>`).join("")}</div>` : "";
  const head = found || active() || F.cat !== "Sve" ? `<p class="small mute" style="margin:0 0 10px">${ls.length} ${L(ls.length % 10 === 1 && ls.length % 100 !== 11 ? "vježba" : [2, 3, 4].includes(ls.length % 10) && ![12, 13, 14].includes(ls.length % 100) ? "vježbe" : "vježbi", ls.length === 1 ? "exercise" : "exercises")}</p>` : "";
  if (!ls.length) { const hid = found && found.length; return `${extra}<div class="card" style="text-align:center;padding:26px"><h3>${hid ? L("Filtri skrivaju rezultate", "Filters are hiding the results") : L("Nema takve vježbe", "No such exercise")}</h3><p class="mute">${hid ? L("Vježbe postoje, ali ne uz ove filtre.", "There are matches, but not with these filters.") : L("Probaj kraću riječ, npr. „laje”, „nokti” ili „trik”.", "Try a shorter word, such as “barks”, “nails” or “trick”.")}</p><div class="row wrapr" style="justify-content:center;margin-top:10px"><button class="btn ghost" data-tf="reset">${ic("undo")}${L("Prikaži sve vježbe", "Show all exercises")}</button>${q ? `<button class="btn ghost" data-gsearch="${esc(q)}">${ic("search")}${L("Traži u cijeloj aplikaciji", "Search the whole app")}</button>` : ""}</div></div>`; }
  return `${extra}${head}<div class="grid3">${ls.map(s => skillCard(s, fids)).join("")}</div>`;
}
/* povratna vrijednost: "render" = cijela stranica, "list" = samo rezultati */
export function filterEvent(v) {
  const [k, x] = v.split(":");
  if (k === "open") F.open = !F.open; else if (k === "clear") { F.place = F.state = ""; F.diff = 0; } else if (k === "reset") { F.q = ""; F.cat = "Sve"; F.place = F.state = ""; F.diff = 0; }
  else if (k === "diff") F.diff = +x; else if (k === "place") F.place = x; else if (k === "state") F.state = x; else if (k === "here") { F.whereNow = x; F.skip = 0; } else if (k === "skip") F.skip++;
}
export function setTQ(v) { F.q = v; if (v.trim()) F.cat = "Sve"; const el = document.getElementById("tRes"); if (!el) return; el.innerHTML = resultsHTML(); document.querySelectorAll(".catrow [data-cat]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cat === F.cat)); window.initRigs && window.initRigs(el); }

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
