/* Danas: središnji ekran za svakodnevno korištenje */
import { $, esc, local, S, list, get, save, dog, person, people, dkey, hm, DAY, SK, grp, size, stageOf, ageTxt, daysTog, xpOf, lvlOf, streak, masteredAny, st, plural, sesLen, activeProbs } from "../core.js";
import { isEn, L } from "../i18n.js";
import * as REG from "../reg.js";
import { tourCardHtml, bindTourCard } from "../tour.js";
import { trackCardToday } from "./track.js";
import { mcpCardToday } from "./mcp.js";
import { gameCardToday, gamePromo } from "./game.js";
import { stockCardToday } from "./shop.js";
import { careCardToday } from "./hygiene.js";
import { switchCard } from "./foods.js";
import { bangCardToday } from "./bangs.js";
import { installSlot } from "../install.js";
import { ic, bic, dogPic } from "../ui.js";
import { focus, review, insights } from "./train.js";
import { remsToday, RK } from "./care.js";
import { walking } from "./walk.js";
import { status } from "../sync.js";

const searchField = () => `<button class="search gsopen" data-gsearch="">${ic("search")}<span>${L("Traži sve: vježbe, dnevnik, zdravlje…", "Search everything: training, journal, health…")}</span></button>`;
export function vDanas() {
  const d = dog(), p = person(), xp = xpOf(d.id), L = lvlOf(xp), strk = streak(d.id), today = dkey(Date.now()), now = new Date();
  const nowHM = String(now.getHours()).padStart(2,"0") + ":" + String(now.getMinutes()).padStart(2,"0");
  const doneToday = new Set(list("ses", r => r.dog === d.id && r.by === S.me && dkey(r.at) === today).map(s => s.sk));
  const rems = remsToday(d), meals = list("meal", r => r.dog === d.id && dkey(r.at) === today), walksT = list("walk", r => r.dog === d.id && dkey(r.start) === today);
  const mood = list("mood", r => r.dog === d.id && r.day === today)[0];
  const fids = focus(d), rv = review();
  const remRow = r => {
    let done = false, act = "";
    if (r.kind === "feed") { done = meals.some(m => m.plan === r.id) || meals.some(m => Math.abs(toMin(hm(m.at)) - toMin(r.time)) < 90); act = `data-meal-plan="${r.id}"`; }
    else if (r.kind === "walk") { done = walksT.some(w => Math.abs(toMin(hm(w.start)) - toMin(r.time)) < 120); act = `data-go="setnja"`; }
    else if (r.kind === "train") { done = r.sk ? doneToday.has(r.sk) : doneToday.size > 0; act = `data-go="trening"`; }
    else if (r.hyg) { done = list("hyg", x => x.dog === d.id && x.g === r.hyg && dkey(x.at) === today).length > 0; act = `data-care="${r.hyg}"`; }
    else act = `data-rem="${r.id}"`;
    const late = !done && !r.sw && r.time < nowHM;
    return `<button class="tl ${done?"done":""} ${late?"late":""}" ${act}><span class="timebig">${esc(r.time||"")}</span><span>${esc(r.title)}<br><span class="small mute">${esc(RK[r.kind]||"")}${r.grams ? " · " + r.grams + " g" : ""}${done ? " · gotovo" : late ? " · kasni" : ""}</span></span>${done ? ic("check","sp ok") : ic("next","sp")}</button>`;
  };
  const tasks = fids.map(id => taskRow(SK[id], doneToday.has(id), "Fokus tjedna")).join("") + (rv ? taskRow(rv, doneToday.has(rv.id), "Ponavljanje") : "");
  const sync = status.state === "auth" ? `<a class="pill warn" href="#ukucani">${ic("cloud")}Prijavi se ponovno za sinkronizaciju</a>` : "";
  return `<section class="band">${gamePromo()}<div class="wrap hero">
    <div class="hero-txt">
      <div class="row small" style="gap:8px">${ic("user")}<span>Bok, <b>${esc(p ? p.name : "")}</b></span>${sync}</div>
      <h1>${esc(d.name)}</h1>
      <div class="pills"><span class="pill">${esc(stageOf(d).name)}</span><span class="pill">${esc(ageTxt(d))}</span><span class="pill">${esc(d.breed)}</span>${d.arrived && daysTog(d) > 0 ? `<span class="pill">${daysTog(d)} ${plural(daysTog(d),"dan","dana","dana")} zajedno</span>` : d.arrived && d.arrived <= Date.now() ? `<span class="pill">Prvi dan zajedno</span>` : ""}</div>
      <div class="lvl"><div class="row"><b>Razina ${L.n} · ${L.t}</b><span class="sp small">${xp} XP</span></div><div class="meter" style="margin-top:6px"><i style="width:${Math.round(L.p*100)}%"></i></div>
      <div class="row small" style="margin-top:8px">${ic("flame")}<span>${isEn ? `${strk}-day streak` : `${strk} ${plural(strk,"dan","dana","dana")} zaredom`}</span><span class="sp">${masteredAny(d.id)} / ${SK ? Object.keys(SK).length : 0} vještina</span></div></div>
    </div>
    <div class="pic">${d.photoThumb && d.showPhoto !== false ? `<img class="herophoto" src="${esc(d.photoThumb)}" alt="${esc(d.name)}">` : ""}${dogPic({live:true, pose:"stand", scale:size(d).scale*.98+.02, cls:"hero-dog", prop:"ball", label:"Ilustracija psa " + d.name})}</div>
  </div></section>
  <section class="sec"><div class="wrap">${installSlot()}${askCard()}${tourCardHtml()}${betaCard()}
    ${searchField()}
    <div class="quick">
      <button class="qa big" data-go="setnja">${bic("setnja")}<b>${walking() ? "Šetnja u tijeku" : "Šetnja"}</b><span>${walking() ? "nastavi" : "GPS + trening"}</span></button>
      <button class="qa" data-meal-new="1">${bic("hrana")}<b>Obrok</b><span>${meals.length} danas</span></button>
      <button class="qa" data-go="trening">${bic("trening")}<b>Trening</b><span>${doneToday.size} danas</span></button>
      <button class="qa" data-day="${today}">${bic("stanje")}<b>Stanje</b><span>${mood && mood.mood ? ["Loše","Slabije","Normalno","Dobro","Odlično"][mood.mood-1] : "upiši"}</span></button>
      <label class="qa">${bic("foto")}<b>Foto</b><span>u dnevnik</span><input type="file" accept="image/*,video/*" multiple data-attach="day" hidden></label>
      <button class="qa" data-go="zdravlje">${bic("zdravlje")}<b>Zdravlje</b><span>${dueCount(d)}</span></button>
    </div>
  </div></section>
  <section class="sec"><div class="wrap grid2">
    <div>
      <div class="row" style="margin-bottom:10px"><h2>Danas</h2><a class="sp small" href="#podsjetnici">Podsjetnici</a></div>
      <div class="list tlist">${rems.map(remRow).join("") || `<p class="mute">Nema podsjetnika za danas. <a href="#podsjetnici">Postavi obroke i šetnje.</a></p>`}</div>
      <div class="row" style="margin:20px 0 10px"><h2>Trening</h2><span class="sp tag">${sesLen(d)} min po sesiji</span></div>
      ${tasks || `<p class="mute">Sve vještine iz plana su svladane. Odaberi novu u Treningu.</p>`}
      <details class="card" style="margin-top:12px" ${list("ses").length ? "" : "open"}><summary><b>Kako trenirati: 4 koraka</b></summary>
        <ol class="ssteps"><li><b>Pripremi:</b> 10–15 sitnih poslastica, mirno mjesto.</li><li><b>Odaberi vježbu</b> i pogledaj animaciju razine.</li><li><b>Radi kratko:</b> ${sesLen(d)} min; nakon svakog pokušaja dodirni Uspjeh ili Nije uspjelo.</li><li><b>Slušaj aplikaciju:</b> 8 od 10 znači dalje, ispod 5 od 10 znači olakšaj. Završi nečim lakim.</li></ol></details>
    </div>
    <div>
      <h2 style="margin-bottom:10px">Savjet trenera</h2>
      ${insights(d).map(i => `<div class="card tip" style="margin-bottom:10px">${ic(i[0])}<div>${esc(i[1])}</div></div>`).join("")}
      ${activeProbs(d.id).length ? `<h3 style="margin:16px 0 8px">Aktivni planovi</h3><div class="list">${activeProbs(d.id).map(pp => `<button data-prob="${pp.id}">${ic("help")}<span>${esc(pp.name)}</span><span class="sp mute small">${Math.max(0,Math.floor((Date.now()-pp.rec.start)/DAY))}. dan</span></button>`).join("")}</div>` : ""}
      ${careCardToday()}${switchCard()}${bangCardToday()}${mcpCardToday()}${trackCardToday()}${stockCardToday()}${gameCardToday()}
      <div class="row wrapr" style="margin-top:14px"><a class="btn ghost" href="#trener">${ic("chat")}Pitaj AI trenera</a><a class="btn ghost" href="#dnevnik">${ic("cal")}Dnevnik</a></div>
    </div>
  </div></section>`;
}
const toMin = s => { const [h, m] = String(s||"0:0").split(":").map(Number); return h*60 + m; };
function dueCount(d) { const t = dkey(Date.now() + 14*DAY); const n = list("vet", r => r.dog === d.id && r.due && !r.doneNext && r.due <= t).length; return n ? n + " " + plural(n,"rok","roka","rokova") : "sve u redu"; }
function taskRow(s, done, label) {
  const x = st(s.id);
  return `<button class="task ${done?"done":""}" data-skill="${s.id}">${dogPic({pose:s.pose, prop:s.prop, label:s.name, skill:s.id})}
   <span><span class="tag ${label==="Ponavljanje"?"":"b"}">${label}</span><b>${esc(s.name)}</b><span class="small mute">${x.done?"Svladano":"Razina "+(x.lvl+1)+"/"+s.levels.length+": "+esc(s.levels[x.lvl].t)}</span></span>
   <span class="btn sm">${done?ic("check")+"Opet":ic("next")+"Kreni"}</span></button>`;
}

/* beta: poziv na prijave i prijedloge dok korisnik ne pošalje prvu prijavu ili ga ne zatvori */
const betaCard = () => local.get("fbHintOff", 0) || local.get("fb", []).length ? "" : `<div class="card w" id="betaCard" style="margin-bottom:14px"><div class="row" style="align-items:flex-start">${ic("help")}<span style="flex:1"><b>${isEn ? "Paw to Paw is in beta." : "Šapa po šapa je u beta fazi."}</b> ${isEn ? "If something doesn’t work or you’re missing something, tell us with the ? at the top. We read every report." : "Ako nešto ne radi ili ti nešto nedostaje, javi nam preko ? gore. Svaku prijavu pročitamo."}</span><button class="iconbtn" id="betaOff" aria-label="${isEn ? "Close" : "Zatvori"}">${ic("x")}</button></div>
  <button class="btn ghost sm" id="betaFb" style="margin-top:8px">${ic("star")}${isEn ? "Report or suggest" : "Prijavi ili predloži"}</button></div>`;
/* pri ulasku u aplikaciju: korisnici od prije odluke (popis korisnika, anonimni podaci) dobivaju ovo pitanje jednom */
const askCard = () => REG.regConsent() !== null ? "" : `<div class="card w" id="askCard" style="margin-bottom:14px"><h3>${L("Pomozi nam razvijati aplikaciju", "Help us build the app")}</h3>
  ${REG.choicesHtml(L, {idp: "ask"})}<p class="small mute">${L("Oboje je dobrovoljno. Odluku mijenjaš u Postavkama.", "Both are optional. You can change this in Settings.")} <a href="${L("/privatnost.html", "/privacy.html")}">${L("Privatnost", "Privacy")}</a></p>
  <div class="row wrapr" style="margin-top:10px"><button class="btn" id="askAll">${ic("check")}${L("Prihvati oboje", "Accept both")}</button><button class="btn ghost" id="askSave">${L("Spremi odabir", "Save choice")}</button></div></div>`;
export function bindDanas() {
  bindTourCard();
  const ask = all => { REG.setChoices(all ? {reg: true, stats: true} : {reg: $("#askReg").checked, stats: $("#askStats").checked}); $("#askCard").remove(); };
  if ($("#askAll")) { $("#askAll").onclick = () => ask(true); $("#askSave").onclick = () => ask(false); }
  if ($("#betaFb")) $("#betaFb").onclick = () => import("../feedback.js").then(m => m.openFeedback());
  if ($("#betaOff")) $("#betaOff").onclick = () => { local.set("fbHintOff", 1); $("#betaCard").remove(); };
}
