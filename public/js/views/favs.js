/* Favoriti (#favoriti): sve što je osoba označila srcem, po vrstama, zadnje dodano prvo. Pravila i zapisi: ../favs.js. */
import { $, esc, D, SK, CG, FG, PR } from "../core.js";
import { L } from "../i18n.js";
import { ic } from "../ui.js";
import { prep, search } from "../search-core.js";
import { favMap, favItem, favBtn, askBtn } from "../favs.js";
import { skillCard } from "./skillfind.js";
import { careCard, careText } from "./hygiene.js";
import { fearCard, fearText } from "./fears.js";
import { probCard } from "./train.js";

const F = {q: "", kind: ""}, SEARCH_FROM = 7;
const row = (key, attr, icon, name, sub) => `<div class="favr"><button ${attr}>${ic(icon)}<span>${esc(name)}${sub ? `<br><span class="small mute">${esc(sub)}</span>` : ""}</span></button>${askBtn(key)}${favBtn(key)}</div>`;
/* [vrsta, naziv, kartica, popis umjesto kartica, tekst za pretragu] */
const KINDS = () => [
  ["skill", L("Vježbe", "Exercises"), id => skillCard(SK[id]), false, s => (D.skillTags[s.id] || "") + " " + s.en + " " + s.why],
  ["prog", L("Programi", "Programmes"), id => { const p = favItem("prog:" + id); return row("prog:" + id, `data-tprog="${id}"`, "train", p.name, p.sub); }, true, p => p.sub + " " + p.intro],
  ["fear", L("Strahovi i fobije", "Fears and phobias"), id => fearCard(FG[id]), false, f => f.tags + " " + f.en + " " + fearText(f)],
  ["care", L("Higijena i njega", "Hygiene and care"), id => careCard(CG[id]), false, g => g.tags + " " + g.en + " " + careText(g)],
  ["prob", L("Rješavanje problema", "Problem solving"), id => probCard(PR[id]), false, p => (D.pen[p.id] || "") + " " + p.why],
  ["art", L("Članci", "Articles"), id => row("art:" + id, `data-art="${id}"`, "book", favItem("art:" + id).title), true, a => a.tags || ""]];
const all = () => [...favMap()].sort((a, b) => b[1] - a[1]).map(([key]) => { const i = key.indexOf(":"); return {key, kind: key.slice(0, i), id: key.slice(i + 1)}; });
function resHTML() {
  const K = KINDS(); let ls = all();
  if (F.q.trim()) { const by = Object.fromEntries(K.map(k => [k[0], k])), hit = new Set(search(ls.map(x => { const it = favItem(x.key); return prep({key: x.key, title: it.name || it.title, tags: by[x.kind][4](it), sub: by[x.kind][1]}); }), F.q).hits.map(h => h.it.key)); ls = ls.filter(x => hit.has(x.key)); }
  if (F.kind) ls = ls.filter(x => x.kind === F.kind);
  if (!ls.length) return `<p class="mute" style="margin-top:18px">${L("Među favoritima nema ničega za taj pojam.", "Nothing in your favourites matches that.")}</p>${F.q.trim() ? `<button class="btn ghost" data-gsearch="${esc(F.q)}">${ic("search")}${L("Traži u cijeloj aplikaciji", "Search the whole app")}</button>` : ""}`;
  return K.map(([k, name, card, flat]) => { const g = ls.filter(x => x.kind === k); return g.length ? `<section class="favg" data-favg="${k}"><h2>${name}</h2><div class="${flat ? "list" : "grid3"}">${g.map(x => card(x.id)).join("")}</div></section>` : ""; }).join("");
}
export function vFavoriti() {
  const ls = all(), kinds = KINDS().filter(k => ls.some(x => x.kind === k[0]));
  if (F.kind && !kinds.some(k => k[0] === F.kind)) F.kind = "";
  const find = ls.length >= SEARCH_FROM; if (!find) F.q = "";
  const go = (r, i, n) => `<a class="btn ghost" href="#${r}">${ic(i)}${n}</a>`;
  return `<section class="sec"><div class="wrap"><h1>${L("Favoriti", "Favourites")}</h1>
   ${ls.length ? "" : `<div class="card favempty" id="favEmpty"><img class="mascface" src="/icons/maskota-krug.webp" width="96" height="96" alt=""><h2>${L("Ovdje će biti ono što spremiš", "What you save will be here")}</h2><p class="mute">${L("Dodirni srce na vježbi, vodiču za strah ili njegu, programu, problemu ili članku. Svaki ukućan ima svoje favorite.", "Tap the heart on an exercise, a fear or care guide, a programme, a problem or an article. Everyone in the household has their own favourites.")}</p><div class="row wrapr">${go("trening", "train", L("Vježbe", "Exercises"))}${go("strahovi", "heart", L("Strahovi i fobije", "Fears and phobias"))}${go("higijena", "drop", L("Higijena i njega", "Hygiene and care"))}</div></div>`}
   ${find ? `<div class="search tsearch" style="margin-top:12px">${ic("search")}<input id="fvq" type="search" enterkeyhint="search" autocomplete="off" value="${esc(F.q)}" placeholder="${L("Traži među favoritima", "Search your favourites")}" aria-label="${L("Traži među favoritima", "Search your favourites")}"></div>` : ""}
   ${kinds.length > 1 ? `<div class="chips catrow" style="margin-top:14px" role="group" aria-label="${L("Vrsta", "Type")}"><button class="chip" data-favk="*" aria-pressed="${!F.kind}">${L("Sve", "All")}</button>${kinds.map(k => `<button class="chip" data-favk="${k[0]}" aria-pressed="${F.kind === k[0]}">${k[1]}</button>`).join("")}</div>` : ""}
   ${ls.length ? `<div id="favRes" aria-live="polite">${resHTML()}</div>` : ""}</div></section>`;
}
const refresh = () => { const r = $("#favRes"); if (r) { r.innerHTML = resHTML(); window.initRigs && window.initRigs(r); } };
export function favTabs(k) { F.kind = k === "*" ? "" : k; document.querySelectorAll("[data-favk]").forEach(b => b.setAttribute("aria-pressed", b.dataset.favk === (F.kind || "*"))); refresh(); }
export function setFavQ(q) { F.q = q; refresh(); }
