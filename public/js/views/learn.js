/* Znanje, novosti, izvori, napredak, postignuća, AI trener */
import { $, esc, D, SK, PR, AR, DAY, dkey, S, list, get, save, dog, grp, stageOf, st, stBest, people, person, xpOf, lvlOf, streak, masteredAny, norm, plural, ageTxt, size, daysTog, activeProbs, local } from "../core.js";
import { breedName, isEn, t, L as tl, LOCALE } from "../i18n.js";
import { ic, toast, dogPic, openSheet, closeSheet, fillMsg } from "../ui.js";
export { fillMsg };
import { ask, aiReady, SYSTEM, PROVIDERS, aiCfg } from "../ai.js";
import { focus } from "./train.js";
import { harnessViz, initHarnessViz } from "../harness-viz.js";
import { autoShare } from "../share.js";

/* ---------- ZNANJE ---------- */
let q = "", artCat = "Sve";
export function vZnanje() {
  const d = dog(), g = grp(d), sg = stageOf(d), read = new Set(list("read", r => r.person === S.me).map(r => r.art));
  const scale = {stene:.55, mlado:.7, adolescent:.85, odrasli:1, senior:1};
  const cats = ["Sve", ...new Set(D.articles.map(a => a.cat))];
  const arts = D.articles.filter(a => artCat === "Sve" || a.cat === artCat);
  return `<section class="sec"><div class="wrap"><h1>Znanje</h1>
  <div class="search" style="margin:16px 0">${ic("search")}<input id="q" type="search" placeholder="Pretraži: lajanje, opoziv, štene, vrućina, haski…" value="${esc(q)}" aria-label="Pretraga"></div>
  <div id="results"></div>
  <h2 style="margin:24px 0 12px">Životni ciklus</h2>
  <div class="life">${D.stages.map(s => `<div class="${s.id===sg.id?"on":""}">${dogPic({pose:s.id==="senior"?"down":"stand", scale:scale[s.id]})}<div><b>${esc(s.name)}</b><span class="small">${esc(s.sub)}</span></div></div>`).join("")}</div>
  <div class="grid2" style="margin-top:14px"><div class="card"><h3>${esc(d.name)} je sada: ${esc(sg.name)}</h3><ul>${sg.focus.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
  <div class="card"><h3>Zdravlje i oprez</h3><ul>${sg.health.concat(sg.caution).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></div>
  <h2 style="margin:28px 0 12px">Profil pasmine: ${esc(g.name)}</h2>
  <div class="grid2"><div class="card w trait">${[["energija","Energija"],["neovisnost","Neovisnost"],["lov","Lovački nagon"],["osjetljivost","Osjetljivost"],["glasnost","Glasnost"],["vrucina","Osjetljiv na vrućinu"]].map(t => `<div class="r"><span>${t[1]}</span><span class="meter"><i style="width:${g.traits[t[0]]*20}%"></i></span></div>`).join("")}</div>
  <div class="card"><p>${esc(g.note)}</p>${g.dangers.length?`<p class="small"><b>Pazi na:</b> ${g.dangers.map(esc).join(" · ")}</p>`:""}<p class="small"><b>Ključne vještine:</b> ${g.focus.map(f => SK[f] ? esc(SK[f].name) : "").filter(Boolean).join(", ")}</p></div></div>
  <h2 style="margin:28px 0 12px">Članci</h2><div class="chips" style="margin-bottom:10px">${cats.map(c => `<button class="chip" data-acat="${c}" aria-pressed="${c===artCat}">${c}</button>`).join("")}</div>
  <div class="list">${arts.map(a => `<button data-art="${a.id}">${ic(read.has(a.id)?"check":"book")}<span>${esc(a.title)}</span><span class="sp small mute">${esc(a.cat)}</span>${ic("next")}</button>`).join("")}</div>
  <div class="row wrapr" style="margin-top:16px"><a class="btn ghost wrap" href="#izvori">${ic("doc")}Izvori i znanost iza aplikacije</a></div>
  </div></section>`;
}
export function znanjeEvents(ds) { if (ds.acat) { artCat = ds.acat; return true; } return false; }
export function setQ(v) { q = v; doSearch(); }
export function doSearch() {
  const box = $("#results"); if (!box) return; const t = norm(q).trim();
  if (t.length < 2) { box.innerHTML = ""; return; }
  const words = t.split(/\s+/).filter(w => w.length > 1).map(w => w.length > 5 ? w.slice(0, w.length - 2) : w);
  const rank = (title, rest) => { const a = norm(title), b = norm(rest); return words.reduce((s, w) => s + (a.includes(w) ? 3 : b.includes(w) ? 1 : 0), 0); };
  const pick = (arr, f) => arr.map(x => [x, f(x)]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 6).map(x => x[0]);
  const sk = pick(D.skills, s => rank(s.name, (D.skillTags[s.id] || "") + " " + s.why + " " + s.cat + " " + s.levels.map(l => l.t + " " + l.s.join(" ")).join(" ")));
  const pr = pick(D.problems, p => rank(p.name, p.why + " " + p.steps.join(" ")));
  const ar = pick(D.articles, a => rank(a.title + " " + a.tags, a.body.join(" ")));
  const nw = pick(newsAll(), n => rank(n[2], n[3]));
  const br = D.breeds.filter(b => words.some(w => norm(b[0]).includes(w) || norm(breedName(b[0])).includes(w)));
  const grpHits = [...new Set(br.map(b => b[1]))];
  const sec = (h, items) => items.length ? `<h3 style="margin:14px 0 6px">${h}</h3><div class="list">${items.join("")}</div>` : "";
  box.innerHTML = (sec("Vještine", sk.map(s => `<button data-skill="${s.id}">${ic("train")}<span>${esc(s.name)}</span>${ic("next","sp")}</button>`)) +
    sec("Problemi", pr.map(p => `<button data-prob="${p.id}">${ic("help")}<span>${esc(p.name)}</span>${ic("next","sp")}</button>`)) +
    sec("Članci", ar.map(a => `<button data-art="${a.id}">${ic("book")}<span>${esc(a.title)}</span>${ic("next","sp")}</button>`)) +
    sec("Novosti i istraživanja", nw.map(n => `<a href="#novosti">${ic("news")}<span>${esc(n[2])}</span>${ic("next","sp")}</a>`)) +
    sec("Pasmine", grpHits.map(g => `<div class="card w" style="margin:6px 0"><b>${esc(br.filter(b => b[1]===g).map(b => breedName(b[0])).join(", "))}</b> <span class="mute">· ${esc(D.groups[g].name)}</span><p class="small">${esc(D.groups[g].note)}</p></div>`)))
    || `<p class="mute">Nema rezultata za „${esc(q)}”. Pitaj AI trenera.</p>`;
}
export function openArt(id) {
  const a = AR[id]; let html = "", ul = false;
  a.body.forEach(l => { if (l.startsWith("- ")) { if (!ul) { html += "<ul>"; ul = true; } html += `<li>${esc(l.slice(2))}</li>`; return; }
    if (ul) { html += "</ul>"; ul = false; }
    const vz = l.match(/^\[viz:([a-z]+)\]$/); if (vz) { html += harnessViz(vz[1]); return; }
    html += l.startsWith("## ") ? `<h3>${esc(l.slice(3))}</h3>` : `<p>${esc(l)}</p>`; });
  if (ul) html += "</ul>";
  const refs = (REFMAP[id] || []).map(i => REFS[i]).filter(Boolean), sks = (a.skills || []).filter(k => SK[k]);
  openSheet(a.title, `<span class="tag">${esc(a.cat)}</span><div class="art" style="max-width:68ch;margin-top:10px">${html}</div>
   ${sks.length ? `<h3 style="margin-top:18px">${tl("Treninzi", "Training")}</h3><div class="list">${sks.map(k => `<button data-skill="${k}">${ic("train")}<span>${esc(SK[k].name)}</span>${ic("next", "sp")}</button>`).join("")}</div>` : ""}
   ${a.vid && a.vid.length ? `<h3 style="margin-top:18px">${tl("Videi", "Videos")}</h3><div class="vids" style="margin-top:8px">${a.vid.map(v => `<button class="vid" data-yt="${esc(v[1])}" data-title="${esc(v[0])}"><i>${ic("yt")}</i><span><b>${esc(v[0])}</b><span>${v[2] ? esc(v[2]) + " · " : ""}YouTube · ${tl("na engleskom", "in English")}</span></span></button>`).join("")}</div>` : ""}
   ${refs.length ? `<h3 style="margin-top:18px">Izvori</h3><div class="list">${refs.map(r => `<a href="${r[2]}" target="_blank" rel="noopener">${ic("doc")}<span>${esc(r[0])}<br><span class="small mute">${esc(r[1])}</span></span></a>`).join("")}</div>` : ""}`, {fav: "art:" + id});
  initHarnessViz($("#sheetBody"));
  if (!list("read", r => r.person === S.me && r.art === id).length) save({c:"read", person: S.me, art: id, at: Date.now()});
}

/* ---------- IZVORI ---------- */
export const REFS = [
 ["AVSAB: stav o humanoj dresuri pasa (2021.)","Temelj cijele aplikacije: isključivo metode nagrađivanja","https://avsab.org/wp-content/uploads/2021/08/AVSAB-Humane-Dog-Training-Position-Statement-2021.pdf"],
 ["Vieira de Castro i sur. (2020.), PLOS ONE","92 psa: averzivne metode povezane s više stresa i kortizola, i izvan treninga","https://pmc.ncbi.nlm.nih.gov/articles/PMC7743949/"],
 ["Casey i sur. (2021.), Scientific Reports","Psi su pesimističniji kad vlasnici koriste dvije ili više averzivnih metoda","https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8463679/"],
 ["China, Mills i Cooper (2020.), Frontiers in Vet. Science","Nagrađivanje učinkovitije od električne ogrlice, i kod opoziva","https://www.frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2020.00508/pdf"],
 ["Todd (2018.), Canine Research: prepreke humanoj dresuri","Zašto vlasnici i dalje kažnjavaju i kako to promijeniti","https://zoek.officielebekendmakingen.nl/blg-901945.pdf"],
 ["Dogs Trust: trening nagrađivanjem","Marker, nagrade, prvi koraci","https://www.dogstrust.org.uk/help-advice/training/positive-reinforcement-training-with-rewards"],
 ["Purdue Canine Welfare: izgradnja vještina","Znanstveni pregled pozitivnog treninga","https://caninewelfare.centers.purdue.edu/behavior/social-interactions/dog-to-person-skill-building"],
 ["Weber i sur. (2026.), Anthrozoös","Izbor metode dresure povezan je s etičkim stavom vlasnika","https://www.tandfonline.com/doi/full/10.1080/08927936.2025.2597086"],
 ["DeLeeuw i Williams (2026.), Frontiers in Vet. Science","Kako profesionalni treneri biraju metode","https://public-pages-files-2025.frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2026.1744448/pdf"],
 ["Njuškanje vs. poslušnost (2026.), Applied Animal Behaviour Science","Oba tečaja nagrađivanjem korisna, različiti učinci","https://www.sciencedirect.com/science/article/pii/S0168159126000158"],
 ["Malena DeMartini: separacijska anksioznost","Postupni trening ispod praga stresa","https://malenademartini.com/"],
 ["Courtney, B. (2019.), Fetch It!","Donošenje kroz igru i formalno, hvatanje, traženje (knjiga)","https://beverley-courtney.squarespace.com/fetch-it"],
 ["Mitchell, L. (2005.), The Clicked Retriever, Dogwise","Donošenje klikerom bez sile, lanac koraka (knjiga)","https://shop.clickertraining.com/products/the-clicked-retriever-lana-mitchell"],
 ["Battersea: nauči psa držati predmet","Držanje i podizanje s poda, korak po korak","https://www.battersea.org.uk/pet-advice/dog-advice/teach-your-dog-hold-item"],
 ["Karen Pryor Academy: teach a hold","Držanje oblikovanjem i klikerom","https://karenpryoracademy.com/?p=16650"],
 ["Quaternius: 3D modeli pasa (Shiba Inu, Husky)","Animirani modeli, licenca CC0 (javno vlasništvo), prilagođeni u aplikaciji","https://quaternius.com/"],
 ["Pryor, K., Don't Shoot the Dog","Temelji oblikovanja ponašanja (knjiga)","https://www.google.com/search?q=%22Don%27t+Shoot+the+Dog%22+Karen+Pryor"],
 ["McDevitt, L., Control Unleashed","Fokus i samokontrola uz uzbuđenje (knjiga)","https://www.google.com/search?q=%22Control+Unleashed%22+Leslie+McDevitt"],
 ["RSPCA Australia: oprema za učenje hodanja na povodcu","Preporuka: ham s prednjom kopčom i dvostruki povodac","https://kb.rspca.org.au/knowledge-base/what-equipment-should-i-use-when-teaching-my-dog-or-puppy-to-walk-on-a-leash"],
 ["Tellington TTouch: vođenje s dvije točke dodira","Ham s alkom na leđima i prsima; samo prednja alka izvlači ham u stranu","https://ttouch.com/Detailed/Shop/Dogs/Equipment/TTouch_Connector_4586.html"],
 ["Lloyd i Roe (2014.), TTouch u obuci pasa vodiča","Dvije točke dodira i „pitaj i pusti” signali za hod u ravnoteži","https://researchonline.jcu.edu.au/34437/1/34437%20Lloyd%20and%20Roe%202014.pdf"],
 ["Lafuente i sur. (2019.), Veterinary Record","Hamovi mogu smanjiti ispruženost ramena: važni su oblik i prilagodba","https://pubmed.ncbi.nlm.nih.gov/30455191/"]
];
const REFMAP = {dvijekopce:[18,19,20,21], metoda:[0,1,2,3,4], uci:[0,5,6], nagrade:[5,6], stres:[1,2], prag:[0], sklonite:[0], trener:[0,7,8], obogacivanje:[9], dosljednost:[4], donosenje:[11,12,13,14], igracke:[11], igranagrada:[16], oblikovanje:[14,15], knjige:[11,12,15,16]};
export function vIzvori() {
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>Izvori i znanost</h1>
  <div class="card" style="margin-top:14px"><h3>Kako je sadržaj nastao</h3><p>Upute, savjeti, planovi i pravila u aplikaciji temelje se na stavu AVSAB-a o humanoj dresuri i istraživanjima ispod: nagrađivanje, upravljanje okolinom, desenzitizacija i kontrauvjetovanje. Konkretne korake za vještine napisao je Claude (AI) prema tim načelima i praksi poznatih trenera koji rade bez sile (Kikopup, Susan Garrett, Leslie McDevitt, Karen Overall, Malena DeMartini). Sadržaj nije prošao recenziju certificiranog trenera i ne zamjenjuje veterinara.</p></div>
  <h2 style="margin:22px 0 10px">Istraživanja i stručni stavovi</h2>
  <div class="list">${REFS.map(r => `<a href="${r[2]}" target="_blank" rel="noopener">${ic("doc")}<span>${esc(r[0])}<br><span class="small mute">${esc(r[1])}</span></span></a>`).join("")}</div>
  <h2 style="margin:22px 0 10px">Gdje se što primjenjuje</h2>
  <div class="grid2"><div class="card w"><h3>Pametni plan i trening</h3><ul class="small"><li>Pravilo 80% (8 od 10) i kratke sesije: osnove operantnog učenja</li><li>3 D (trajanje, udaljenost, ometanje), jedno po jedno</li><li>Korak unatrag kad ne ide: učenje bez frustracije</li><li>Odvojeni napredak po ukućanu: psi ne generaliziraju automatski na novu osobu</li></ul></div>
  <div class="card w"><h3>Problemi i AI</h3><ul class="small"><li>Trijaža s crvenim zastavicama i upućivanjem veterinaru</li><li>Upravljanje okolinom prije treninga</li><li>AI trener ima uputu da preporučuje isključivo humane metode (AVSAB 2021.)</li></ul></div></div>
  </div></section>`;
}

/* ---------- NOVOSTI ---------- */
let newsType = "Sve", remote = null;
export function newsAll() { return (remote || []).concat(D.news).filter((n, i, a) => a.findIndex(m => m[5] === n[5]) === i); }
export async function loadNews(rerender) {
  try { const r = await fetch("/news.json", {cache:"no-cache"}); if (r.ok) { const j = await r.json(); remote = (j.items || []).filter(n => /^https:\/\//.test(n.url)).map(n => { const e = isEn && n.en || {}; return [n.date, e.type || n.type, e.title || n.title, e.summary || n.summary, n.source, n.url]; }); if (rerender) rerender(); } } catch (e) {}
}
export function vNovosti() {
  const all = newsAll().sort((a,b) => String(b[0]).localeCompare(String(a[0])));
  const types = ["Sve", ...new Set(all.map(n => n[1]))];
  const ls = all.filter(n => newsType === "Sve" || n[1] === newsType);
  const fmt = s => { const p = String(s).split("-"); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(LOCALE, {day: "numeric", month: "short", year: "numeric"}) : p.length === 2 ? new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(LOCALE, {month: "long", year: "numeric"}) : esc(s); };
  return `<section class="sec"><div class="wrap"><h1>Novosti iz svijeta humane dresure</h1>
  <p class="mute" style="max-width:66ch">Istraživanja, zakoni, stručni stavovi (white papers) i zajednice u kojima vlasnici dijele iskustva. Popis se nadopunjuje jednom tjedno.</p>
  <div class="chips" style="margin:16px 0">${types.map(t => `<button class="chip" data-ntype="${esc(t)}" aria-pressed="${t===newsType}">${esc(t)}</button>`).join("")}</div>
  <div class="grid2"><div class="news">${ls.map(n => `<article class="newsi"><div class="row wrapr"><span class="tag ${n[1]==="Istraživanje"?"b":n[1]==="Zakon"?"c":""}">${esc(n[1])}</span><span class="small mute">${fmt(n[0])}</span></div>
    <h3>${esc(n[2])}</h3><p>${esc(n[3])}</p>${/^https:\/\//.test(n[5])?`<a href="${esc(n[5])}" target="_blank" rel="noopener">${esc(n[4]||"Izvor")} ${ic("ext")}</a>`:""}</article>`).join("")}</div>
  <div><div class="card"><h2 style="margin-bottom:8px">Prati i uči od drugih</h2><p class="small mute">Blogovi, podcasti i zajednice gdje vlasnici dijele iskustva i napredak.</p>
   <div class="list">${D.follow.map(f => `<a href="${f[2]}" target="_blank" rel="noopener">${ic("ext")}<span>${esc(f[0])}<br><span class="small mute">${esc(f[1])}</span></span></a>`).join("")}</div></div>
   <div class="card w" style="margin-top:14px"><h3>Kako čitati novosti</h3><ul class="small"><li>Jedno istraživanje rijetko je konačan odgovor; važan je zbroj dokaza.</li><li>Pazi na stranice koje „prodaju” brza rješenja ili opremu za kažnjavanje.</li><li>Kod zdravlja i ozbiljnih problema ponašanja zadnju riječ ima veterinar.</li></ul></div></div></div>
  </div></section>`;
}
export function newsEvents(ds) { if (ds.ntype) { newsType = ds.ntype; return true; } return false; }

/* ---------- NAPREDAK i ACHIEVEMENTI ---------- */
export function checkAch() {
  const d = dog(); if (!d) return; const have = new Set(list("ach", r => r.dog === d.id).map(r => r.aid));
  const ses = list("ses", r => r.dog === d.id), strk = streak(d.id), m = masteredAny(d.id);
  const soc = list("soc", r => r.dog === d.id).length, rd = list("read", r => r.person === S.me).length, en = list("act", r => r.dog === d.id).length;
  const walks = list("walk", r => r.dog === d.id), meals = list("meal", r => r.dog === d.id), moods = list("mood", r => r.dog === d.id), vets = list("vet", r => r.dog === d.id);
  const T = {start:1, s1:ses.length>=1, s10:ses.length>=10, s50:ses.length>=50, s150:ses.length>=150, st3:strk>=3, st7:strk>=7, st30:strk>=30,
    lv1:list("sk", r => r.dog === d.id && r.lvl >= 1).length >= 1, m1:m>=1, m5:m>=5, m12:m>=12,
    found:D.skills.filter(s => s.cat === "Temelji").every(s => stBest(s.id).done), back:(JSON.parse(localStorage.getItem("sapa.backUsed")||"0"))>=1,
    short:ses.filter(s => s.dur < 300 && s.n >= 3).length >= 5, perfect:ses.some(s => s.ok >= 10 && s.ok === s.n), prob:list("prob", r => r.dog === d.id).length>=1,
    read5:rd>=5, read15:rd>=15, soc10:soc>=10, soc30:soc>=30, enr10:en>=10, enr50:en>=50, ai:list("ai", r => r.dog === d.id).length>=1 || !!localStorage.getItem("sapa.aiUsed"), pack: list("dog").length>=2,
    w1:walks.length>=1, w25:walks.length>=25, km50: walks.reduce((a,w) => a + (w.dist||0), 0) >= 50000, meal30: meals.length >= 30, mood14: moods.length >= 14, vet1: vets.length >= 1, team: people().length >= 2, photo10: list("media", r => r.dog === d.id).length >= 10};
  const got = ACH.filter(a => T[a.id] && !have.has(a.id)); if (!got.length) return;
  got.forEach(a => save({c:"ach", id:`ach_${d.id}_${a.id}`, dog: d.id, aid: a.id, at: Date.now()}));
  /* više odjednom (npr. nakon uvoza podataka): jedna obavijest i jedna poruka */
  toast("star", got.length === 1 ? t("Postignuće") + ": " + got[0].n : tl(`Nova postignuća: ${got.length}`, `New achievements: ${got.length}`));
  autoShare("ach", got.map(a => `🏆 ${d.name} · ${a.n}: ${a.d}`).join("\n"));
}
export const ACH = D.ach.concat([
 {id:"w1",n:"Prva zabilježena šetnja",d:"Spremi šetnju"},{id:"w25",n:"Istraživači",d:"25 šetnji"},{id:"km50",n:"50 kilometara",d:"Ukupno 50 km šetnje"},
 {id:"meal30",n:"Dnevnik hrane",d:"30 zabilježenih obroka"},{id:"mood14",n:"Čitam svog psa",d:"14 dana dnevnika stanja"},{id:"vet1",n:"Zdravstveni karton",d:"Prvi zapis o zdravlju"},
 {id:"team",n:"Timski rad",d:"Dva ili više ukućana u aplikaciji"},{id:"photo10",n:"Album",d:"10 fotografija ili videa"}
].map(a => Object.assign(a, {n: t(a.n), d: t(a.d)})));   // D.ach je već preveden
export function vNapredak() {
  const d = dog(), ses = list("ses", r => r.dog === d.id), tot = ses.reduce((a,s) => a + s.n, 0), ok = ses.reduce((a,s) => a + s.ok, 0), mins = Math.round(ses.reduce((a,s) => a + s.dur, 0)/60);
  const walks = list("walk", r => r.dog === d.id), km = walks.reduce((a,w) => a + (w.dist||0), 0)/1000;
  const have = new Set(list("ach", r => r.dog === d.id).map(r => r.aid)), xp = xpOf(d.id), L = lvlOf(xp), ppl = people();
  const started = D.skills.filter(s => list("sk", r => r.dog === d.id && r.skill === s.id && (r.ses || r.lvl || r.done)).length);
  return `<section class="sec"><div class="wrap"><h1>Napredak: ${esc(d.name)}</h1>
  <div class="row small" style="margin-top:6px"><b>Razina ${L.n} · ${L.t}</b><span class="sp">${xp} XP</span></div><div class="meter" style="margin-top:6px"><i style="width:${Math.round(L.p*100)}%"></i></div>
  <div class="stats" style="margin-top:18px">${[[ses.length,tl("sesija", "sessions")],[tot?Math.round(ok/tot*100)+"%":"–",tl("uspjeha", "success rate")],[mins+" min",tl("treninga", "of training")],[walks.length,tl("šetnji", "walks")],[km.toLocaleString(LOCALE, {minimumFractionDigits: 1, maximumFractionDigits: 1})+" km",tl("hodano", "walked")],[streak(d.id),tl("dana zaredom", "days in a row")],[masteredAny(d.id),tl("svladanih vještina", "skills mastered")]].map(s => `<div class="stat card"><b>${s[0]}</b><span class="small mute">${s[1]}</span></div>`).join("")}</div>
  <div class="row wrapr" style="margin-top:14px"><button class="btn ghost" id="shareProg">${ic("send")}Podijeli napredak</button></div>
  </div></section>
  <section class="sec"><div class="wrap"><h2 style="margin-bottom:10px">Vještine po ukućanima</h2>
  ${started.length ? `<div class="scroll"><table class="mtx"><thead><tr><th>Vještina</th>${ppl.map(p => `<th><i class="dot" style="background:${esc(p.color||"#888")}"></i>${esc(p.name)}</th>`).join("")}</tr></thead><tbody>${started.map(s => `<tr><td><button class="linkbtn" data-skill="${s.id}">${esc(s.name)}</button></td>${ppl.map(p => { const y = st(s.id, p.id); return `<td>${y.done ? "✓" : y.ses || y.lvl ? `r${y.lvl+1}${y.n ? " · " + Math.round(y.ok/y.n*100) + "%" : ""}` : "–"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="mute">Još nema treninga.</p>`}
  </div></section>
  <section class="sec"><div class="wrap"><h2 style="margin-bottom:12px">Postignuća <span class="mute small">${have.size}/${ACH.length}</span></h2>
  <p class="small mute" style="margin:-4px 0 10px">Dodirni osvojeni bedž za karticu koju možeš objaviti na društvenim mrežama.</p>
  <div class="ach">${ACH.map(a => have.has(a.id) ? `<button class="badge share" data-achcard="${a.id}"><span class="medal">${ic("star")}</span><b>${esc(a.n)}</b><span>${esc(a.d)}</span><span class="small">${ic("send")} Podijeli</span></button>` : `<div class="badge off"><span class="medal">${ic("lock")}</span><b>${esc(a.n)}</b><span>${esc(a.d)}</span></div>`).join("")}</div></div></section>
  ${local.get("statsConsent", null) === null ? `<section class="sec"><div class="wrap"><div class="card w consent"><h3>Pomozi da aplikacija bude pametnija</h3>
   <p>${tl("Ako pristaneš, aplikacija šalje <b>anonimne</b> podatke o treningu: skupinu pasmine, veličinu, dob u mjesecima, vještinu, razinu i broj uspjeha. Bez imena, e-maila, lokacije, fotografija i oznake uređaja. Iz tih podataka svi dobivaju „Iskustvo zajednice”: koliko drugim psima treba za neku vještinu.", "If you agree, the app sends <b>anonymous</b> training data: breed group, size, age in months, skill, level and number of successes. No name, email, location, photos or device ID. From this data everyone gets “Community experience”: how long other dogs take to learn a skill.")}</p>
   <div class="row wrapr"><button class="btn" data-consent="1">Pristajem</button><button class="btn ghost" data-consent="0">Ne, hvala</button></div><p class="small mute" style="margin-top:6px">Odluku možeš promijeniti u Postavkama.</p></div></div></section>` : ""}`;
}
export function progressText() {
  const d = dog(), xp = xpOf(d.id), L = lvlOf(xp), ses = list("ses", r => r.dog === d.id && r.at > Date.now() - 7*DAY), walks = list("walk", r => r.dog === d.id && r.start > Date.now() - 7*DAY);
  const km = walks.reduce((a,w) => a + (w.dist||0), 0)/1000;
  return isEn ? `🐾 ${d.name} · level ${L.n} (${t(L.t)})\nThis week: ${ses.length} training sessions, ${walks.length} walks (${km.toFixed(1)} km)\nSkills mastered: ${masteredAny(d.id)} · streak ${streak(d.id)} days\n— Paw to Paw` : `🐾 ${d.name} · razina ${L.n} (${L.t})\nOvaj tjedan: ${ses.length} treninga, ${walks.length} šetnji (${km.toFixed(1)} km)\nSvladano vještina: ${masteredAny(d.id)} · niz ${streak(d.id)} dana\n— Šapa po šapa`;
}

/* ---------- AI TRENER ---------- */
const QUICK = ["Što da treniramo ovaj tjedan?","Kako da prestane vući na povodcu?","Kako ga pripremiti za vožnju autom od 2 sata?","Kako znam da je pod stresom?","Ideje za mentalni rad kad pada kiša"];
let chat = [], busy = false;
export function ctx() {
  const d = dog(), sg = stageOf(d), p = person();
  const sk = D.skills.filter(s => st(s.id).ses || st(s.id).done).map(s => `${s.name}: ${st(s.id).done?"svladano":"razina "+(st(s.id).lvl+1)+"/"+s.levels.length}`).join("; ");
  const w = list("weight", r => r.dog === d.id).sort((a,b) => b.at - a.at)[0];
  return `Profil psa: ime ${d.name}; pasmina ${d.breed} (grupa: ${grp(d).name}); veličina ${size(d).name}; dob ${ageTxt(d)}; faza: ${sg.name}; spol ${d.sex==="f"?"ženka":"mužjak"}${d.neut?", kastriran/a":""}; ${w ? "težina " + w.kg + " kg; " : ""}podrijetlo ${{uzgajivac:"uzgajivač ili štene",skloniste:"sklonište / udomljen",drugi:"od drugog vlasnika"}[d.origin]||"-"}; zajedno ${daysTog(d)} dana; kućanstvo: ${d.kids?"djeca, ":""}${d.cats?"mačke, ":""}${d.dogs?"drugi psi, ":""}ukućana u aplikaciji: ${people().length}.
Pita: ${p ? p.name : "vlasnik"}. Aktivni problemi: ${activeProbs(d.id).map(x => x.name).join(", ")||"nema"}.
Vještine (ova osoba): ${sk||"još nema"}. Fokus tjedna: ${focus(d).map(id => SK[id].name).join(", ")}.`;
}
export function vTrener() {
  const c = aiCfg();
  return `<section class="sec"><div class="wrap" style="max-width:860px"><h1>AI trener</h1>
  <p class="mute">Pitanje ide s punim kontekstom: pasmina, dob, faza, problemi i napredak. Odgovara isključivo u duhu metode nagrađivanja.</p>
  ${aiReady() ? `<p class="small">Spojeno: <b>${esc(PROVIDERS[c.provider].name)}</b> · <a href="#postavke">promijeni</a></p>` : `<div class="alert">${ic("alert")}<div>Spoji svoj AI (Claude, ChatGPT, Gemini, Grok…) u <a href="#postavke">Postavkama</a>. Ključ ostaje samo na ovom uređaju.</div></div>`}
  <div class="card w" style="margin-top:12px"><div class="row wrapr"><div style="flex:1;min-width:220px"><h3>${tl("Bez API ključa: pitaj svoj AI", "No API key: ask your own AI")}</h3><p class="small mute">${tl("Izvezi sve o psu kao Markdown za ChatGPT, Claude ili Gemini, a odgovor vrati ovamo. Aplikacija upiše bilješke, podsjetnike, zdravlje i kalendar nakon tvoje potvrde.", "Export everything about your dog as Markdown for ChatGPT, Claude or Gemini, then bring the answer back. The app records notes, reminders, health and calendar entries once you confirm.")}</p></div>
   <span class="row wrapr"><button class="btn" data-ai-ext>${ic("send")}${tl("Izvezi i pitaj", "Export and ask")}</button><button class="btn ghost" data-ai-import>${ic("paste")}${tl("Uvezi odgovor", "Import an answer")}</button><a class="btn ghost" href="#mcp">${ic("plug")}MCP</a></span></div></div>
  <div class="chips" style="margin-top:14px">${QUICK.map(t => `<button class="chip" data-quick="${esc(t)}">${esc(t)}</button>`).join("")}</div>
  <div class="msgs" id="msgs"></div>
  <form class="chatbox" id="chatF"><textarea id="chatIn" placeholder="${tl("Pitaj bilo što o svom psu…", "Ask anything about your dog…")}" aria-label="${tl("Pitanje treneru", "Question for the trainer")}"></textarea><button class="btn" type="submit" aria-label="Pošalji">${ic("send")}</button></form>
  </div></section>`;
}
const msgNode = m => { const el = document.createElement("div"); el.className = "msg" + (m.role === "user" ? " me" : ""); fillMsg(el, m.content); if (m.role === "assistant") actBtn(el, m.content); return el; };
/* prijedlozi upisa iz odgovora AI trenera */
export function actBtn(el, text) {
  if (!/```sapa|"actions"\s*:/.test(text || "")) return;
  import("../actions.js").then(({ parseActions }) => { const p = parseActions(text); if (!p.actions.length) return;
    const b = document.createElement("button"); b.className = "btn sm"; b.style.marginTop = "8px"; b.innerHTML = ic("check") + esc(tl(`Pregledaj prijedloge (${p.actions.length})`, `Review suggestions (${p.actions.length})`));
    b.onclick = () => import("../aiflow.js").then(({ reviewActions }) => { openSheet(tl("Prijedlozi AI trenera", "AI coach suggestions"), `<div id="aiRv"></div>`); reviewActions($("#aiRv"), {actions: p.actions, answer: ""}, {dogId: dog().id, source: "ai-chat", onDone: () => { b.remove(); closeSheet(); }}); });
    el.appendChild(b); });
}
export function bindChat() {
  if (window.APP.ask) { $("#chatIn").value = window.APP.ask; window.APP.ask = ""; }   // pitanje iz pretrage
  const box = $("#msgs"); chat.forEach(m => box.appendChild(msgNode(m)));
  const send = async text => {
    text = text.trim(); if (!text || busy) return;
    if (!aiReady()) { import("../aiflow.js").then(m => m.extAiSheet({question: text})); return; }
    busy = true; chat.push({role:"user", content:text}); box.appendChild(msgNode({role:"user", content:text}));
    const out = msgNode({role:"assistant", content:"Razmišljam…"}); box.appendChild(out); $("#chatIn").value = "";
    try {
      const hist = chat.slice(-10).map((m, i) => i === 0 ? {role:m.role, content: ctx() + "\n\n" + m.content} : m);
      if (hist[0].role !== "user") hist.shift();
      const { CHAT_ACTIONS } = await import("../aiflow.js");
      const r = await ask(hist, {system: SYSTEM + CHAT_ACTIONS()});
      fillMsg(out, r); actBtn(out, r); chat.push({role:"assistant", content:r}); localStorage.setItem("sapa.aiUsed", "1");
    } catch (e) { chat.pop(); fillMsg(out, "Greška: " + e.message); }
    busy = false;
  };
  $("#chatF").onsubmit = e => { e.preventDefault(); send($("#chatIn").value); };
  $("#chatIn").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("#chatIn").value); } };
  document.querySelectorAll("[data-quick]").forEach(b => b.onclick = () => send(b.dataset.quick));
  const ext = $("[data-ai-ext]"); if (ext) ext.onclick = () => import("../aiflow.js").then(m => m.extAiSheet({question: $("#chatIn").value.trim()}));
  const imp = $("[data-ai-import]"); if (imp) imp.onclick = () => import("../aiflow.js").then(m => { openSheet(tl("Uvezi odgovor AI-a", "Import an AI answer"), `<p class="small mute">${tl("Zalijepi odgovor svog AI-a (s blokom „sapa”) ili učitaj .md datoteku.", "Paste your AI’s answer (with the “sapa” block) or load an .md file.")}</p><textarea id="xa" rows="6"></textarea><div class="row wrapr" style="margin-top:8px"><button class="btn" id="xRead">${ic("sparkle")}${tl("Pročitaj odgovor", "Read the answer")}</button><label class="btn ghost">${ic("upload")}${tl("Učitaj .md", "Load .md")}<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" id="xFile" hidden></label></div><div id="xOut"></div>`);
    $("#xRead").onclick = () => m.importAnswer($("#xa").value, $("#xOut")); $("#xFile").onchange = async e => { const f = e.target.files[0]; if (f) { $("#xa").value = await f.text(); m.importAnswer($("#xa").value, $("#xOut")); } }; });
}
