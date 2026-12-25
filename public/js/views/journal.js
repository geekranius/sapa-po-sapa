/* Dnevnik: kalendar svega, stanje i raspoloženje psa, AI analiza razdoblja */
import { $, esc, S, list, get, save, dog, people, dkey, hm, dHR, num, DAY, SK, fmtDur, fmtKm, plural, pad } from "../core.js";
import { t, L, LOCALE } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, attachBtn, mediaThumbs, hydrate } from "../ui.js";
import { ask, aiReady } from "../ai.js";
import { ctx, fillMsg } from "./learn.js";
import { VK } from "./care.js";
import { vetName } from "../vet-core.js";
import { autoShare, sysShare } from "../share.js";

export const MOODS = [[1,"Loše","#c2412a"],[2,"Slabije","#e88a3a"],[3,"Normalno","#c9b820"],[4,"Dobro","#7cba3c"],[5,"Odlično","#2f8a3a"]];
const TAGS = ["Razigran","Miran","Umoran","Nervozan","Uplašen","Reaktivan","Lajao","Zavijao","Uništavao","Slab apetit","Povraćao","Proljev","Šepao","Češao se","Puno spavao","Nemiran noću","Nezgoda u kući","Sretan na šetnji"];
let cur = new Date(); cur.setDate(1);
const dayItems = (d, k) => {
  const inDay = t => dkey(t) === k;
  return {
    walks: list("walk", r => r.dog === d.id && inDay(r.start)), ses: list("ses", r => r.dog === d.id && inDay(r.at)),
    meals: list("meal", r => r.dog === d.id && inDay(r.at)), vet: list("vet", r => r.dog === d.id && r.date === k),
    act: list("act", r => r.dog === d.id && inDay(r.at)), mood: list("mood", r => r.dog === d.id && r.day === k)[0], wt: list("weight", r => r.dog === d.id && inDay(r.at))
  };
};
export function vDnevnik() {
  const d = dog(), y = cur.getFullYear(), m = cur.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m+1, 0).getDate(), today = dkey(Date.now());
  const mon = new Date(y, m, 1).toLocaleDateString(LOCALE, {month: "long"});
  let cells = ""; for (let i = 0; i < first; i++) cells += `<span></span>`;
  for (let i = 1; i <= n; i++) { const k = `${y}-${pad(m+1)}-${pad(i)}`, it = dayItems(d, k);
    const md = it.mood ? MOODS[it.mood.mood-1] : null;   // raspoloženje 0 (samo bilješka ili fotografija) nema boju
    cells += `<button class="cday ${k===today?"today":""}" data-day="${k}"><b>${i}</b>${md ? `<i class="mood" style="background:${md[2]}"></i>` : ""}<span class="cdots">${it.walks.length?'<i class="w"></i>':""}${it.ses.length?'<i class="t"></i>':""}${it.meals.length?'<i class="f"></i>':""}${it.vet.length?'<i class="v"></i>':""}</span></button>`; }
  const ais = list("ai", r => r.dog === d.id).sort((a,b) => b.at - a.at).slice(0, 5);
  const todayMood = list("mood", r => r.dog === d.id && r.day === today)[0];
  return `<section class="sec"><div class="wrap"><div class="row wrapr"><h1>Dnevnik</h1><span class="sp"><button class="btn" data-day="${today}">${ic("smile")}${todayMood && MOODS[todayMood.mood-1] ? "Danas: " + MOODS[todayMood.mood-1][1] : "Kako je danas?"}</button></span></div>
  <div class="grid2" style="margin-top:14px"><div class="card w">
   <div class="row"><button class="iconbtn" id="calPrev" aria-label="Prethodni mjesec">${ic("back")}</button><h2 style="flex:1;text-align:center;text-transform:capitalize">${mon} ${y}</h2><button class="iconbtn" id="calNext" aria-label="Sljedeći mjesec">${ic("next")}</button></div>
   <div class="calg head">${["Pon","Uto","Sri","Čet","Pet","Sub","Ned"].map(x => `<span>${x}</span>`).join("")}</div><div class="calg">${cells}</div>
   <div class="legend small"><span><i class="w"></i>${L("šetnja", "walk")}</span><span><i class="t"></i>${L("trening", "training")}</span><span><i class="f"></i>${L("obrok", "meal")}</span><span><i class="v"></i>${L("veterinar", "vet")}</span><span><i class="mood" style="background:#7cba3c"></i>${L("stanje", "mood")}</span></div>
  </div><div>
   <div class="card"><h2>AI analiza</h2><p class="small mute">AI pregleda šetnje, trening, prehranu, zdravlje i dnevnik stanja za odabrano razdoblje, uoči obrasce i predloži što poboljšati.</p>
    <div class="chips" style="margin-top:8px">${[[1,"Danas"],[7,"Zadnjih 7 dana"],[30,"Zadnjih 30 dana"]].map(o => `<button class="chip" data-ai="${o[0]}">${o[1]}</button>`).join("")}</div>
    <div class="two" style="margin-top:8px"><input type="date" id="aiFrom" value="${dkey(Date.now() - 14*DAY)}" aria-label="Od"><input type="date" id="aiTo" value="${today}" aria-label="Do"></div><button class="btn ghost sm" id="aiRange" style="margin-top:8px">Analiziraj razdoblje</button></div>
   ${ais.length ? `<h3 style="margin-top:16px">Prethodne analize</h3><div class="list">${ais.map(a => `<button data-aiv="${a.id}">${ic("chat")}<span>${dHR(a.from)} – ${dHR(a.to)}<br><span class="small mute">${esc((get(a.by)||{}).name||"")}</span></span>${ic("next","sp")}</button>`).join("")}</div>` : ""}
  </div></div></div></section>`;
}
export function bindDnevnik() {
  if ($("#calPrev")) $("#calPrev").onclick = () => { cur.setMonth(cur.getMonth()-1); window.APP.render(); };
  if ($("#calNext")) $("#calNext").onclick = () => { cur.setMonth(cur.getMonth()+1); window.APP.render(); };
  if ($("#aiRange")) $("#aiRange").onclick = () => analyse($("#aiFrom").value, $("#aiTo").value);
  document.querySelectorAll("[data-ai]").forEach(b => b.onclick = () => { const n = +b.dataset.ai; analyse(dkey(Date.now() - (n-1)*DAY), dkey(Date.now())); });
  document.querySelectorAll("[data-aiv]").forEach(b => b.onclick = () => openAi(b.dataset.aiv));
}
export function openAi(id) { const a = get(id); if (!a) return; openSheet("AI analiza", `<p class="small mute">${dHR(a.from)} – ${dHR(a.to)}</p><div class="msg" id="aiOut"></div><div class="row wrapr" style="margin-top:12px"><button class="btn ghost" id="aiShare">${ic("send")}Podijeli</button></div>`); fillMsg($("#aiOut"), a.text); $("#aiShare").onclick = () => sysShare(a.text).catch(() => {}); }
export function openDay(k) {
  const d = dog(), it = dayItems(d, k), m = it.mood || {}, ppl = Object.fromEntries(people().map(p => [p.id, p]));
  let mood = m.mood || 0, energy = m.energy || 0, tags = (m.tags || []).slice(), media = (m.media || []).slice();
  const who = id => ppl[id] ? ` · ${esc(ppl[id].name)}` : "";
  const items = []
    .concat(it.walks.map(w => [w.start, `<button class="li" data-walk="${w.id}">${ic("walk")}<span>Šetnja ${fmtDur(w.dur||0)} · ${fmtKm(w.dist||0)}${who(w.by)}</span></button>`]))
    .concat(it.ses.map(s => [s.at, `<button class="li" data-skill="${s.sk}">${ic("train")}<span>${s.walk ? L("Šetnja", "Walk") + " · " : ""}${esc(SK[s.sk] ? SK[s.sk].name : s.sk)} ${s.ok}/${s.n}${who(s.by)}</span></button>`]))
    .concat(it.meals.map(x => [x.at, `<button class="li" data-meal="${x.id}">${ic("food")}<span>${esc((get(x.food)||{}).name || "Obrok")} · ${x.given||"?"} g · ${({all:"sve",part:"dio",none:"nije jeo",later:"kasnije"})[x.eaten]||""}${who(x.by)}</span></button>`]))
    .concat(it.vet.map(v => [0, `<button class="li" data-vet="${v.id}">${ic("heart")}<span>${esc(t(v.title))} · ${esc(t(VK[v.kind]||""))}${vetName(v) ? ` · <span translate="no">${esc(vetName(v))}</span>` : ""}${v.why ? `<br><span class="small mute" translate="no">${esc(v.why)}</span>` : ""}</span></button>`]))
    .concat(it.act.map(a => [a.at, `<div class="li">${ic("paw")}<span>${esc((window.D.enrich.find(e => e[0] === a.t)||[,"Aktivnost"])[1])}${who(a.by)}</span></div>`]))
    .concat(it.wt.map(w => [w.at, `<div class="li">${ic("scale")}<span>${num(w.kg)} kg</span></div>`]))
    .sort((a,b) => a[0] - b[0]).map(x => x[1]);
  openSheet(dHR(k + "T12:00:00"), `<h3>Kako je ${esc(d.name)} danas?</h3>
   <div class="moods">${MOODS.map(o => `<button type="button" data-mood="${o[0]}" aria-pressed="${mood===o[0]}" style="--mc:${o[2]}"><span class="face">${["😞","🙁","😐","🙂","😄"][o[0]-1]}</span>${o[1]}</button>`).join("")}</div>
   <label class="f">Energija</label><div class="chips">${[1,2,3,4,5].map(i => `<button type="button" class="chip" data-en="${i}" aria-pressed="${energy===i}">${["Vrlo niska","Niska","Normalna","Visoka","Vrlo visoka"][i-1]}</button>`).join("")}</div>
   <label class="f">Ponašanje i zdravlje</label><div class="chips">${TAGS.map(t => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="${tags.includes(t)}">${esc(t)}</button>`).join("")}</div>
   <label class="f" for="mdNote">Što se događalo? Zašto misliš da je tako?</label><textarea id="mdNote" placeholder="npr. gosti do kasno, grmljavina, novi pas u susjedstvu, promjena hrane…">${esc(m.note||"")}</textarea>
   <div id="mdMed">${mediaThumbs(media)}</div>
   <div class="row wrapr" style="margin-top:12px"><button class="btn" id="mdSave">${ic("check")}Spremi</button>${attachBtn("mood-form")}<button class="btn ghost" id="mdAi">${ic("chat")}AI analiza dana</button></div>
   ${(tags.some(t => ["Povraćao","Proljev","Šepao"].includes(t))) ? `<div class="alert">${ic("alert")}<div>Povraćanje, proljev ili šepanje koje traje dulje od dan-dva, ili uz slabost i odbijanje hrane: javi se veterinaru.</div></div>` : ""}
   <h3 style="margin-top:20px">Zapisi dana</h3><div class="list">${items.join("") || `<p class="mute">Nema zapisa za ovaj dan.</p>`}</div>`);
  const B = $("#sheetBody");
  B.querySelectorAll("[data-mood]").forEach(b => b.onclick = () => { mood = +b.dataset.mood; B.querySelectorAll("[data-mood]").forEach(x => x.setAttribute("aria-pressed", +x.dataset.mood === mood)); });
  B.querySelectorAll("[data-en]").forEach(b => b.onclick = () => { energy = +b.dataset.en; B.querySelectorAll("[data-en]").forEach(x => x.setAttribute("aria-pressed", +x.dataset.en === energy)); });
  B.querySelectorAll("[data-tag]").forEach(b => b.onclick = () => { const t = b.dataset.tag; tags = tags.includes(t) ? tags.filter(x => x !== t) : tags.concat(t); b.setAttribute("aria-pressed", tags.includes(t)); });
  window.APP.pendingAttach = ids => { media.push(...ids); $("#mdMed").innerHTML = mediaThumbs(media); hydrate($("#mdMed")); };
  /* dan se može spremiti i samo s bilješkom, oznakama ili fotografijom (raspoloženje 0 = nije odabrano) */
  $("#mdSave").onclick = () => { if (!mood && !tags.length && !media.length && !$("#mdNote").value.trim()) { toast("alert", "Odaberi kako je pas danas"); return; }
    save(Object.assign({c:"mood"}, m, {id: `mood_${d.id}_${k}`, dog: d.id, day: k, mood, energy, tags, note: $("#mdNote").value, media}));
    if (mood) autoShare("mood", `${["😞","🙁","😐","🙂","😄"][mood-1]} ${d.name}, ${dHR(k + "T12:00:00")}: ${t(MOODS[mood-1][1])}${tags.length ? " · " + tags.map(x => t(x)).join(", ") : ""}`, media);
    window.APP.pendingAttach = null; toast("check", "Spremljeno"); closeSheet(); };
  $("#mdAi").onclick = () => analyse(k, k);
}
function periodText(d, from, to) {
  const lines = []; let t = new Date(from + "T12:00:00").getTime(); const end = new Date(to + "T12:00:00").getTime();
  while (t <= end + 1000) { const k = dkey(t), it = dayItems(d, k); const p = [];
    if (it.mood) p.push(`${it.mood.mood ? "stanje " + it.mood.mood + "/5" : "bilješka"}${it.mood.energy ? ", energija " + it.mood.energy + "/5" : ""}${it.mood.tags && it.mood.tags.length ? " (" + it.mood.tags.join(", ") + ")" : ""}${it.mood.note ? ": " + it.mood.note : ""}`);
    if (it.walks.length) p.push(`šetnje: ${it.walks.map(w => Math.round((w.dur||0)/60) + " min/" + ((w.dist||0)/1000).toFixed(1) + " km").join(", ")}`);
    if (it.ses.length) p.push(`trening: ${it.ses.map(s => (SK[s.sk] ? SK[s.sk].name : s.sk) + " " + s.ok + "/" + s.n).join(", ")}`);
    if (it.meals.length) p.push(`obroci: ${it.meals.map(x => ((get(x.food)||{}).name || "?") + " " + (x.given||"?") + "g " + x.eaten).join(", ")}`);
    if (it.act.length) p.push(`obogaćivanje: ${it.act.length}×`);
    if (it.vet.length) p.push(`zdravlje: ${it.vet.map(v => v.title + [v.why, v.dx].filter(Boolean).map(x => " (" + x + ")").join("")).join(", ")}`);
    if (it.wt.length) p.push(`težina ${it.wt[0].kg} kg`);
    lines.push(`${k}: ${p.join("; ") || "nema zapisa"}`); t += DAY; }
  return lines.join("\n");
}
async function analyse(from, to) {
  if (!aiReady()) { toast("alert", "Spoji AI u Postavkama"); location.hash = "#postavke"; return; }
  const d = dog();
  openSheet("AI analiza", `<p class="small mute">${dHR(from + "T12:00:00")} – ${dHR(to + "T12:00:00")}</p><div class="msg" id="aiOut">Analiziram…</div><div class="row wrapr" style="margin-top:12px"><button class="btn ghost" id="aiShare" disabled>${ic("send")}Podijeli</button></div>`);
  try {
    const r = await ask([{role:"user", content: ctx() + "\n\nZapisi po danima:\n" + periodText(d, from, to) + "\n\nNapravi analizu ovog razdoblja: 1) kratki sažetak stanja psa, 2) uočeni obrasci i moguće veze (npr. manje šetnji i nemir, promjena hrane i apetit, stres i reaktivnost), 3) što ide dobro, 4) konkretni prijedlozi za sljedeći tjedan (trening, obogaćivanje, rutina, prehrana), 5) kada se javiti veterinaru, ako ima razloga. Budi konkretan i kratak. Ako podataka je malo, reci što bi bilo korisno bilježiti."}], {maxTokens: 2200});
    fillMsg($("#aiOut"), r); save({c:"ai", dog: d.id, from, to, text: r, at: Date.now()});
    $("#aiShare").disabled = false; $("#aiShare").onclick = () => sysShare(`🧠 ${d.name}: ${L("analiza", "analysis")} ${from} – ${to}\n\n${r}`).catch(() => {});
  } catch (e) { $("#aiOut").textContent = "Greška: " + e.message; }
}
