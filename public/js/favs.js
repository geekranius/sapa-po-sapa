/* Favoriti: srce na svakoj vježbi, programu, vodiču, problemu i članku; popis je na #favoriti (views/favs.js).
   Zapis: fav {k: vrsta, ref: id, by: osoba, at}. Svaki ukućan ima svoje; sve ostaje na uređaju i u Driveu kućanstva. */
import { esc, D, SK, CG, FG, PR, AR, S, bus, list, save } from "./core.js";
import { L } from "./i18n.js";

const GET = {skill: id => SK[id], prog: id => D.programs.find(p => p.id === id), care: id => CG[id], fear: id => FG[id], prob: id => PR[id], art: id => AR[id]};
export const favItem = key => { const i = key.indexOf(":"), f = GET[key.slice(0, i)]; return f ? f(key.slice(i + 1)) : null; };
/* ključ → vrijeme dodavanja, za osobu koja koristi uređaj; računa se jednom do iduće izmjene zapisa */
let cache = null, who = "";
const stale = () => { cache = null; }; bus.addEventListener("saved", stale); bus.addEventListener("change", stale);
export function favMap() {
  if (cache && who === S.me) return cache;
  who = S.me; cache = new Map();
  for (const r of list("fav", r => r.by === S.me)) { const k = r.k + ":" + r.ref; if (favItem(k)) cache.set(k, Math.max(r.at || 0, cache.get(k) || 0)); }
  return cache;
}
export const isFav = key => favMap().has(key);
/* vraća true ako je sada favorit; popis se ne crta ponovno, mijenjaju se samo srca (stranica ne skače) */
export function toggleFav(key) {
  const it = favItem(key); if (!it) return null; const i = key.indexOf(":"), k = key.slice(0, i), ref = key.slice(i + 1), on = !isFav(key);
  if (on) save({id: `fav_${S.me}_${k}_${ref}`, c: "fav", k, ref, by: S.me, at: Date.now()}, true);
  else list("fav", r => r.by === S.me && r.k === k && r.ref === ref).forEach(r => save(Object.assign({}, r, {x: true}), true));   // nakon spajanja profila može ih biti više
  document.querySelectorAll("[data-fav]").forEach(b => { if (b.dataset.fav === key) b.setAttribute("aria-pressed", on); });
  return on;
}
const label = key => { const it = favItem(key) || {}; return L("Favorit: ", "Favourite: ") + (it.name || it.title || ""); };
export const favBtn = (key, cls = "") => `<button class="favb ${cls}" data-fav="${esc(key)}" aria-pressed="${isFav(key)}" aria-label="${esc(label(key))}">${window.ic("heart")}</button>`;
/* gumb „AI” uz srce: gotovo pitanje o toj stavci (askai.js) */
const askLabel = key => { const it = favItem(key) || {}; return L("Pitaj AI: ", "Ask AI: ") + (it.name || it.title || ""); };
export const askBtn = key => `<button class="favb askb" data-ask="${esc(key)}" aria-label="${esc(askLabel(key))}">AI</button>`;
/* kartica (gumb) sa srcem u kutu: gumb ne smije biti u gumbu, pa su jedan do drugoga */
export const favWrap = (key, html) => `<div class="favw">${html}<span class="favs">${askBtn(key)}${favBtn(key)}</span></div>`;
/* srce u zaglavlju otvorenog vodiča */
export function favSheet(key) {
  const b = document.getElementById("sheetFav"); if (!b) return; const on = !!(key && favItem(key)); b.hidden = !on; const a = document.getElementById("sheetAsk"); a.hidden = !on;
  if (!on) { b.removeAttribute("data-fav"); a.removeAttribute("data-ask"); return; }
  a.dataset.ask = key; a.setAttribute("aria-label", askLabel(key));
  b.dataset.fav = key; b.innerHTML = window.ic("heart"); b.setAttribute("aria-pressed", isFav(key)); b.setAttribute("aria-label", label(key));
}
