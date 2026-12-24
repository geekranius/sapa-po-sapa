/* Ocjena hrane, bilješka o podnošenju i prijelaz na novu hranu. Sve je privatno: na uređaju i, uz sinkronizaciju, u Google Driveu kućanstva.
   Zapisi: foodrev (jedan po psu i hrani: koliko voli, probava, stolica, dlaka, energija, opet), foodrx (što je primijećeno i kada),
   foodsw (prijelaz: from, to, steps [{date, pct}], grams, state) s podsjetnicima rem koji imaju sw = id prijelaza. */
import { $, esc, S, list, get, save, dog, dkey, dHR, dShort } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { addDays, DAYS, HOLD, planSteps, stateOf, mix, holdSteps } from "../food-core.js";
import { foodName, openFood, foodAddSheet } from "./care.js";

const today = () => dkey(Date.now());
const byName = (a, b) => (b.used || 0) - (a.used || 0);
const fname = id => { const f = get(id); return f ? foodName(f) : L("obrisana hrana", "deleted food"); };

/* ---------- ocjena ---------- */
const revId = (dogId, food) => `fr_${dogId}_${food}`;
export const revOf = food => get(revId(dog().id, food));
const LIKE = () => [L("Ne voli je", "Dislikes it"), L("Jede je preko volje", "Eats it reluctantly"), L("Jede je", "Eats it"), L("Voli je", "Likes it"), L("Obožava je", "Loves it")];
const ASPECTS = () => [["dig", L("Probava", "Digestion")], ["stool", L("Stolica", "Stool")], ["coat", L("Koža i dlaka", "Skin and coat")], ["energy", L("Energija", "Energy")]];
const CMP = () => [[1, L("bolje", "better")], [0, L("isto", "the same")], [-1, L("lošije", "worse")]];
export const starTag = food => { const r = revOf(food); return r && r.like ? `<span class="small fstar" aria-label="${esc(L(`Ocjena ${r.like} od 5`, `Rating ${r.like} out of 5`))}">${"★".repeat(r.like)}${"☆".repeat(5 - r.like)}</span>` : ""; };

/* ---------- podnošenje ---------- */
const SIGNS = () => [["ok", L("Bez tegoba", "No problems")], ["vomit", L("Povraćanje", "Vomiting")], ["diarr", L("Proljev", "Diarrhoea")], ["itch", L("Svrbež", "Itching")], ["gas", L("Plinovi", "Gas")], ["refuse", L("Odbija hranu", "Refuses food")], ["other", L("Drugo", "Other")]];
/* znakovi kod kojih se ne čeka */
const URGENT = () => [["blood", L("Krv u stolici ili povraćenom", "Blood in stool or vomit")], ["swell", L("Natečena njuška ili osip", "Swollen face or hives")], ["breath", L("Otežano disanje", "Trouble breathing")], ["bloat", L("Napuhan, tvrd trbuh", "Swollen, hard belly")], ["weak", L("Jako klonuo ili se srušio", "Very weak or collapsed")]];
const isUrgent = signs => URGENT().some(u => (signs || []).includes(u[0]));
export const signsTxt = r => SIGNS().concat(URGENT()).filter(s => (r.signs || []).includes(s[0])).map(s => s[1]).join(", ");
export const rxList = (dogId, food) => list("foodrx", r => r.dog === dogId && (!food || r.food === food)).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
const urgentBox = () => `<div class="alert" role="alert" id="rxUrgent">${ic("alert")}<div><b>${L("Odmah nazovi veterinara.", "Call the vet right away.")}</b> ${L("Ovo može biti hitno. Nemoj čekati da prođe samo, a pakiranje hrane ponesi sa sobom.", "This can be an emergency. Don’t wait for it to pass, and take the food packaging with you.")}</div></div>`;

/* dio lista hrane (openFood) */
export function foodSection(f) {
  const d = dog(), r = revOf(f.id), rx = rxList(d.id, f.id), as = r ? ASPECTS().filter(a => r[a[0]] != null).map(a => `${a[1]}: ${CMP().find(c => c[0] === r[a[0]])[1]}`) : [];
  return `<h3 style="margin-top:18px">${L(`Kako ${esc(d.name)} prihvaća ovu hranu`, `How ${esc(d.name)} gets on with this food`)}</h3>
   ${r ? `<div class="card w" id="frSum">${r.like ? `${starTag(f.id)} <b>${LIKE()[r.like - 1]}</b>` : ""}${as.length ? `<p class="small" style="margin:4px 0 0">${as.join(" · ")}</p>` : ""}${r.again ? `<p class="small" style="margin:4px 0 0">${r.again === "yes" ? L("Kupili bismo je opet.", "We’d buy it again.") : L("Ne bismo je kupili opet.", "We wouldn’t buy it again.")}</p>` : ""}${r.note ? `<p class="small" translate="no" style="margin:4px 0 0">${esc(r.note)}</p>` : ""}</div>` : ""}
   <div class="row wrapr" style="margin-top:10px"><button class="btn ghost sm" type="button" id="frRate">${ic("star")}${r ? L("Promijeni ocjenu", "Change the rating") : L("Ocijeni hranu", "Rate this food")}</button><button class="btn ghost sm" type="button" id="frRx">${ic("heart")}${L("Zabilježi kako je podnosi", "Note how it’s tolerated")}</button>${list("food").length > 1 ? `<button class="btn ghost sm" type="button" id="frSw">${ic("sync")}${L("Prijeđi na ovu hranu", "Switch to this food")}</button>` : ""}</div>
   ${rx.length ? `<div class="list" style="margin-top:8px">${rx.slice(0, 10).map(x => `<button type="button" data-rx="${x.id}"><span class="small mute" style="min-width:5.5em">${dHR(x.date)}</span><span>${esc(signsTxt(x)) || L("Bilješka", "Note")}${x.note ? `<br><span class="small mute" translate="no">${esc(x.note)}</span>` : ""}</span>${ic("next", "sp")}</button>`).join("")}</div>` : ""}
   <p class="small mute" style="margin-top:8px">${L("Privatno: vidite samo ti i ukućani s kojima dijeliš podatke.", "Private: only you and the household members you share data with can see this.")}</p>`;
}
export function bindFoodSection(f) {
  $("#frRate").onclick = () => rateSheet(f.id); $("#frRx").onclick = () => rxSheet(f.id);
  if ($("#frSw")) $("#frSw").onclick = () => startSwitch({to: f.id});
  $("#sheetBody").querySelectorAll("[data-rx]").forEach(b => b.onclick = () => rxSheet(f.id, get(b.dataset.rx)));
}
/* grupa gumba od kojih je odabran najviše jedan; ponovni dodir poništava */
function pickOne(attr, get0, set) { const bs = [...$("#sheetBody").querySelectorAll(`[${attr}]`)], v = b => b.getAttribute(attr), upd = () => bs.forEach(b => b.setAttribute("aria-pressed", String(get0()) === v(b))); bs.forEach(b => b.onclick = () => { set(String(get0()) === v(b) ? null : v(b)); upd(); }); upd(); }

export function rateSheet(food) {
  const f = get(food), d = dog(); if (!f) return;
  const old = revOf(food), v = Object.assign({like: null, dig: null, stool: null, coat: null, energy: null, again: null}, old), first = list("meal", m => m.food === food && m.dog === d.id).reduce((a, m) => Math.min(a, m.at), Infinity);
  const since = v.since || (first < Infinity ? dkey(first) : "");
  openSheet(L("Ocijeni hranu", "Rate this food"), `<form id="frF"><h2 translate="no">${esc(foodName(f))}</h2>
   <label class="f" id="frL">${L(`Koliko je ${esc(d.name)} voli?`, `How much does ${esc(d.name)} like it?`)}</label><div class="chips" role="group" aria-labelledby="frL">${LIKE().map((x, i) => `<button type="button" class="chip" data-like="${i + 1}">${i + 1} ★ ${x}</button>`).join("")}</div>
   <p style="margin:14px 0 0"><b>${L("Otkad je jede, je li što drukčije?", "Has anything changed since starting it?")}</b></p>
   ${ASPECTS().map(a => `<div class="frow"><span id="fr_${a[0]}">${a[1]}</span><div class="chips" role="group" aria-labelledby="fr_${a[0]}">${CMP().map(c => `<button type="button" class="chip" data-a-${a[0]}="${c[0]}">${c[1]}</button>`).join("")}</div></div>`).join("")}
   <label class="f" id="frA">${L("Bi li je kupio/la opet?", "Would you buy it again?")}</label><div class="chips" role="group" aria-labelledby="frA"><button type="button" class="chip" data-again="yes">${L("Da", "Yes")}</button><button type="button" class="chip" data-again="no">${L("Ne", "No")}</button></div>
   <label class="f" for="frSince">${L("Jede je od", "Eating it since")}</label><input type="date" id="frSince" max="${today()}" value="${esc(since)}">
   <label class="f" for="frNote">${L("Bilješka", "Note")}</label><input type="text" id="frNote" maxlength="300" value="${esc(v.note || "")}">
   <div class="row wrapr" style="margin-top:16px"><button class="btn" type="submit">${ic("check")}${L("Spremi ocjenu", "Save rating")}</button>${old ? `<button type="button" class="btn ghost" id="frDel">${ic("trash")}${L("Obriši", "Delete")}</button>` : ""}</div></form>`);
  pickOne("data-like", () => v.like, x => v.like = x && +x); pickOne("data-again", () => v.again, x => v.again = x);
  ASPECTS().forEach(([k]) => pickOne("data-a-" + k, () => v[k], x => v[k] = x == null ? null : +x));
  if (old) $("#frDel").onclick = () => { save(Object.assign({}, old, {x: true})); openFood(food); };
  $("#frF").onsubmit = e => {
    e.preventDefault(); const note = $("#frNote").value.trim();
    if (!note && ["like", "dig", "stool", "coat", "energy", "again"].every(k => v[k] == null)) { toast("alert", L("Odaberi barem jednu ocjenu", "Pick at least one rating")); return; }
    save(Object.assign({}, v, {id: revId(d.id, food), c: "foodrev", dog: d.id, food, note, since: $("#frSince").value, at: Date.now()}));
    const sw = activeSwitch(); if (sw && sw.to === food && stateOf(sw, today()).phase === "review") endSwitch(sw, "done");
    toast("check", L("Ocjena je spremljena", "Rating saved")); openFood(food);
  };
}
export function rxSheet(food, rec) {
  const f = get(food), d = dog(); if (!f) return; const isNew = !rec; rec = rec || {}; let signs = (rec.signs || []).slice();
  openSheet(L("Kako podnosi hranu", "How the food is tolerated"), `<form id="rxF"><h2 translate="no">${esc(foodName(f))}</h2>
   <label class="f" id="rxL">${L("Što primjećuješ?", "What do you notice?")}</label><div class="chips" role="group" aria-labelledby="rxL">${SIGNS().concat(URGENT()).map(s => `<button type="button" class="chip" data-sign="${s[0]}">${s[1]}</button>`).join("")}</div>
   <div id="rxAdv" aria-live="assertive" style="margin-top:10px"></div>
   <label class="f" for="rxD">${L("Kada je počelo", "When it started")}</label><input type="date" id="rxD" max="${today()}" value="${esc(rec.date || today())}" required>
   <label class="f" for="rxN">${L("Bilješka", "Note")}</label><input type="text" id="rxN" maxlength="300" value="${esc(rec.note || "")}" placeholder="${L("npr. sat vremena nakon večere", "e.g. an hour after dinner")}">
   <label class="chk" style="margin-top:12px"><input type="checkbox" id="rxV" ${rec.vet ? "checked" : ""}><span>${L("Pregledao ga je veterinar", "Seen by a vet")}</span></label>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">${ic("check")}${L("Spremi", "Save")}</button>${!isNew ? `<button type="button" class="btn ghost" id="rxDel">${ic("trash")}${L("Obriši", "Delete")}</button>` : ""}</div>
   <p class="small mute" style="margin-top:12px">${L("Bilješka je i na Karti za veterinara. Uzrok tegoba može biti i nešto drugo, a ne hrana.", "The note also appears on the Vet card. The cause may be something other than the food.")}</p></form>`);
  const bs = [...$("#sheetBody").querySelectorAll("[data-sign]")];
  const upd = () => { bs.forEach(b => b.setAttribute("aria-pressed", signs.includes(b.dataset.sign)));
    $("#rxAdv").innerHTML = isUrgent(signs) ? urgentBox() : signs.some(s => /vomit|diarr|refuse|itch/.test(s)) ? `<p class="small">${ic("help")} ${L("Javi se veterinaru ako traje dulje od jednog dana, ponavlja se ili se pas čini bolesnim, a za štene, starog ili bolesnog psa odmah.", "Contact the vet if it lasts more than a day, keeps coming back or your dog seems unwell, and straight away for a puppy, an old dog or a dog with an illness.")}</p>` : ""; };
  bs.forEach(b => b.onclick = () => { const k = b.dataset.sign; signs = signs.includes(k) ? signs.filter(x => x !== k) : k === "ok" ? ["ok"] : signs.filter(x => x !== "ok").concat(k); upd(); }); upd();
  if (!isNew) $("#rxDel").onclick = () => { save(Object.assign({}, rec, {x: true})); openFood(food); };
  $("#rxF").onsubmit = async e => {
    e.preventDefault(); const note = $("#rxN").value.trim(); if (!signs.length && !note) { toast("alert", L("Odaberi što primjećuješ ili upiši bilješku", "Pick what you notice or write a note")); return; }
    save(Object.assign({}, rec, {c: "foodrx", dog: rec.dog || d.id, food, date: $("#rxD").value || today(), signs, note, vet: $("#rxV").checked})); toast("check", L("Zabilježeno", "Noted"));
    const sw = activeSwitch(), mild = signs.some(s => /vomit|diarr|gas|refuse/.test(s)) && !isUrgent(signs);
    if (isNew && sw && mild && [sw.from, sw.to].includes(food) && stateOf(sw, today()).phase === "mix" && await confirmBox(L(`Prijelaz na novu hranu je u tijeku. Zadržati sadašnji omjer ${HOLD} dana dulje?`, `You’re in the middle of switching food. Keep the current ratio for ${HOLD} more days?`), L("Zadrži omjer", "Keep the ratio"))) hold(sw);
    openFood(food);
  };
}

/* ---------- prijelaz na novu hranu ---------- */
export const activeSwitch = () => { const d = dog(); return d ? list("foodsw", s => s.dog === d.id && s.state === "on").sort((a, b) => b.u - a.u)[0] || null : null; };
const feeds = dogId => list("rem", r => r.dog === dogId && r.kind === "feed" && r.active !== false && !r.date);
/* koliko sad jede na dan: raspored obroka, inače prosjek zadnjih 14 dana */
function dailyGrams(dogId, food) {
  const plan = feeds(dogId).filter(r => r.food === food).reduce((a, r) => a + (+r.grams || 0), 0); if (plan) return plan;
  const ms = list("meal", m => m.dog === dogId && m.food === food && m.given > 0 && m.at > Date.now() - 14 * 864e5), days = new Set(ms.map(m => dkey(m.at))).size;
  return days ? Math.round(ms.reduce((a, m) => a + m.given, 0) / days) : 0;
}
const amounts = (sw, pct) => sw.grams > 0 ? mix(sw.grams, pct, (get(sw.from) || {}).kcal, (get(sw.to) || {}).kcal) : null;
const ratio = (sw, pct) => { const a = amounts(sw, pct); return a ? (pct < 100 ? L(`${a.old} g stare i ${a.new} g nove na dan`, `${a.old} g old and ${a.new} g new a day`) : L(`${a.new} g nove na dan`, `${a.new} g new a day`)) : ""; };
/* podsjetnik na svaki korak i na pitanje kako je podnosi. Stalni id: pomicanje mijenja postojeći događaj, i u Google kalendaru.
   Naslov je hrvatski ključ (isti zapis na svim jezicima kućanstva), prijevod je u en-extra.js */
function syncRems(sw) {
  const t0 = today(), time = feeds(sw.dog).map(r => r.time).filter(Boolean).sort()[0] || "08:00";
  const all = sw.steps.map((s, i) => { const a = amounts(sw, s.pct); return {k: i, date: s.date, time, title: s.pct < 100 ? `Miješanje hrane, ${s.pct} % nove` : "Od danas samo nova hrana", note: a ? (s.pct < 100 ? `Na dan: ${a.old} g stare i ${a.new} g nove hrane` : `Na dan: ${a.new} g nove hrane`) : ""}; })
    .concat({k: "r", date: stateOf(sw, t0).review, time: "18:00", title: "Kako podnosi novu hranu?", note: ""});
  for (const {k, ...r} of all) {
    const id = `rem_${sw.id}_${k}`, cur = S.recs.get(id), on = sw.state === "on";
    if (on ? r.date < t0 : !cur || cur.x || cur.date < t0) continue;   // prošli koraci ostaju kakvi jesu
    save(on ? Object.assign({}, cur || {}, {id, c: "rem", dog: sw.dog, kind: "custom", days: [], active: true, sw: sw.id, x: false}, r) : Object.assign({}, cur, {x: true}), true);
  }
}
const put = sw => { const s = save(sw); syncRems(s); return s; };
const endSwitch = (sw, state) => put(Object.assign({}, get(sw.id), {state}));
function hold(sw) { const s = put(Object.assign({}, get(sw.id), {steps: holdSteps(sw.steps, today())})); toast("check", L(`Omjer ostaje ${HOLD} dana dulje`, `Keeping the ratio for ${HOLD} more days`)); return s; }

const table = (sw, cur) => `<div class="list">${sw.steps.map(s => `<div class="li ${cur === s ? "now" : ""}"><span class="small mute" style="min-width:4.5em">${dShort(s.date)}</span><span>${s.pct < 100 ? L(`${s.pct} % nove, ${100 - s.pct} % stare`, `${s.pct}% new, ${100 - s.pct}% old`) : L("Samo nova hrana", "New food only")}${amounts(sw, s.pct) ? `<br><span class="small mute">${ratio(sw, s.pct)}</span>` : ""}</span>${cur === s ? `<span class="tag b sp">${L("sada", "now")}</span>` : ""}</div>`).join("")}</div>`;
const caution = d => `<p class="small mute">${L("Ako se jave povraćanje, proljev ili odbijanje hrane, ne povećavaj udio nove hrane. Ako ne prođe za dan, javi se veterinaru.", "If there’s vomiting, diarrhoea or refusal to eat, don’t raise the share of new food. If it doesn’t pass within a day, contact the vet.")}</p>
   ${d.conditions ? `<div class="alert">${ic("alert")}<div>${L("Pas ima upisano kronično stanje ili terapiju. Promjenu hrane prvo dogovori s veterinarom.", "Your dog has an ongoing condition or medication on record. Agree any food change with the vet first.")}</div></div>` : `<p class="small mute">${L("Za štene, bolesnog psa ili psa na veterinarskoj dijeti promjenu prvo dogovori s veterinarom.", "For a puppy, a dog that is ill or one on a veterinary diet, agree the change with the vet first.")}</p>`}
   ${d.allergies ? `<p class="small">${ic("alert")} ${L("Upisane alergije:", "Allergies on record:")} <b translate="no">${esc(d.allergies)}</b>. ${L("Provjeri sastav nove hrane.", "Check the new food’s ingredients.")}</p>` : ""}`;

/* prijelaz u tijeku se otvara; ako je gotov i čeka samo ocjenu, može se krenuti s novim */
export function startSwitch(pre) { const a = activeSwitch(); if (a && stateOf(a, today()).phase !== "review") openSwitch(a.id); else newSwitch(pre); }
function newSwitch(pre = {}) {
  const d = dog(), foods = list("food", f => f.type !== "treat").sort(byName);
  if (foods.length < 2) { toast("food", L("Dodaj i staru i novu hranu, pa napravi plan prijelaza.", "Add both the old and the new food, then make the switching plan.")); foodAddSheet(); return; }
  const to = pre.to && foods.some(f => f.id === pre.to) ? pre.to : "", used = feeds(d.id).map(r => r.food).find(id => id && id !== to && foods.some(f => f.id === id));
  const from = used || foods.find(f => f.id !== to).id; let days = 7;
  const opts = sel => foods.map(f => `<option value="${f.id}" ${f.id === sel ? "selected" : ""}>${esc(foodName(f))}</option>`).join("");
  openSheet(L("Prijelaz na novu hranu", "Switching to a new food"), `<form id="swF"><p class="small">${L("Nova hrana uvodi se postupno, da se probava navikne. Napravit ćemo plan i podsjetiti te na svaki korak.", "Introduce new food gradually so the digestion can adjust. We’ll make a plan and remind you of each step.")}</p>
   <label class="f" for="swA">${L("Sada jede", "Eating now")}</label><select id="swA" translate="no">${opts(from)}</select>
   <label class="f" for="swB">${L("Nova hrana", "New food")}</label><select id="swB" translate="no">${opts(to || foods.find(f => f.id !== from).id)}</select>
   <label class="f" id="swL">${L("Koliko dugo", "How long")}</label><div class="chips" role="group" aria-labelledby="swL">${DAYS.map(n => `<button type="button" class="chip" data-swd="${n}">${n} ${L("dana", "days")}</button>`).join("")}</div>
   <p class="small mute">${L("Za osjetljiv želudac odaberi 10 ili 14 dana.", "For a sensitive stomach, choose 10 or 14 days.")}</p>
   <div class="two"><div><label class="f" for="swS">${L("Početak", "Start")}</label><input type="date" id="swS" min="${today()}" value="${today()}" required></div><div><label class="f" for="swG">${L("Stare hrane na dan (g)", "Old food per day (g)")}</label><input type="number" inputmode="numeric" min="0" max="5000" id="swG" value="${dailyGrams(d.id, from) || ""}"></div></div>
   <div id="swP" style="margin-top:12px"></div>${caution(d)}
   <button class="btn" type="submit" style="margin-top:8px">${ic("bell")}${L("Započni i podsjećaj me", "Start and remind me")}</button></form>`);
  const read = () => ({from: $("#swA").value, to: $("#swB").value, grams: Math.max(0, +$("#swG").value || 0), steps: planSteps($("#swS").value || today(), days)});
  const show = () => { const v = read(), k = v.grams && (get(v.from) || {}).kcal > 0 && (get(v.to) || {}).kcal > 0;
    $("#swP").innerHTML = v.from === v.to ? `<p>${L("Odaberi dvije različite hrane.", "Choose two different foods.")}</p>` : table(v) + (v.grams ? `<p class="small mute">${k ? L("Količina nove hrane preračunata je prema kalorijama.", "The amount of new food is adjusted for calories.") : L("Bez kalorija obje hrane računamo gram za gram. Provjeri preporuku na pakiranju nove hrane.", "Without calories for both foods we count gram for gram. Check the feeding guide on the new food’s packaging.")}</p>` : ""); };
  const bs = [...$("#sheetBody").querySelectorAll("[data-swd]")], mark = () => bs.forEach(b => b.setAttribute("aria-pressed", +b.dataset.swd === days));
  bs.forEach(b => b.onclick = () => { days = +b.dataset.swd; mark(); show(); }); mark(); show();
  $("#swA").onchange = () => { $("#swG").value = dailyGrams(d.id, $("#swA").value) || ""; show(); };
  $("#swB").onchange = $("#swS").onchange = $("#swG").oninput = show;
  $("#swF").onsubmit = e => { e.preventDefault(); const v = read(); if (v.from === v.to) { toast("alert", L("Odaberi dvije različite hrane.", "Choose two different foods.")); return; }
    const a = activeSwitch(); if (a) endSwitch(a, stateOf(a, today()).phase === "review" ? "done" : "stop");
    const s = put(Object.assign({c: "foodsw", dog: d.id, state: "on"}, v)); toast("check", L("Plan je spreman, podsjetnici su postavljeni", "The plan is ready and reminders are set")); openSwitch(s.id); };
}
export function openSwitch(id) {
  const sw = get(id); if (!sw) return false; const d = get(sw.dog) || dog(), on = sw.state === "on", st = stateOf(sw, today());
  if (on && st.phase === "review" && get(sw.to)) { rateSheet(sw.to); return true; }
  const plan = on && st.phase === "full" ? feeds(sw.dog).filter(r => r.food === sw.from) : [];
  openSheet(L("Prijelaz na novu hranu", "Switching to a new food"), `<p><span class="mute">${L("Stara hrana", "Old food")}:</span> <b translate="no">${esc(fname(sw.from))}</b><br><span class="mute">${L("Nova hrana", "New food")}:</span> <b translate="no">${esc(fname(sw.to))}</b></p>
   ${!on ? `<p class="tag">${sw.state === "done" ? L("Završeno", "Finished") : L("Prekinuto", "Stopped")}</p>` : ""}${table(sw, on ? st.cur : null)}
   ${on ? `<p class="small mute">${L(`Dana ${dHR(st.review)} pitat ćemo te kako je podnosi.`, `On ${dHR(st.review)} we’ll ask how it’s going.`)}</p>` : ""}
   ${plan.length ? `<button class="btn" id="swPlan" style="margin-bottom:10px">${ic("bell")}${L("Stavi novu hranu u raspored obroka", "Put the new food in the meal schedule")}</button>` : ""}
   ${on ? `<div class="row wrapr">${st.phase === "mix" ? `<button class="btn ghost" id="swHold">${ic("pause")}${L(`Zadrži ovaj omjer ${HOLD} dana dulje`, `Keep this ratio ${HOLD} days longer`)}</button>` : ""}${get(sw.to) && st.phase !== "before" ? `<button class="btn ghost" id="swRx">${ic("heart")}${L("Zabilježi kako je podnosi", "Note how it’s tolerated")}</button>` : ""}<button class="btn ghost" id="swStop">${ic("x")}${L("Prekini plan", "Stop the plan")}</button></div>${caution(d)}` : ""}`);
  const b = (s, f) => { if ($(s)) $(s).onclick = f; };
  b("#swHold", () => { hold(sw); openSwitch(id); }); b("#swRx", () => rxSheet(sw.to));
  b("#swPlan", () => { const k = (get(sw.from) || {}).kcal, n = (get(sw.to) || {}).kcal; plan.forEach(r => save(Object.assign({}, r, {food: sw.to, grams: r.grams ? mix(r.grams, 100, k, n).new : r.grams}))); toast("check", L("Raspored obroka je promijenjen", "Meal schedule updated")); openSwitch(id); });
  b("#swStop", async () => { if (await confirmBox(L("Prekinuti plan prijelaza? Podsjetnici na sljedeće korake se brišu.", "Stop the switching plan? Reminders for the next steps will be deleted."), L("Prekini plan", "Stop the plan"))) { endSwitch(sw, "stop"); closeSheet(); } });
  return true;
}
/* kartica na Danas i u Hrani: što danas staviti u zdjelicu */
export function switchCard(always) {
  const sw = activeSwitch(); if (!sw) return ""; const t0 = today(), st = stateOf(sw, t0), nm = esc(fname(sw.to));
  if (!always && (st.phase === "before" || (st.phase === "full" && st.cur.date !== t0) || t0 > addDays(st.review, 14))) return "";
  const nx = st.next ? " · " + L(`sljedeći korak ${dShort(st.next.date)}`, `next step ${dShort(st.next.date)}`) : "";
  const [h, s] = st.phase === "review" ? [L(`Kako ${esc(dog().name)} podnosi novu hranu?`, `How is ${esc(dog().name)} doing on the new food?`), L("Dodirni i ocijeni je.", "Tap to rate it.")]
    : st.phase === "before" ? [L(`Prijelaz na novu hranu počinje ${dShort(sw.steps[0].date)}`, `Switching to new food starts ${dShort(sw.steps[0].date)}`), ""]
    : st.phase === "full" ? [L("Sada samo nova hrana", "New food only now"), ratio(sw, 100)]
    : [L(`Danas ${st.cur.pct} % nove hrane`, `Today ${st.cur.pct}% new food`), ratio(sw, st.cur.pct) + nx];
  return `<button class="card w swcard" data-foodsw="${sw.id}">${ic("sync")}<span class="grow"><b>${h}</b><br><span class="small mute"><span translate="no">${nm}</span>${s ? "<br>" + s.replace(/^ · /, "") : ""}</span></span>${ic("next", "sp")}</button>`;
}
