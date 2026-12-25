/* Hrana, obroci, težina, zdravlje (veterinar, putovnica), podsjetnici */
import { $, esc, S, list, get, save, dog, person, people, local, dkey, hm, dHR, dShort, DAY, pad, num, ageM, stageOf, size, uid, plural, grp } from "../core.js";
import { t, L, breedName, APP_NAME } from "../i18n.js";
import { calendarSync, calendarOff, calendarState, calendarText } from "../gcal.js";
import { ic, toast, openSheet, closeSheet, attachBtn, mediaThumbs, addMedia, hydrate, confirmBox } from "../ui.js";
import { ask, aiReady, parseJson, fileToDataUrl } from "../ai.js";
import { DATE_HINTS, PASSPORT_LAYOUT, dateIssues, parseDmy, isoOk, checkRecs, fromText, fmtD } from "../docdates.js";
import { autoShare, sysShare, tgReady, tgSend } from "../share.js";
import { canScan, scanBarcode } from "../barcode.js";
import { stock, kgTxt } from "./shop.js";
import { vets, vetOf, vetName, mainVet, vetText } from "../vet-core.js";
import { vetEvents } from "./vets.js";
import { starTag, foodSection, bindFoodSection, switchCard, openSwitch, startSwitch, rxList, signsTxt } from "./foods.js";

const DAYS = ["Pon","Uto","Sri","Čet","Pet","Sub","Ned"];
const wd = t => (new Date(t).getDay() + 6) % 7;
export const foodName = f => f ? (f.brand ? f.brand + " · " : "") + f.name : t("Obrok");
const foodImg = (f, cls = "fimg") => f && f.img ? `<img class="${cls}" alt="" data-media="${esc(f.img)}">` : f && f.imgUrl && /^https:\/\//.test(f.imgUrl) ? `<img class="${cls}" alt="" src="${esc(f.imgUrl)}" referrerpolicy="no-referrer">` : `<span class="${cls} ph">${ic("food")}</span>`;
export const remsToday = d => {
  const k = dkey(Date.now()), w = wd(Date.now());
  return list("rem", r => r.dog === d.id && r.active !== false
    && (r.date ? r.date === k : (!r.days || !r.days.length || r.days.includes(w)) && (!r.from || k >= r.from) && (!r.until || k <= r.until))
    && (!r.who || !r.who.length || r.who.includes(S.me))).sort((a,b) => (a.time||"").localeCompare(b.time||""));
};

/* ---------- HRANA ---------- */
export function vHrana() {
  const d = dog(), foods = list("food").sort((a,b) => (b.used||0) - (a.used||0)), plan = list("rem", r => r.dog === d.id && r.kind === "feed" && r.active !== false).sort((a,b) => a.time.localeCompare(b.time));
  const today = list("meal", r => r.dog === d.id && dkey(r.at) === dkey(Date.now()));
  const stats = foods.map(f => { const ms = list("meal", m => m.food === f.id && m.given); if (!ms.length) return null;
    const pct = ms.reduce((a,m) => a + Math.min(1, (m.eaten === "all" ? m.given : m.eaten === "none" ? 0 : (m.eatenG||0)) / m.given), 0) / ms.length;
    return {f, n: ms.length, pct, refused: ms.filter(m => m.eaten === "none").length}; }).filter(Boolean).sort((a,b) => b.pct - a.pct);
  const w = list("weight", r => r.dog === d.id).sort((a,b) => a.at - b.at);
  return `<section class="sec"><div class="wrap"><div class="row wrapr"><h1>Hrana</h1><span class="sp"><button class="btn" id="mealAdd">${ic("plus")}Zabilježi obrok</button></span></div>
  ${switchCard(true)}<div class="grid2" style="margin-top:16px"><div>
    <h2>Raspored obroka</h2><p class="small mute">Svaki obrok ima podsjetnik. Uključi Google kalendar u Postavkama da podsjetnici stižu na mobitel i kad je aplikacija zatvorena.</p>
    <div class="list">${plan.map(r => { const lg = today.find(m => m.plan === r.id); const f = get(r.food);
      return `<button data-meal-plan="${r.id}"><span class="timebig">${esc(r.time)}</span><span>${esc(foodName(f))}${r.grams ? " · " + r.grams + " g" : ""}<br><span class="small mute">${lg ? eatenTxt(lg) : "Danas još nije zabilježeno"}</span></span>${lg ? ic("check","sp ok") : ic("next","sp")}</button>`; }).join("") || `<p class="mute">Još nema rasporeda.</p>`}</div>
    <div class="row wrapr" style="margin-top:10px"><button class="btn ghost sm" id="planAdd">${ic("bell")}Dodaj vrijeme obroka</button></div>
    <h2 style="margin-top:24px">Danas</h2>
    <div class="list">${today.sort((a,b) => b.at - a.at).map(m => `<button data-meal="${m.id}">${foodImg(get(m.food), "fimg sm")}<span>${hm(m.at)} · ${esc(foodName(get(m.food)))}<br><span class="small mute">${eatenTxt(m)}</span></span>${ic("next","sp")}</button>`).join("") || `<p class="mute">Nema zapisa za danas.</p>`}</div>
  </div><div>
    <h2>Moja hrana</h2>
    <div class="foods">${foods.map(f => `<button class="food" data-food="${f.id}">${foodImg(f)}<b>${esc(f.name)}</b><span class="small mute">${esc(f.brand||"")}${f.kcal ? " · " + f.kcal + " kcal/100 g" : ""}</span>${starTag(f.id)}</button>`).join("")}
    <button class="food add" id="foodAdd">${ic("plus")}<b>Dodaj hranu</b><span class="small mute">Pretraga, barkod ili ručno</span></button></div>
    <div class="row wrapr" style="margin-top:10px"><button class="btn ghost sm" id="swNew">${ic("sync")}${L("Prijelaz na novu hranu", "Switch to a new food")}</button></div>
    ${stats.length ? `<h3 style="margin-top:20px">Što voli</h3><div class="bars">${stats.map(s => `<div class="r"><span>${esc(s.f.name)}</span><span class="meter"><i style="width:${Math.round(s.pct*100)}%"></i></span><span>${Math.round(s.pct*100)}%</span></div>`).join("")}</div><p class="small mute">Prosječno pojedeno od ponuđenog. ${stats.filter(s => s.refused).map(s => `${esc(s.f.name)}: odbio ${s.refused}×`).join(" · ")}</p>` : ""}
  </div></div></div></section>
  <section class="sec"><div class="wrap grid2"><div class="card w"><div class="row"><h2>Težina</h2><button class="btn ghost sm sp" id="wAdd">${ic("scale")}Upiši</button></div>${weightChart(w)}
   ${w.length ? `<p class="small mute">Zadnje: <b>${num(w[w.length-1].kg)} kg</b> (${dHR(w[w.length-1].at)})</p>` : `<p class="small mute">Upiši težinu za preporuku količine hrane.</p>`}</div>
   <div class="card"><h2>Koliko hrane?</h2>${calcHtml(d, w[w.length-1], foods)}</div></div></section>`;
}
const eatenTxt = m => ({all:"Pojeo sve", part:`Pojeo dio (${m.eatenG||0} od ${m.given} g)`, none:"Nije jeo", later:"Ostavio za kasnije"}[m.eaten] || "") + (m.laterAt ? " · dojeo u " + hm(m.laterAt) : "") + (m.given && m.eaten === "all" ? ` · ${m.given} g` : "");
function weightChart(w) {
  if (w.length < 2) return `<div class="track empty">${ic("scale")}<span class="small mute">Za graf trebaju barem dva mjerenja</span></div>`;
  const xs = w.map(r => r.at), ys = w.map(r => r.kg), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - .5, y1 = Math.max(...ys) + .5;
  const X = t => 44 + (t - x0) / Math.max(1, x1 - x0) * 264, Y = v => 150 - (v - y0) / (y1 - y0) * 130;
  return `<svg class="track" viewBox="0 0 320 170" role="img" aria-label="Graf težine"><path d="${w.map((r,i) => (i?"L":"M") + X(r.at).toFixed(1) + " " + Y(r.kg).toFixed(1)).join(" ")}" fill="none" stroke="var(--coral)" stroke-width="3"/>${w.map(r => `<circle cx="${X(r.at).toFixed(1)}" cy="${Y(r.kg).toFixed(1)}" r="4" fill="var(--coral)"/>`).join("")}
   <text x="4" y="${Y(y1-.5)+4}" font-size="12" fill="currentColor">${num(y1-.5, 1)}</text><text x="4" y="${Y(y0+.5)+4}" font-size="12" fill="currentColor">${num(y0+.5, 1)}</text></svg>`;
}
/* procjena energije: RER = 70 × kg^0,75; MER = RER × faktor (smjernice WSAVA/NRC, približno) */
function factor(d) {
  const m = ageM(d), sg = stageOf(d).id;
  if (m < 4) return [3, "štene do 4 mjeseca"];
  if (sg === "mlado" || sg === "adolescent") return [2, "mladi pas u rastu"];
  if (sg === "senior") return [1.4, "stariji pas"];
  return d.neut ? [1.6, "odrasli, kastriran"] : [1.8, "odrasli, nekastriran"];
}
function calcHtml(d, w, foods) {
  if (!w) return `<p class="mute">Upiši težinu psa.</p>`;
  const [f, why] = factor(d), act = local.get("actF", 1), kcal = Math.round(70 * Math.pow(w.kg, .75) * f * act);
  const main = foods.filter(x => x.kcal && x.type !== "treat");
  return `<p>Procjena za ${esc(d.name)} (${num(w.kg)} kg, ${why}): <b>oko ${kcal} kcal dnevno</b>.</p>
   <label class="f" for="actF">Aktivnost</label><select id="actF">${[[.8,"Mirniji / gubitak težine"],[1,"Uobičajena"],[1.2,"Vrlo aktivan"],[1.5,"Sportski / radni"]].map(o => `<option value="${o[0]}" ${o[0]==act?"selected":""}>${o[1]}</option>`).join("")}</select>
   ${main.length ? `<div class="list" style="margin-top:10px">${main.map(x => `<div class="li"><span>${esc(x.name)}</span><b class="sp">${Math.round(kcal / x.kcal * 100)} g/dan</b></div>`).join("")}</div>` : `<p class="small mute" style="margin-top:8px">Dodaj hranu s kalorijama (kcal/100 g) za izračun grama.</p>`}
   <p class="small mute" style="margin-top:8px">Procjena prema formuli za energetske potrebe (RER × faktor). Poslastice najviše 10% dnevnih kalorija. Uvijek usporedi s deklaracijom i prati težinu; ako se mijenja, prilagodi za 10%. Za pse s bolestima pitaj veterinara.</p>
   <button class="btn ghost sm" id="aiFood" style="margin-top:8px">${ic("chat")}AI preporuka hrane i količine</button>`;
}
export function careEvents(t, ds) {
  if (vetEvents(ds)) return false;
  if (ds.food) { openFood(ds.food); return false; }
  if (ds.meal) { mealSheet(get(ds.meal)); return false; }
  if (ds.mealPlan) { const r = get(ds.mealPlan); const lg = list("meal", m => m.plan === r.id && dkey(m.at) === dkey(Date.now()))[0]; mealSheet(lg || {plan: r.id, food: r.food, given: r.grams}); return false; }
  if (ds.vet) { vetSheet(get(ds.vet)); return false; }
  if (ds.vetNew) { vetSheet({kind: ds.vetNew}); return false; }
  if (ds.foodsw) { openSwitch(ds.foodsw); return false; }
  if (ds.rem) { const r = get(ds.rem); if (r.vetc && vetEvents({appt: r.id})) return false; if (!(r.sw && openSwitch(r.sw))) remSheet(r); return false; }
  return false;
}
export function bindHrana() {
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  on("#mealAdd", () => mealSheet({}));
  on("#foodAdd", foodAddSheet);
  on("#swNew", () => startSwitch());
  on("#planAdd", () => remSheet({kind:"feed", time:"08:00", title:"Obrok"}));
  on("#wAdd", weightSheet);
  if ($("#actF")) $("#actF").onchange = e => { local.set("actF", +e.target.value); window.APP.render(); };
  on("#aiFood", aiFood);
}
export function mealSheet(m) {
  const d = dog(), foods = list("food").sort((a,b) => (b.used||0) - (a.used||0)), isNew = !m.id;
  let sel = m.food || (foods[0] && foods[0].id) || "";
  openSheet(isNew ? "Zabilježi obrok" : "Obrok", `<form id="mf">
   <label class="f">Hrana</label><div class="foods sel">${foods.map(f => `<button type="button" class="food" data-pick="${f.id}" aria-pressed="${f.id===sel}">${foodImg(f)}<b>${esc(f.name)}</b><span class="small mute">${esc(f.brand||"")}</span></button>`).join("")}<button type="button" class="food add" id="mfNewFood">${ic("plus")}<b>Nova hrana</b></button></div>
   <div class="two"><div><label class="f" for="mfTime">Vrijeme</label><input type="time" id="mfTime" value="${hm(m.at || Date.now())}"></div><div><label class="f" for="mfG">Dano (g)</label><input type="number" inputmode="numeric" id="mfG" value="${esc(m.given||"")}" placeholder="npr. 150"></div></div>
   <label class="f">Je li pojeo?</label><div class="chips">${[["all","Sve"],["part","Dio"],["none","Ništa"],["later","Kasnije"]].map(o => `<button type="button" class="chip" data-eat="${o[0]}" aria-pressed="${(m.eaten||"all")===o[0]}">${o[1]}</button>`).join("")}</div>
   <div id="mfPart" style="display:${m.eaten==="part"?"block":"none"}"><label class="f" for="mfEG">Koliko je pojeo (g)</label><input type="number" inputmode="numeric" id="mfEG" value="${esc(m.eatenG||"")}"></div>
   ${m.eaten === "later" && !m.laterAt ? `<button type="button" class="btn ghost" id="mfLater" style="margin-top:10px">${ic("check")}Dojeo je sada</button>` : ""}
   <label class="f" for="mfNote">Bilješka</label><input type="text" id="mfNote" value="${esc(m.note||"")}" placeholder="npr. dodao malo tople vode">
   ${m.media && m.media.length ? mediaThumbs(m.media) : ""}
   <div class="row wrapr" style="margin-top:16px"><button class="btn" type="submit">${ic("check")}Spremi</button>${attachBtn("meal-form")}${!isNew ? `<button type="button" class="btn ghost" id="mfDel">${ic("trash")}Obriši</button>` : ""}</div></form>`);
  let eaten = m.eaten || "all", media = (m.media || []).slice();
  window.APP.pendingAttach = ids => { media.push(...ids); toast("check", "Priloženo"); };
  $("#sheetBody").querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { sel = b.dataset.pick; $("#sheetBody").querySelectorAll("[data-pick]").forEach(x => x.setAttribute("aria-pressed", x.dataset.pick === sel)); const f = get(sel); if (!$("#mfG").value && f && f.portion) $("#mfG").value = f.portion; });
  $("#sheetBody").querySelectorAll("[data-eat]").forEach(b => b.onclick = () => { eaten = b.dataset.eat; $("#sheetBody").querySelectorAll("[data-eat]").forEach(x => x.setAttribute("aria-pressed", x.dataset.eat === eaten)); $("#mfPart").style.display = eaten === "part" ? "block" : "none"; });
  $("#mfNewFood").onclick = foodAddSheet;
  if ($("#mfLater")) $("#mfLater").onclick = () => { save(Object.assign({}, m, {laterAt: Date.now()})); toast("check", "Zabilježeno"); closeSheet(); };
  if ($("#mfDel")) $("#mfDel").onclick = () => { save(Object.assign({}, m, {x:true})); closeSheet(); };
  /* obrok se može zabilježiti i bez odabrane hrane (npr. prvi dan, prije unosa hrane) */
  $("#mf").onsubmit = e => { e.preventDefault();
    const [h, mi] = $("#mfTime").value.split(":").map(Number); const base = new Date(m.at || Date.now()); base.setHours(h, mi, 0, 0);
    const r = save(Object.assign({c:"meal", dog: d.id}, m, {at: base.getTime(), food: sel, given: +$("#mfG").value || 0, eaten, eatenG: eaten === "part" ? +$("#mfEG").value || 0 : eaten === "all" ? +$("#mfG").value || 0 : 0, note: $("#mfNote").value, media}));
    const f = get(sel); if (f) save(Object.assign({}, f, {used: (f.used||0) + (isNew ? 1 : 0), portion: r.given || f.portion}), true);
    window.APP.pendingAttach = null; toast("check", "Obrok zabilježen"); closeSheet(); };
}
/* zaliha: koliko je ostalo prema obrocima od otvaranja pakiranja (Kupnja i cijene prikazuje i najjeftiniju ponudu) */
function stockInfo(f) { const st = stock(f); if (!st) return `<p class="small mute">${L("Upiši pakiranje i datum otvaranja, pa ćemo računati koliko je hrane ostalo.", "Enter the bag size and the opening date and we’ll work out how much food is left.")}</p>`;
  return `<p class="small">${st.days != null ? L(`Ostalo oko ${kgTxt(st.left)}, dovoljno za još oko ${st.days} ${st.days % 10 === 1 && st.days % 100 !== 11 ? "dan" : "dana"}.`, `About ${kgTxt(st.left)} left, enough for about ${st.days} more day${st.days === 1 ? "" : "s"}.`) : L(`Ostalo oko ${kgTxt(st.left)}.`, `About ${kgTxt(st.left)} left.`)}</p>`; }
export function openFood(id) {
  const f = get(id); if (!f) return;
  const ms = list("meal", m => m.food === id).sort((a,b) => b.at - a.at);
  openSheet(f.name, `<div class="row">${foodImg(f, "fimg big")}<div><h2>${esc(f.name)}</h2><p class="mute">${esc(f.brand||"")} · ${esc({dry:"Suha",wet:"Mokra",raw:"Sirova",treat:"Poslastica",home:"Domaća"}[f.type]||"")}</p></div></div>
   <form id="ff"><div class="two"><div><label class="f" for="ffK">kcal / 100 g</label><input type="number" inputmode="decimal" id="ffK" value="${esc(f.kcal||"")}"></div><div><label class="f" for="ffP">Uobičajena porcija (g)</label><input type="number" inputmode="numeric" id="ffP" value="${esc(f.portion||"")}"></div></div>
   <label class="f" for="ffN">Bilješka (sastav, gdje kupujemo…)</label><input type="text" id="ffN" value="${esc(f.note||"")}">
   <div class="two"><div><label class="f" for="ffPack">${L("Pakiranje (kg)", "Bag size (kg)")}</label><input type="number" inputmode="decimal" step="0.1" min="0" id="ffPack" value="${esc(f.pack||"")}"></div><div><label class="f" for="ffPackAt">${L("Otvoreno (datum)", "Opened (date)")}</label><input type="date" id="ffPackAt" value="${f.packAt ? dkey(f.packAt) : ""}"></div></div>
   ${stockInfo(f)}
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">Spremi</button><button class="btn ghost" type="button" id="ffPrice">${ic("bell")}${L("Prati cijenu", "Track the price")}</button><button class="btn ghost" type="button" id="ffDel">${ic("trash")}Ukloni</button></div></form>
   ${foodSection(f)}
   <h3 style="margin-top:18px">Povijest (${ms.length})</h3><div class="list">${ms.slice(0, 20).map(m => `<div class="li"><span>${dShort(m.at)} ${hm(m.at)}</span><span class="sp small">${eatenTxt(m)}</span></div>`).join("")}</div>`);
  $("#ff").onsubmit = e => { e.preventDefault(); const pd = $("#ffPackAt").value; save(Object.assign({}, f, {kcal: +$("#ffK").value || 0, portion: +$("#ffP").value || 0, note: $("#ffN").value, pack: +$("#ffPack").value || 0, packAt: pd ? new Date(pd + "T08:00").getTime() : (+$("#ffPack").value ? f.packAt || Date.now() : 0)})); toast("check","Spremljeno"); };
  bindFoodSection(f);
  $("#ffDel").onclick = () => { save(Object.assign({}, f, {x:true})); closeSheet(); };
  $("#ffPrice").onclick = () => { closeSheet(); location.hash = "#kupnja"; import("./shop.js").then(m => setTimeout(() => m.openAdd({name: (f.brand ? f.brand + " " : "") + f.name, barcode: f.barcode || "", food: f.id}), 300)); };
}
async function offFetch(url) {
  let r; try { r = await fetch(url); } catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(url)); }
  if (!r.ok) throw new Error("Pretraga nije uspjela"); return r.json();
}
const OFF = "https://world.openpetfoodfacts.org";
const offMap = p => ({name: p.product_name || p.generic_name || "Bez imena", brand: (p.brands || "").split(",")[0], img: p.image_front_small_url || p.image_front_url || "", kcal: Math.round((p.nutriments && (p.nutriments["energy-kcal_100g"] || (p.nutriments["energy_100g"] ? p.nutriments["energy_100g"]/4.184 : 0))) || 0), code: p.code, qty: p.quantity || ""});
export function foodAddSheet() {
  openSheet("Dodaj hranu", `<div class="seg" role="group"><button data-fm="s" aria-pressed="true">Pretraga</button><button data-fm="b" aria-pressed="false">Barkod</button><button data-fm="m" aria-pressed="false">Ručno</button></div>
   <div id="fmBody" style="margin-top:14px"></div>`);
  const body = $("#fmBody");
  const mode = m => { $("#sheetBody").querySelectorAll("[data-fm]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fm === m));
    if (m === "s") { body.innerHTML = `<div class="search">${ic("search")}<input id="fsQ" type="search" placeholder="npr. Brit Care salmon, Josera, Royal Canin…" aria-label="Pretraži hranu"></div><p class="small mute" style="margin-top:6px">Baza Open Pet Food Facts (otvorena, besplatna). Slika i kalorije preuzimaju se automatski ako postoje.</p><div id="fsR" style="margin-top:10px"></div>`;
      let tm; $("#fsQ").oninput = e => { clearTimeout(tm); tm = setTimeout(() => search(e.target.value), 500); }; $("#fsQ").focus(); }
    if (m === "b") { body.innerHTML = `<p class="small">Skeniraj barkod s pakiranja ili ga upiši.</p><video id="bcV" playsinline muted style="width:100%;border-radius:14px;display:none"></video><div class="row wrapr" style="margin-top:8px">${canScan() ? `<button class="btn" id="bcScan">${ic("camera")}Skeniraj</button>` : ""}<input type="text" inputmode="numeric" id="bcIn" placeholder="Barkod (EAN)" style="max-width:220px"><button class="btn ghost" id="bcGo">Traži</button></div><div id="fsR" style="margin-top:10px"></div>`;
      $("#bcGo").onclick = () => byCode($("#bcIn").value.trim()); if ($("#bcScan")) $("#bcScan").onclick = scan; }
    if (m === "m") { body.innerHTML = manualForm(); bindManual(); }
  };
  $("#sheetBody").querySelectorAll("[data-fm]").forEach(b => b.onclick = () => mode(b.dataset.fm));
  mode("s");
  async function search(qs) {
    const R = $("#fsR"); if (!qs || qs.length < 3) { R.innerHTML = ""; return; } R.innerHTML = `<p class="mute">Tražim…</p>`;
    try { const j = await offFetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(qs)}&search_simple=1&action=process&json=1&page_size=24&fields=code,product_name,generic_name,brands,image_front_small_url,image_front_url,nutriments,quantity`);
      results((j.products || []).map(offMap)); } catch (e) { R.innerHTML = `<p class="mute">Pretraga trenutno ne radi. Dodaj hranu ručno.</p>`; }
  }
  async function byCode(code) { if (!/^\d{6,14}$/.test(code)) { toast("alert", "Neispravan barkod"); return; }
    try { const j = await offFetch(`${OFF}/api/v2/product/${code}.json`); if (j.product) results([offMap(Object.assign({code}, j.product))]); else { $("#fsR").innerHTML = `<p>Proizvod nije u bazi.</p><button class="btn ghost" id="toMan">Dodaj ručno s barkodom</button>`; $("#toMan").onclick = () => { body.innerHTML = manualForm({barcode: code}); bindManual(); }; } } catch (e) { toast("alert", "Greška pri traženju"); } }
  function scan() { scanBarcode($("#bcV"), code => { $("#bcIn").value = code; byCode(code); }); }   /* BarcodeDetector ili ZXing (iPhone) */
  function results(items) {
    const R = $("#fsR");
    R.innerHTML = items.length ? `<div class="foods">${items.map((p,i) => `<button class="food" data-res="${i}">${p.img ? `<img class="fimg" alt="" src="${esc(p.img)}" referrerpolicy="no-referrer">` : `<span class="fimg ph">${ic("food")}</span>`}<b>${esc(p.name)}</b><span class="small mute">${esc(p.brand)}${p.kcal ? " · " + p.kcal + " kcal" : ""}${p.qty ? " · " + esc(p.qty) : ""}</span></button>`).join("")}</div>` : `<p class="mute">Nema rezultata. Probaj drugi naziv ili dodaj ručno.</p>`;
    R.querySelectorAll("[data-res]").forEach(b => b.onclick = () => addOff(items[+b.dataset.res]));
  }
  async function addOff(p) {
    let img = "";
    if (p.img) { try { let r; try { r = await fetch(p.img); } catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(p.img)); } if (r.ok) { const b = await r.blob(); img = (await addMedia(new File([b], "hrana.jpg", {type: b.type || "image/jpeg"}), {purpose:"food"})).id; } } catch (e) {} }
    const f = save({c:"food", name: p.name, brand: p.brand, kcal: p.kcal, barcode: p.code, img, imgUrl: img ? "" : p.img, type: "dry", src: "openpetfoodfacts"});
    toast("check", "Dodano: " + f.name); closeSheet();
  }
}
function manualForm(v = {}) {
  return `<form id="fmM"><label class="f" for="fmN">Naziv</label><input type="text" id="fmN" value="${esc(v.name||"")}" required>
   <div class="two"><div><label class="f" for="fmB">Proizvođač</label><input type="text" id="fmB" value="${esc(v.brand||"")}"></div><div><label class="f" for="fmT">Vrsta</label><select id="fmT">${[["dry","Suha"],["wet","Mokra"],["raw","Sirova"],["home","Domaća"],["treat","Poslastica"]].map(o => `<option value="${o[0]}">${o[1]}</option>`).join("")}</select></div></div>
   <div class="two"><div><label class="f" for="fmK">kcal / 100 g</label><input type="number" inputmode="decimal" id="fmK"></div><div><label class="f" for="fmBc">Barkod</label><input type="text" inputmode="numeric" id="fmBc" value="${esc(v.barcode||"")}"></div></div>
   <label class="f">Fotografija</label><input type="file" accept="image/*" id="fmImg">
   <button class="btn" type="submit" style="margin-top:14px">Spremi hranu</button></form>`;
}
function bindManual() {
  $("#fmM").onsubmit = async e => { e.preventDefault(); let img = ""; const fl = $("#fmImg").files[0]; if (fl) img = (await addMedia(fl, {purpose:"food"})).id;
    save({c:"food", name: $("#fmN").value.trim(), brand: $("#fmB").value.trim(), type: $("#fmT").value, kcal: +$("#fmK").value || 0, barcode: $("#fmBc").value.trim(), img}); toast("check","Hrana dodana"); closeSheet(); };
}
function weightSheet() {
  openSheet("Težina", `<form id="wf"><div class="two"><div><label class="f" for="wfK">Težina (kg)</label><input type="number" inputmode="decimal" step="0.1" id="wfK" required></div><div><label class="f" for="wfD">Datum</label><input type="date" id="wfD" value="${dkey(Date.now())}"></div></div>
   <label class="f" for="wfB">Tjelesna kondicija (1–9, po želji)</label><select id="wfB"><option value="">–</option>${[1,2,3,4,5,6,7,8,9].map(i => `<option>${i}</option>`).join("")}</select><p class="small mute">4–5 je idealno: rebra se lako napipaju, struk se vidi odozgo.</p>
   <button class="btn" type="submit" style="margin-top:12px">Spremi</button></form>`);
  $("#wf").onsubmit = e => { e.preventDefault(); save({c:"weight", dog: dog().id, at: new Date($("#wfD").value + "T12:00:00").getTime(), kg: parseFloat(String($("#wfK").value).replace(",", ".")), bcs: +$("#wfB").value || 0}); toast("check","Težina upisana"); closeSheet(); };
}
async function aiFood() {
  if (!aiReady()) { toast("alert", "Spoji AI u Postavkama"); location.hash = "#postavke"; return; }
  const d = dog(), w = list("weight", r => r.dog === d.id).sort((a,b) => a.at - b.at).slice(-6), foods = list("food");
  const meals = list("meal", r => r.dog === d.id && r.at > Date.now() - 30*DAY);
  const ctxt = `Pas: ${d.name}, ${d.breed}, ${size(d).name}, dob ${Math.round(ageM(d))} mj., faza ${stageOf(d).name}, ${d.neut ? "kastriran" : "nekastriran"}. Težine: ${w.map(x => dkey(x.at) + " " + x.kg + " kg" + (x.bcs ? " BCS " + x.bcs : "")).join("; ") || "nepoznato"}.
Hrana: ${foods.map(f => `${foodName(f)} (${f.type||"?"}, ${f.kcal||"?"} kcal/100 g)`).join("; ") || "nema"}.
Obroci zadnjih 30 dana: ${meals.length}; prosječno dano ${meals.length ? Math.round(meals.reduce((a,m) => a + (m.given||0), 0) / Math.max(1, new Set(meals.map(m => dkey(m.at))).size)) : 0} g/dan; odbijeni obroci: ${meals.filter(m => m.eaten === "none").length}.`;
  openSheet("AI preporuka hrane", `<div class="msg" id="aiOut">Razmišljam…</div>`);
  try { const r = await ask([{role:"user", content: ctxt + "\n\nPreporuči dnevnu količinu (kcal i grame za navedenu hranu), broj obroka, vrstu hrane prikladnu za ovog psa i na što paziti. Navedi da je to procjena i kada ići veterinaru."}]);
    const { fillMsg } = await import("./learn.js"); fillMsg($("#aiOut"), r); } catch (e) { $("#aiOut").textContent = "Greška: " + e.message; }
}

/* ---------- ZDRAVLJE ---------- */
export const VK = {vaccine:"Cijepljenje", flea:"Buhe i krpelji", deworm:"Unutarnji paraziti", collar:"Antiparazitska ogrlica", visit:"Pregled", med:"Lijek / terapija", surgery:"Zahvat", test:"Nalaz", doc:"Dokument"};
const PRESETS = [
 ["vaccine","Bjesnoća",365],["vaccine","Kombinirano cjepivo (DHPPi + L)",365],["flea","Ampula protiv buha i krpelja",30],["flea","Tableta protiv buha i krpelja",30],
 ["collar","Ogrlica protiv buha i krpelja",240],["deworm","Tableta protiv unutarnjih parazita",90],["visit","Godišnji pregled",365],["med","Lijek",0]
];
/* naziv iz brzog dodavanja sprema se kao hrvatski ključ (isti zapis na svim jezicima kućanstva), prikazuje se preveden */
const presetKey = s => (PRESETS.find(p => p[1] === s || t(p[1]) === s) || [, s])[1];
const dueCls = due => !due ? "" : due < dkey(Date.now()) ? "c" : due <= dkey(Date.now() + 14*DAY) ? "b" : "";
export function vZdravlje() {
  const d = dog(), recs = list("vet", r => r.dog === d.id).sort((a,b) => (b.date||"").localeCompare(a.date||""));
  const due = recs.filter(r => r.due && !r.doneNext).sort((a,b) => a.due.localeCompare(b.due));
  const latestByTitle = {}; due.forEach(r => { const k = r.kind + "|" + norm2(r.title); if (!latestByTitle[k] || latestByTitle[k].date < r.date) latestByTitle[k] = r; });
  const upcoming = Object.values(latestByTitle).sort((a,b) => a.due.localeCompare(b.due));
  return `<section class="sec"><div class="wrap"><div class="row wrapr"><h1>Zdravlje</h1><span class="sp row wrapr"><a class="btn" href="#karta">${ic("doc")}Karta za veterinara</a><button class="btn ghost" id="scanPass">${ic("camera")}Skeniraj putovnicu</button><button class="btn ghost" id="docUp">${ic("upload")}${L("Učitaj dokument", "Add a document")}</button></span></div>
  <div class="grid2" style="margin-top:16px"><div>
   <h2>Rokovi</h2><div class="list">${upcoming.map(r => `<button data-vet="${r.id}"><span class="tag ${dueCls(r.due)}">${r.due < dkey(Date.now()) ? "Isteklo" : dShort(r.due)}</span><span>${esc(r.title)}<br><span class="small mute">${esc(VK[r.kind]||"")} · zadnje ${r.date ? dHR(r.date) : "?"}</span></span>${ic("next","sp")}</button>`).join("") || `<p class="mute">Nema rokova. Dodaj cijepljenje ili antiparazitik.</p>`}</div>
   <a class="card row" href="#veterinari" style="margin-top:18px;text-decoration:none;color:inherit">${ic("steth")}<span><b>${L("Veterinari", "Vets")}</b><br><span class="small mute">${mainVet(d) ? `<span translate="no">${esc(vetText(d))}</span>` : L("Kontakti, termini, posjeti i računi", "Contacts, appointments, visits and invoices")}</span></span>${ic("next", "sp")}</a>
   <a class="card row" href="#higijena" style="margin-top:12px;text-decoration:none;color:inherit">${ic("drop")}<span><b>${L("Higijena i njega", "Hygiene and care")}</b><br><span class="small mute">${L("Uši, zubi, nokti, kupanje, krpelji: korak po korak", "Ears, teeth, nails, baths, ticks: step by step")}</span></span>${ic("next", "sp")}</a>
   <h2 style="margin-top:22px">Brzo dodaj</h2><div class="chips">${PRESETS.map((p,i) => `<button class="chip" data-preset="${i}">${esc(p[1])}</button>`).join("")}<button class="chip" data-vet-new="visit">Drugo…</button></div>
  </div><div>
   <h2>Povijest</h2><div class="list">${recs.map(r => `<button data-vet="${r.id}"><span class="small mute" style="min-width:5.5em">${r.date ? dHR(r.date) : ""}</span><span>${esc(r.title)}<br><span class="small mute">${esc(t(VK[r.kind]||""))}${r.product ? " · " + esc(r.product) : ""}${vetName(r) ? ` · <span translate="no">${esc(vetName(r))}</span>` : ""}${r.media && r.media.length ? " · " + r.media.length + " " + plural(r.media.length, "prilog", "priloga", "priloga") : ""}</span></span>${ic("next","sp")}</button>`).join("") || `<p class="mute">Još nema zapisa.</p>`}</div>
  </div></div></div></section>`;
}
const norm2 = s => String(s||"").toLowerCase().trim();
export function bindZdravlje() {
  if ($("#scanPass")) $("#scanPass").onclick = scanPassport;
  if ($("#docUp")) $("#docUp").onclick = () => import("../aiflow.js").then(m => m.docSheet());
  document.querySelectorAll("[data-preset]").forEach(b => b.onclick = () => { const p = PRESETS[+b.dataset.preset]; vetSheet({kind: p[0], title: p[1], days: p[2]}); });
}
export function vetSheet(v) {
  const d = dog(), isNew = !v.id, today = dkey(Date.now());
  const due = v.due || (v.days ? dkey(Date.now() + v.days*DAY) : "");
  let media = (v.media || []).slice(), inv = (v.inv || []).slice();
  /* veterinar: spremljeni kontakt, ili slobodan tekst (stariji zapisi, ambulanta bez kontakta) */
  const vs = vets(), own = v.id || v.vetId || v.clinic ? vetOf(v) : /^(visit|surgery|test|vaccine)$/.test(v.kind || "visit") ? mainVet(d) : null;
  const clinic = own ? "" : v.clinic || (isNew && !vs.length ? d.vet : "") || "", pick = own ? own.id : clinic ? "other" : "";
  const DET = /^(visit|surgery|test|med)$/, hasDet = v.why || v.done || v.dx || v.advice, area = (id, l, x) => `<label class="f" for="${id}">${l}</label><textarea id="${id}" rows="2">${esc(x || "")}</textarea>`;
  const pics = () => { const o = media.filter(id => !inv.includes(id)), i = media.filter(id => inv.includes(id)); return (o.length ? mediaThumbs(o) : "") + (i.length ? `<p class="small mute" style="margin:8px 0 0">${L("Računi", "Invoices")}</p><div id="vfInv">${mediaThumbs(i)}</div>` : ""); };
  openSheet(isNew ? "Novi zapis" : v.title, `<form id="vf">
   <div class="two"><div><label class="f" for="vfK">Vrsta</label><select id="vfK">${Object.entries(VK).map(([k,n]) => `<option value="${k}" ${k===(v.kind||"visit")?"selected":""}>${n}</option>`).join("")}</select></div><div><label class="f" for="vfT">Naziv</label><input type="text" id="vfT" value="${esc(t(v.title||"")||"")}" ${DET.test(v.kind || "visit") ? "" : "required"}></div></div>
   <div class="two"><div><label class="f" for="vfD">Datum</label><input type="date" id="vfD" value="${esc(v.date||today)}"></div><div><label class="f" for="vfDue">Sljedeći rok / vrijedi do</label><input type="date" id="vfDue" value="${esc(due)}"></div></div>
   <div class="two"><div><label class="f" for="vfP">Preparat</label><input type="text" id="vfP" value="${esc(v.product||"")}"></div><div><label class="f" for="vfB">Serija (lot)</label><input type="text" id="vfB" value="${esc(v.batch||"")}"></div></div>
   <div class="two"><div><label class="f" for="${vs.length ? "vfV" : "vfC"}">Ambulanta / veterinar</label>${vs.length ? `<select id="vfV"><option value="">–</option>${vs.map(x => `<option value="${x.id}" ${x.id === pick ? "selected" : ""} translate="no">${esc(x.name)}</option>`).join("")}<option value="other" ${pick === "other" ? "selected" : ""}>${L("Drugi, upiši naziv", "Other, type the name")}</option></select>` : ""}<input type="text" id="vfC" aria-label="${L("Naziv ambulante", "Clinic name")}" value="${esc(clinic)}" ${vs.length && pick !== "other" ? "hidden" : ""}></div><div><label class="f" for="vfR">Podsjetnik prije roka</label><select id="vfR">${[[0,"Na dan"],[1,"1 dan prije"],[3,"3 dana prije"],[7,"Tjedan prije"],[-1,"Bez podsjetnika"]].map(o => `<option value="${o[0]}" ${o[0]==(v.remPre ?? 3)?"selected":""}>${o[1]}</option>`).join("")}</select></div></div>
   <div id="vfDet" ${DET.test(v.kind || "visit") || hasDet ? "" : "hidden"}>${area("vfWhy", L("Što je bilo psu (razlog, znakovi, otkad)", "What was wrong (reason, signs, since when)"), v.why)}${area("vfDone", L("Što je rađeno (pregled, pretrage, zahvat, injekcije)", "What was done (examination, tests, procedure, injections)"), v.done)}${area("vfDx", L("Nalaz ili dijagnoza", "Findings or diagnosis"), v.dx)}${area("vfAdv", L("Upute i terapija za doma", "Instructions and treatment at home"), v.advice)}</div>
   <label class="f" for="vfN">Bilješke</label><textarea id="vfN">${esc(v.notes||"")}</textarea>
   <label class="f" for="vfCost">${L("Iznos računa (€)", "Invoice amount (€)")}</label><input type="number" inputmode="decimal" step="0.01" min="0" id="vfCost" value="${esc(v.cost || "")}">
   <div id="vfMed">${pics()}</div>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">${ic("check")}Spremi</button>${attachBtn("vet-form", L("Dodaj nalaz (foto ili PDF)", "Add a result (photo or PDF)"), "image/*,application/pdf")}<label class="btn ghost sm attach">${ic("doc")}${L("Dodaj račun (foto ili PDF)", "Add an invoice (photo or PDF)")}<input type="file" accept="image/*,application/pdf" multiple data-attach="vet-inv" hidden></label>${isPassportDoc(v) ? `<button type="button" class="btn ghost sm" id="vfPP">${ic("sparkle")}${L("Ponovno očitaj putovnicu", "Read the passport again")}</button>` : `<button type="button" class="btn ghost sm" id="vfAi" ${media.some(id => get(id) && /^(img|file)$/.test(get(id).kind)) ? "" : "hidden"}>${ic("sparkle")}${L("AI: pročitaj priloge", "AI: read attachments")}</button>`}${!isNew ? `<button type="button" class="btn ghost" id="vfDel">${ic("trash")}Obriši</button>` : ""}</div><div id="vfAiOut"></div></form>`);
  /* rok iz brzog dodavanja (npr. godinu dana) računa se od datuma zapisa, dok ga korisnik sam ne promijeni */
  if (v.days) { let own = false; $("#vfDue").oninput = () => { own = true; }; $("#vfD").onchange = () => { if (!own && $("#vfD").value) $("#vfDue").value = dkey(new Date($("#vfD").value + "T12:00:00").getTime() + v.days*DAY); }; }
  if ($("#vfV")) $("#vfV").onchange = e => { $("#vfC").hidden = e.target.value !== "other"; if (!$("#vfC").hidden) $("#vfC").focus(); };
  $("#vfK").onchange = e => { const on = DET.test(e.target.value); $("#vfT").required = !on; $("#vfDet").hidden = !on && !["#vfWhy", "#vfDone", "#vfDx", "#vfAdv"].some(x => $(x).value.trim()); };
  window.APP.pendingAttach = (ids, key) => { media.push(...ids); if (key === "vet-inv") inv.push(...ids); $("#vfMed").innerHTML = pics(); hydrate($("#vfMed")); if ($("#vfAi")) $("#vfAi").hidden = !media.some(id => get(id) && /^(img|file)$/.test(get(id).kind)); };
  if ($("#vfPP")) $("#vfPP").onclick = () => scanPassport(v.media);
  if ($("#vfAi")) $("#vfAi").onclick = async () => { const docs = media.filter(id => get(id) && /^(img|file)$/.test(get(id).kind));
    const { readDocs } = await import("../aiflow.js"); readDocs(docs, $("#vfAiOut"), {note: [$("#vfT").value.trim(), $("#vfWhy").value.trim(), $("#vfN").value.trim()].filter(Boolean).join(" · "), saveDoc: isNew}); };
  if ($("#vfDel")) $("#vfDel").onclick = () => { save(Object.assign({}, v, {x:true})); list("rem", r => r.src === v.id).forEach(r => save(Object.assign({}, r, {x:true}))); closeSheet(); };
  $("#vf").onsubmit = e => { e.preventDefault(); const kind = $("#vfK").value, sel = $("#vfV") ? $("#vfV").value : "other", vc = sel && sel !== "other" ? get(sel) : null, val = id => $(id).value.trim();
    const r = save(Object.assign({c:"vet", dog: d.id}, v, {kind, title: presetKey(val("#vfT")) || VK[kind], date: $("#vfD").value, due: $("#vfDue").value, product: $("#vfP").value.trim(), batch: $("#vfB").value.trim(), vetId: vc ? vc.id : "", clinic: vc ? vc.name : sel ? val("#vfC") : "", why: val("#vfWhy"), done: val("#vfDone"), dx: val("#vfDx"), advice: val("#vfAdv"), cost: Math.max(0, +$("#vfCost").value || 0), inv, remPre: +$("#vfR").value, notes: $("#vfN").value, media}));
    delete r.days;
    /* stari rokovi istog naziva su riješeni novim zapisom */
    list("vet", o => o.dog === d.id && o.id !== r.id && o.kind === r.kind && norm2(o.title) === norm2(r.title) && o.due && !o.doneNext && (o.date||"") <= r.date).forEach(o => save(Object.assign({}, o, {doneNext: true}), true));
    const old = list("rem", x => x.src === r.id)[0];
    if (r.due && r.remPre >= 0) save(Object.assign({c:"rem", dog: d.id, kind:"vet"}, old || {}, {src: r.id, title: r.title + " (rok)", date: dkey(new Date(r.due + "T12:00:00").getTime() - r.remPre*DAY), time:"09:00", pre: 0, active: true, note: VK[r.kind]}));
    else if (old) save(Object.assign({}, old, {x:true}));
    window.APP.pendingAttach = null; toast("check","Spremljeno"); autoShare("vet", `💉 ${d.name}: ${t(r.title)} (${dHR(r.date)})${r.due ? L(", sljedeće do ", ", next by ") + dHR(r.due) : ""}`); closeSheet(); };
}
/* EU putovnica: AI očita stranice, aplikacija provjeri smislenost datuma (kod sumnje drugo čitanje), vlasnik ispravi i spremi */
const PP_TITLE = "EU putovnica (skenirano)";
export const isPassportDoc = v => !!v && (v.pp || v.title === PP_TITLE) && (v.media || []).length > 0;
function scanPassport(storedMedia) {
  if (!aiReady()) { toast("alert", "Za čitanje putovnice spoji AI u Postavkama"); location.hash = "#postavke"; return; }
  const again = Array.isArray(storedMedia) && storedMedia.length;
  openSheet(again ? L("Ponovno očitaj putovnicu", "Read the passport again") : "Skeniraj EU putovnicu", again ? `<div id="ppOut"></div>` : `<p>Fotografiraj stranice putovnice (podaci o psu, čip, cijepljenja, antiparazitici). Možeš odabrati više slika odjednom. AI očita podatke, a ti ih provjeriš prije spremanja.</p>
   <p class="small mute">${L("Za najbolje čitanje: stranica cijela u kadru, bez odsjaja, oštro i uspravno.", "For the best reading: the whole page in frame, no glare, sharp and upright.")}</p>
   <label class="btn" style="margin-top:10px">${ic("camera")}Odaberi ili snimi stranice<input type="file" accept="image/*" multiple id="ppF" hidden></label>
   <div id="ppOut" style="margin-top:14px"></div>`);
  const run = async (imgs, mids, n) => {
    const out = $("#ppOut"); out.innerHTML = `<p class="mute">Čitam ${n} ${plural(n,"stranicu","stranice","stranica")}…</p>`;
    try {
      const d = dog(), today = dkey(Date.now()), birth = d.birth ? dkey(d.birth) : "";
      const prompt = `Ovo su fotografije EU putovnice za kućne ljubimce. Danas je ${today}.${birth ? ` Pas je prema podacima u aplikaciji rođen ${birth}.` : ""} Očitaj SVE podatke i vrati JSON oblika:
{"pas":{"ime":"","pasmina":"","spol":"m|f","datum_rodjenja":"YYYY-MM-DD","datum_rodjenja_tekst":"","boja":"","cip":"","datum_cipa":"YYYY-MM-DD","broj_putovnice":"","vlasnik":""},
 "zapisi":[{"vrsta":"vaccine|flea|deworm|collar|visit|med|test","naziv":"","preparat":"","serija":"","rok_serije":"MM/YYYY","datum":"YYYY-MM-DD","datum_tekst":"","vrijedi_od":"YYYY-MM-DD","vrijedi_od_tekst":"","vrijedi_do":"YYYY-MM-DD","vrijedi_do_tekst":"","vrijeme":"HH:MM","veterinar":""}]}
Pravila:
- Bjesnoća i ostala cjepiva su "vaccine", ehinokok i unutarnji paraziti "deworm", buhe i krpelji "flea".
- ${DATE_HINTS(true)}
${PASSPORT_LAYOUT(true)}
- U polja *_tekst prepiši cijeli sadržaj kućice točno kako izgleda, zajedno s tiskanim brojem retka (npr. "1 10.11.2026"). U polja datuma upiši samo datum, bez broja retka.
- Provjeri smislenost: datum nije poslije današnjeg ni prije rođenja psa; cjepivo je dano prije isteka serije (rok_serije); bjesnoća obično vrijedi od 21 dan nakon cijepljenja; zapisi s istim žigom veterinara često imaju isti datum. Ako nešto ne štima, ponovno pogledaj znamenke.
Nepoznato ostavi prazno. Ne izmišljaj podatke.`;
      const SYS = "Precizno očitavaš veterinarske dokumente, uključujući rukom pisane datume. Vraćaš samo JSON.";
      let j = parseJson(await ask([{role:"user", content: prompt}], {images: imgs, json: true, system: SYS, maxTokens: 4000}));
      if (!j) throw new Error("AI nije vratio čitljive podatke");
      const norm = j2 => { if (j2 && Array.isArray(j2.zapisi)) j2.zapisi = j2.zapisi.map(fromText); return j2; };
      norm(j);
      /* sumnjivi datumi: drugo čitanje samo tih mjesta, pa ponovna provjera */
      const issues = j2 => (j2.zapisi || []).map((x, i) => [i, dateIssues(x, {birth: isoOk(j2.pas && j2.pas.datum_rodjenja) ? j2.pas.datum_rodjenja : birth, today})]).filter(x => x[1].length);
      let bad = issues(j), second = false;
      if (bad.length) {
        out.innerHTML = `<p class="mute">${L("Neki datumi ne izgledaju smisleno, čitam ih još jednom…", "Some dates don’t look right, reading them again…")}</p>`;
        const list2 = bad.map(([i, w]) => `- zapis ${i + 1} (${(j.zapisi[i].naziv || j.zapisi[i].preparat || "?")}): ${w.join("; ")}`).join("\n");
        const j2 = parseJson(await ask([{role:"user", content: prompt}, {role:"assistant", content: JSON.stringify(j)}, {role:"user", content: `Kod ovih zapisa datumi ne izgledaju smisleno:\n${list2}\nPonovno pogledaj te datume na fotografijama, znamenku po znamenku (rukom pisana „11” izgleda kao „U”; tiskani broj retka nije dio datuma), i vrati cijeli ispravljeni JSON istog oblika. Ne mijenjaj ono što je točno.`}], {images: imgs, json: true, system: SYS, maxTokens: 4000}).catch(() => "")) || null;
        if (j2 && (j2.zapisi || []).length) { j = norm(j2); second = true; bad = issues(j); }
      }
      reviewPassport(j, mids, {again, second, birth, today});
    } catch (err) { out.innerHTML = `<p class="mute">Greška: ${esc(err.message)}</p>`; }
  };
  if (again) { (async () => { const { mediaDataUrl } = await import("../aiflow.js"); const imgs = []; for (const id of storedMedia) { const u = await mediaDataUrl(id); if (u && /^data:image/.test(u)) imgs.push(u); }
    if (!imgs.length) { $("#ppOut").innerHTML = `<p class="mute">${L("Fotografije putovnice nisu dostupne na ovom uređaju.", "The passport photos aren’t available on this device.")}</p>`; return; }
    run(imgs, storedMedia, imgs.length); })(); return; }
  $("#ppF").onchange = async e => {
    const files = [...e.target.files]; if (!files.length) return;
    const imgs = []; for (const f of files) imgs.push(await fileToDataUrl(f, 2000));
    const mids = []; for (const f of files) mids.push((await addMedia(f, {purpose:"passport"})).id);
    run(imgs, mids, files.length);
  };
}
function reviewPassport(j, mids, {again = false, second = false, birth = "", today = dkey(Date.now())} = {}) {
  const d = dog(), p = j.pas || {}, z = (j.zapisi || []).filter(x => x && (x.naziv || x.preparat));
  const old = list("vet", r => r.dog === d.id && r.src === "passport");
  const fields = [["ime","Ime","text"],["pasmina","Pasmina","text"],["datum_rodjenja","Datum rođenja","date"],["boja","Boja","text"],["cip","Broj čipa","text"],["datum_cipa","Datum čipiranja","date"],["broj_putovnice","Broj putovnice","text"]];
  const bTx = parseDmy(p.datum_rodjenja_tekst), bWarn = bTx && p.datum_rodjenja && bTx !== p.datum_rodjenja ? L(`prepisano „${p.datum_rodjenja_tekst}”`, `transcribed “${p.datum_rodjenja_tekst}”`) : "";
  const warn = w => w.length ? `<span class="ppwarn" role="note">${ic("alert")} ${esc(w.join(" · "))}</span>` : "";
  const val = (f, v) => f[2] === "date" ? (isoOk(v) ? v : "") : v;
  const B = isoOk(p.datum_rodjenja) ? p.datum_rodjenja : birth;
  const lbl = x => x.vrsta === "vaccine" ? [L("Datum cijepljenja", "Vaccination date"), L("Vrijedi do", "Valid until")] : /deworm|flea|collar/.test(x.vrsta) ? [L("Datum", "Date"), L("Sljedeći tretman", "Next treatment")] : [L("Datum", "Date"), L("Rok", "Due")];
  $("#ppOut").innerHTML = `<div class="pphelp">${ic("help")}<div><b>${L("Provjeri datume prema putovnici.", "Check the dates against the passport.")}</b> ${L("AI zna pogriješiti rukom pisane brojeve. Dodirni fotografiju za uvećanje, a krivi datum ispravi dodirom na polje. Gdje aplikacija nešto posumnja, objasni što i ponudi ispravak.", "The AI can misread handwritten numbers. Tap a photo to enlarge it and tap a date to correct it. Where the app suspects something, it explains why and offers a fix.")}</div></div><div id="ppPics">${mediaThumbs(mids)}</div>
   <div id="ppSum"></div>
   <h3>Podaci o psu</h3><div class="list">${fields.filter(f => p[f[0]]).map(f => `<div class="ppf"><label class="chk"><input type="checkbox" data-pf="${f[0]}" checked><span><b>${f[1]}</b></span></label><input type="${f[2]}" data-pv="${f[0]}" value="${esc(val(f, p[f[0]]))}" aria-label="${esc(f[1])}">${f[0] === "datum_rodjenja" && bWarn ? warn([bWarn]) : ""}</div>`).join("") || `<p class="mute">Nema očitanih podataka o psu.</p>`}</div>
   <h3 style="margin-top:14px">${L("Zapisi", "Entries")} (${z.length})</h3><div class="list">${z.map((x,i) => `<div class="pprec" id="ppR${i}"><label class="chk"><input type="checkbox" data-pz="${i}" checked><span><b>${esc(x.naziv || x.preparat)}</b> · ${esc(t(VK[x.vrsta]||x.vrsta||""))}<br><span class="small mute">${[x.preparat && x.preparat !== x.naziv ? x.preparat : "", x.serija ? "lot " + x.serija : "", x.rok_serije ? "exp " + x.rok_serije : "", isoOk(x.vrijedi_od) ? L("vrijedi od ", "valid from ") + fmtD(x.vrijedi_od) : "", x.vrijeme || "", x.veterinar || ""].filter(Boolean).map(esc).join(" · ")}</span></span></label>
     <div class="two"><div><label class="f" for="ppD${i}">${lbl(x)[0]}</label><input type="date" id="ppD${i}" data-pd="${i}" value="${esc(isoOk(x.datum) ? x.datum : "")}"></div><div><label class="f" for="ppU${i}">${lbl(x)[1]}</label><input type="date" id="ppU${i}" data-pu="${i}" value="${esc(isoOk(x.vrijedi_do) ? x.vrijedi_do : "")}"></div></div>
     ${x.datum_tekst ? `<p class="small mute" style="margin:4px 0 0">${L("AI je pročitao", "The AI read")}: „${esc(x.datum_tekst)}”${x.vrijedi_do_tekst ? ` · „${esc(x.vrijedi_do_tekst)}”` : ""}</p>` : ""}<div id="ppW${i}" aria-live="polite"></div></div>`).join("")}</div>
   ${old.length ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="ppRepl" checked><span>${L(`Zamijeni ranije unesene zapise iz putovnice (${old.length})`, `Replace earlier entries from the passport (${old.length})`)}</span></label>` : ""}
   <p class="small mute">Provjeri podatke prema putovnici. AI može pogriješiti, posebno kod rukom pisanih unosa.</p>
   <button class="btn" id="ppSave" style="margin-top:12px">${ic("check")}Spremi označeno</button>`;
  /* provjera uživo: nakon svake promjene datuma upozorenja i prijedlozi se osvježe */
  const cur = () => z.map((x, i) => Object.assign({}, x, {datum: $(`#ppD${i}`).value, vrijedi_do: $(`#ppU${i}`).value})), sure = new Set();
  const recheck = () => {
    const rs = checkRecs(cur(), {birth: B, today, sure: [...sure]}); let n = 0;
    rs.forEach((w, i) => { const on = $(`[data-pz="${i}"]`).checked && w.length; if (on) n++;
      $(`#ppR${i}`).classList.toggle("bad", !!on);
      $(`#ppW${i}`).innerHTML = on ? w.map(x => `<div class="ppwarn">${ic("alert")}<div><span>${esc(x.msg)}</span>${x.fix ? `<br><button type="button" class="btn sm" data-ppfix="${i}" data-f="${x.fix.field}" data-v="${x.fix.value}">${ic("check")}${L("Postavi", "Set")} ${esc(fmtD(x.fix.value))}</button>` : ""}</div></div>`).join("") : "";
    });
    $("#ppSum").innerHTML = n ? `<div class="alert" role="alert">${ic("alert")}<div><b>${L(`Provjeri označene zapise (${n}).`, `Check the marked entries (${n}).`)}</b> ${second ? L("AI ih je pročitao dvaput, ali i dalje nešto ne štima.", "The AI read them twice, but something still doesn’t add up.") : ""}</div></div>`
      : second ? `<p class="small mute">${L("Sumnjive datume AI je pročitao još jednom i ispravio.", "The AI read the doubtful dates again and corrected them.")}</p>` : "";
    document.querySelectorAll("[data-ppfix]").forEach(b => b.onclick = () => { const i = b.dataset.ppfix; $(b.dataset.f === "datum" ? `#ppD${i}` : `#ppU${i}`).value = b.dataset.v; sure.add(+i); recheck(); });
  };
  document.querySelectorAll("[data-pd],[data-pu]").forEach(el => el.addEventListener("change", () => { sure.add(+(el.dataset.pd || el.dataset.pu)); recheck(); }));
  document.querySelectorAll("[data-pz]").forEach(el => el.addEventListener("change", recheck));
  recheck();
  hydrate($("#ppPics"));
  $("#ppSave").onclick = () => {
    const pv = k => { const el = document.querySelector(`[data-pv="${k}"]`); return el ? el.value.trim() : ""; };
    const up = {}; document.querySelectorAll("[data-pf]:checked").forEach(c => { const k = c.dataset.pf, v = pv(k); if (!v) return;
      if (k === "cip") up.chip = v; if (k === "broj_putovnice") up.passport = v; if (k === "boja") up.color = v; if (k === "datum_cipa") up.chipDate = v;
      if (k === "datum_rodjenja" && isoOk(v)) up.birth = new Date(v + "T12:00:00").getTime(); });
    if (Object.keys(up).length) save(Object.assign({}, get(d.id), up));
    if ($("#ppRepl") && $("#ppRepl").checked) old.forEach(o => { save(Object.assign({}, o, {x: true})); list("rem", r => r.src === o.id).forEach(r => save(Object.assign({}, r, {x: true}))); });
    let n = 0; document.querySelectorAll("[data-pz]:checked").forEach(c => { const i = +c.dataset.pz, x = z[i]; n++;
      const date = ($(`#ppD${i}`).value || ""), due = ($(`#ppU${i}`).value || "");
      const notes = ["Uneseno iz putovnice", isoOk(x.vrijedi_od) ? L("vrijedi od ", "valid from ") + x.vrijedi_od : "", x.rok_serije ? L("rok serije ", "batch expiry ") + x.rok_serije : "", /^\d{1,2}:\d{2}$/.test(x.vrijeme || "") ? L("u ", "at ") + x.vrijeme : ""].filter(Boolean).join(" · ");
      save({c:"vet", dog: d.id, kind: VK[x.vrsta] ? x.vrsta : "visit", title: x.naziv || x.preparat, product: x.preparat || "", batch: x.serija || "", date, due, clinic: x.veterinar || "", notes, src: "passport"}); });
    if (!again) save({c:"vet", dog: d.id, kind:"doc", title: PP_TITLE, date: dkey(Date.now()), media: mids, notes: "Fotografije stranica putovnice", pp: true});
    toast("check", `Spremljeno: ${n} ${plural(n,"zapis","zapisa","zapisa")}`); closeSheet(); location.hash = "#zdravlje"; window.APP.render();
  };
}
/* karta za veterinara */
export function vKarta() {
  const d = dog(), recs = list("vet", r => r.dog === d.id), rx = rxList(d.id), w = list("weight", r => r.dog === d.id).sort((a,b) => b.at - a.at)[0];
  const by = k => recs.filter(r => r.kind === k).sort((a,b) => (b.date||"").localeCompare(a.date||""));
  const row = (l, v) => v ? `<tr><th>${l}</th><td>${esc(v)}</td></tr>` : "";
  const tbl = (k, n) => by(k).length ? `<h3>${n}</h3><table class="vtab"><thead><tr><th>Datum</th><th>Naziv / preparat</th><th>Vrijedi do</th></tr></thead><tbody>${by(k).slice(0, 12).map(r => `<tr><td>${r.date ? dHR(r.date) : ""}</td><td>${esc(r.title)}${r.product && r.product !== r.title ? " · " + esc(r.product) : ""}${r.batch ? " (lot " + esc(r.batch) + ")" : ""}</td><td>${r.due ? dHR(r.due) : ""}</td></tr>`).join("")}</tbody></table>` : "";
  /* pregledi, zahvati i nalazi s onim što je zapisano: razlog, što je rađeno, nalaz, upute */
  const det = (k, n) => by(k).length ? `<h3>${n}</h3><table class="vtab"><tbody>${by(k).slice(0, 12).map(r => `<tr><td class="vdate">${r.date ? dHR(r.date) : ""}</td><td><b translate="no">${esc(t(r.title))}</b>${vetName(r) ? ` · <span translate="no">${esc(vetName(r))}</span>` : ""}${[["why", L("Razlog", "Reason")], ["done", L("Rađeno", "Done")], ["dx", L("Nalaz", "Findings")], ["advice", L("Upute", "Instructions")], ["notes", L("Bilješke", "Notes")]].filter(x => r[x[0]]).map(x => `<br><span class="small">${x[1]}: <span translate="no">${esc(r[x[0]])}</span></span>`).join("")}${r.due ? `<br><span class="small">${L("Kontrola", "Next check")}: ${dHR(r.due)}</span>` : ""}</td></tr>`).join("")}</tbody></table>` : "";
  return `<section class="sec karta"><div class="wrap" style="max-width:860px"><div class="row wrapr noprint"><a class="btn ghost sm" href="#zdravlje">${ic("back")}Zdravlje</a><span class="sp row wrapr"><button class="btn sm" id="kVet">${ic("qr")}${L("Pokaži veterinaru", "Show to the vet")}</button><button class="btn ghost sm" id="kPrint">Ispiši / PDF</button><button class="btn ghost sm" id="kShare">${ic("send")}Podijeli</button><button class="btn ghost sm" id="kEdit">${ic("gear")}Uredi podatke</button></span></div>
  <h1 style="margin-top:14px">${esc(d.name)}</h1><p class="mute">Zdravstvena karta · ${dHR(Date.now())}</p>
  <table class="vtab"><tbody>${row("Pasmina", d.breed)}${row("Spol", (d.sex === "f" ? L("Ženka", "Female") : L("Mužjak", "Male")) + (d.neut ? L(", kastriran/a", ", neutered") : ""))}${row("Datum rođenja", d.birth ? dHR(d.birth) : "")}${row("Boja", d.color)}${row("Čip", d.chip)}${row("Putovnica", d.passport)}${row("Težina", w ? num(w.kg) + " kg (" + dHR(w.at) + ")" : "")}${row("Alergije i osjetljivosti", d.allergies)}${row("Kronična stanja / terapija", d.conditions)}${row("Matični veterinar", vetText(d))}${row("Osiguranje", d.insurance)}${row("Vlasnik / kontakt", d.owner)}</tbody></table>
  ${tbl("vaccine","Cijepljenja")}${tbl("flea","Buhe i krpelji")}${tbl("collar","Antiparazitske ogrlice")}${tbl("deworm","Unutarnji paraziti")}${tbl("med","Lijekovi i terapije")}${det("surgery","Zahvati")}${det("visit","Pregledi")}${det("test","Nalazi")}${rx.length ? `<h3>${L("Podnošenje hrane", "Food tolerance")}</h3><table class="vtab"><thead><tr><th>Datum</th><th>${L("Hrana", "Food")}</th><th>${L("Opažanje vlasnika", "Owner’s observation")}</th></tr></thead><tbody>${rx.slice(0, 12).map(r => `<tr><td>${dHR(r.date)}</td><td translate="no">${esc(foodName(get(r.food) || {name: "–"}))}</td><td>${esc(signsTxt(r))}${r.note ? ` <span translate="no">(${esc(r.note)})</span>` : ""}${r.vet ? " · " + L("pregledao veterinar", "seen by a vet") : ""}</td></tr>`).join("")}</tbody></table>` : ""}
  </div></section>`;
}
export function kartaText() {
  const d = dog(), recs = list("vet", r => r.dog === d.id).sort((a,b) => (b.date||"").localeCompare(a.date||""));
  return `🩺 ${d.name} · ${breedName(d.breed)}\n${t("Čip:")} ${d.chip || "-"} · ${t("Putovnica")}: ${d.passport || "-"}\n${t("Alergije:")} ${d.allergies || "-"}\n\n` + recs.slice(0, 15).map(r => `• ${r.date ? dHR(r.date) : ""} ${t(r.title)}${r.due ? " (" + L("do", "until") + " " + dHR(r.due) + ")" : ""}`).join("\n");
}
export function bindKarta() {
  if ($("#kVet")) $("#kVet").onclick = () => import("./vetshare.js").then(m => m.openVetShare());
  if ($("#kPrint")) $("#kPrint").onclick = () => window.print();
  if ($("#kShare")) $("#kShare").onclick = () => sysShare(kartaText()).catch(() => {});
  if ($("#kEdit")) $("#kEdit").onclick = healthProfileSheet;
}
function healthProfileSheet() {
  const d = dog(); const f = [["chip","Broj čipa"],["passport","Broj EU putovnice"],["color","Boja"],["allergies","Alergije i osjetljivosti"],["conditions","Kronična stanja / terapija"],...(mainVet(d) ? [] : [["vet","Matični veterinar (ime, telefon)"]]),["insurance","Osiguranje"],["owner","Vlasnik / kontakt"]];
  openSheet("Zdravstveni podaci", `<form id="hp">${f.map(x => `<label class="f" for="hp_${x[0]}">${x[1]}</label><input type="text" id="hp_${x[0]}" value="${esc(d[x[0]]||"")}">`).join("")}<button class="btn" type="submit" style="margin-top:14px">Spremi</button></form>`);
  $("#hp").onsubmit = e => { e.preventDefault(); const up = {}; f.forEach(x => up[x[0]] = $("#hp_" + x[0]).value.trim()); save(Object.assign({}, get(d.id), up)); toast("check","Spremljeno"); closeSheet(); };
}

/* ---------- PODSJETNICI ---------- */
export const RK = {feed:"Hranjenje", walk:"Šetnja", train:"Trening", vet:"Veterinar", med:"Lijek", groom:"Njega", custom:"Ostalo"};
/* stanje Google kalendara: uključen (sam se osvježava), isključen ili obrisan u Googleu, još nije napravljen */
function calButtons() {
  const on = calendarState() === "on";
  return `${calendarState() === "off" ? `<p class="small mute" style="flex-basis:100%">${L("Kalendar je isključen ili obrisan u Googleu. Pošalji ponovno ako ga želiš natrag.", "The calendar is off or was deleted in Google. Send again if you want it back.")}</p>` : on ? `<p class="small mute" style="flex-basis:100%">${L("Google kalendar je uključen. Promjene podsjetnika upisuju se same, s bilo kojeg uređaja.", "Google Calendar is on. Reminder changes are added automatically, from any device.")}</p>` : ""}
   <button class="btn ghost sm" id="calSync">${ic("cal")}${on ? L("Osvježi Google kalendar", "Refresh Google Calendar") : "Pošalji u Google kalendar"}</button>${on ? `<button class="btn ghost sm" id="calOff">${ic("trash")}${L("Obriši kalendar", "Delete calendar")}</button>` : ""}`;
}
export function vPodsjetnici() {
  const d = dog(), rs = list("rem", r => r.dog === d.id && (!r.date || r.date >= dkey(Date.now()))).sort((a,b) => (a.date||"").localeCompare(b.date||"") || (a.time||"").localeCompare(b.time||""));
  const notif = "Notification" in window ? Notification.permission : "unsupported";
  return `<section class="sec"><div class="wrap" style="max-width:900px"><div class="row wrapr"><h1>Podsjetnici</h1><span class="sp"><button class="btn" id="remAdd">${ic("plus")}Novi podsjetnik</button></span></div>
  <div class="card" style="margin-top:14px"><h3>Kako stižu na mobitel</h3><ul class="small"><li><b>Google kalendar (preporučeno):</b> podsjetnici se upišu u tvoj kalendar „Šapa po šapa” i javljaju se i kad je aplikacija zatvorena.</li><li><b>Obavijesti aplikacije:</b> javljaju se dok je aplikacija otvorena ili nedavno korištena.</li></ul>
   <div class="row wrapr" style="margin-top:8px">${calButtons()}${notif === "default" ? `<button class="btn ghost sm" id="notifOn">${ic("bell")}Uključi obavijesti</button>` : `<span class="small mute">Obavijesti: ${notif === "granted" ? "uključene" : notif === "denied" ? "blokirane u pregledniku" : "nisu podržane"}</span>`}</div></div>
  <div class="list" style="margin-top:14px">${rs.map(r => `<button data-rem="${r.id}"><span class="timebig">${esc(r.time||"")}</span><span>${esc(r.title)}<br><span class="small mute">${esc(RK[r.kind]||"")} · ${r.date ? dHR(r.date) : r.days && r.days.length && r.days.length < 7 ? r.days.map(i => DAYS[i]).join(", ") : "svaki dan"}${r.who && r.who.length ? " · " + r.who.map(id => (get(id)||{}).name).filter(Boolean).join(", ") : ""}${r.active === false ? " · isključeno" : ""}</span></span>${ic("next","sp")}</button>`).join("") || `<p class="mute">Nema podsjetnika.</p>`}</div>
  <div class="row wrapr" style="margin-top:14px">${[["feed","08:00","Jutarnji obrok"],["feed","18:00","Večernji obrok"],["walk","07:30","Jutarnja šetnja"],["walk","19:30","Večernja šetnja"],["train","17:00","Kratki trening"]].map(p => `<button class="chip" data-rq="${p.join("|")}">+ ${esc(p[2])} ${p[1]}</button>`).join("")}</div>
  </div></section>`;
}
export function bindPodsjetnici() {
  if ($("#remAdd")) $("#remAdd").onclick = () => remSheet({kind:"custom", time:"09:00"});
  if ($("#notifOn")) $("#notifOn").onclick = async () => { await Notification.requestPermission(); window.APP.render(); };
  if ($("#calSync")) $("#calSync").onclick = async () => { const b = $("#calSync"); b.disabled = true; try { toast("check", calendarText(await calendarSync(true))); window.APP.render(); } catch (e) { b.disabled = false; toast("alert", e.message); } };
  if ($("#calOff")) $("#calOff").onclick = async () => {
    if (!await confirmBox(L(`Obrisati kalendar „${APP_NAME}” iz tvog Google računa? Nestaje sa svih uređaja, zajedno sa svime što je u njemu. Podsjetnici u aplikaciji ostaju.`, `Delete the “${APP_NAME}” calendar from your Google account? It disappears from all devices, along with everything in it. Reminders in the app stay.`), L("Obriši kalendar", "Delete calendar"))) return;
    try { await calendarOff(); toast("check", L("Kalendar je obrisan", "Calendar deleted")); window.APP.render(); } catch (e) { toast("alert", e.message); } };
  document.querySelectorAll("[data-rq]").forEach(b => b.onclick = () => { const [kind, time, title] = b.dataset.rq.split("|"); save({c:"rem", dog: dog().id, kind, time, title, days: [], active: true}); toast("check", "Dodano"); });
}
export function remSheet(r) {
  const d = dog(), isNew = !r.id, foods = list("food"), ppl = people();
  let days = (r.days && r.days.length ? r.days : [0,1,2,3,4,5,6]).slice(), who = (r.who || []).slice();
  openSheet(isNew ? "Novi podsjetnik" : "Podsjetnik", `<form id="rf">
   <div class="two"><div><label class="f" for="rfK">Vrsta</label><select id="rfK">${Object.entries(RK).map(([k,n]) => `<option value="${k}" ${k===r.kind?"selected":""}>${n}</option>`).join("")}</select></div><div><label class="f" for="rfT">Naziv</label><input type="text" id="rfT" value="${esc(r.title||RK[r.kind]||"")}" required></div></div>
   <div class="two"><div><label class="f" for="rfH">Vrijeme</label><input type="time" id="rfH" value="${esc(r.time||"08:00")}"></div><div><label class="f" for="rfD">Jednom, na datum (prazno = ponavljaj)</label><input type="date" id="rfD" value="${esc(r.date||"")}"></div></div>
   <label class="f">Dani</label><div class="chips">${DAYS.map((n,i) => `<button type="button" class="chip" data-day="${i}" aria-pressed="${days.includes(i)}">${n}</button>`).join("")}</div>
   <div id="rfFood" style="display:${(r.kind||"")==="feed"?"block":"none"}"><div class="two"><div><label class="f" for="rfF">Hrana</label><select id="rfF"><option value="">–</option>${foods.map(f => `<option value="${f.id}" ${f.id===r.food?"selected":""}>${esc(foodName(f))}</option>`).join("")}</select></div><div><label class="f" for="rfG">Količina (g)</label><input type="number" inputmode="numeric" id="rfG" value="${esc(r.grams||"")}"></div></div></div>
   ${ppl.length > 1 ? `<label class="f">Kome se javlja (prazno = svima)</label><div class="chips">${ppl.map(p => `<button type="button" class="chip" data-who="${p.id}" aria-pressed="${who.includes(p.id)}">${esc(p.name)}</button>`).join("")}</div>` : ""}
   <label class="chk" style="margin-top:12px"><input type="checkbox" id="rfA" ${r.active === false ? "" : "checked"}><span>Uključeno</span></label>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">${ic("check")}Spremi</button>${!isNew ? `<button type="button" class="btn ghost" id="rfDel">${ic("trash")}Obriši</button>` : ""}</div></form>`);
  $("#rfK").onchange = e => { $("#rfFood").style.display = e.target.value === "feed" ? "block" : "none"; };
  $("#sheetBody").querySelectorAll("[data-day]").forEach(b => b.onclick = () => { const i = +b.dataset.day; days = days.includes(i) ? days.filter(x => x !== i) : days.concat(i).sort(); b.setAttribute("aria-pressed", days.includes(i)); });
  $("#sheetBody").querySelectorAll("[data-who]").forEach(b => b.onclick = () => { const i = b.dataset.who; who = who.includes(i) ? who.filter(x => x !== i) : who.concat(i); b.setAttribute("aria-pressed", who.includes(i)); });
  if ($("#rfDel")) $("#rfDel").onclick = () => { save(Object.assign({}, r, {x:true})); closeSheet(); };
  $("#rf").onsubmit = e => { e.preventDefault();
    if (!days.length && !$("#rfD").value) { toast("alert", L("Odaberi barem jedan dan ili upiši datum.", "Pick at least one day or enter a date.")); return; }
    save(Object.assign({c:"rem", dog: d.id}, r, {kind: $("#rfK").value, title: $("#rfT").value.trim(), time: $("#rfH").value, date: $("#rfD").value, days: days.length === 7 ? [] : days, food: $("#rfF") ? $("#rfF").value : "", grams: $("#rfG") ? +$("#rfG").value || 0 : 0, who, active: $("#rfA").checked}));
    toast("check","Spremljeno"); closeSheet(); };
}
