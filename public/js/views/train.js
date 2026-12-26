/* Trening: pametni plan, vještine, sesije, animacije, socijalizacija, obogaćivanje, problemi */
import { clickerToggle } from "./clicker.js";
import { $, esc, D, SK, animOf, PR, AR, DAY, dkey, S, list, get, save, dog, grp, ageM, daysTog, stageOf, sesLen, st, setSt, stBest, reqMet, activeProbs, people, person, weekKey, plural, fmtDur, local, norm } from "../core.js";
import { L as tl, t } from "../i18n.js";
import { ic, toast, dogPic, openSheet, closeSheet, attachBtn, mediaThumbs } from "../ui.js";
import { thumbSVG } from "../scene.js";
import { autoShare } from "../share.js";
import { harnessViz, initHarnessViz, stopHarnessViz } from "../harness-viz.js";
import { track, skillStats } from "../hub.js";
import { finderHTML, filterEvent, setCat, setTQ, afterFilter } from "./skillfind.js";
export { setTQ };
import { askBtn, favBtn, favWrap } from "../favs.js";
import { fillChallenges, progState } from "./challenge.js";

/* ---------- pametni plan ---------- */
const STG = {
  stene:{marker:8,ime:8,wc:9,kavez:6,rukovanje:7,nadi:5,dodir:6,sam:6,natezanje:3,pusti:4,auto:3,slobodno:4,podloge:6,vrti:2},
  mlado:{povodac:5,dolazak:6,mjesto:5,pusti:4,ostavi:3,pozdrav:4,kontakt:4,rukovanje:3,brada:2,platforma:2,dugipovodac:3},
  adolescent:{impuls:6,mjesto:6,dolazak:6,povodac:5,ostavi:5,cekaj:4,ostani:4,kontakt:4,okret:3,mimoilazak:3,dugipovodac:3,kutije:2},
  odrasli:{nokti:2,brnjica:2},
  senior:{nadi:8,dodir:5,rukovanje:7,mjesto:4,nokti:3,dolazak:-3,povodac:-2,donesi:-5,natezanje:-3,kutije:7,brada:4,stoj:3,platforma:-3,slalom:-4,obruc:-4,cunj:-4,natrag:-2,nabok:-2,naklon:-2}
};
export function score(d, s, pid) {
  const x = st(s.id, pid);
  if (x.done) return -99;
  if (ageM(d) * 4.35 < s.minW) return -99;
  let sc = 10 - s.diff * 2;
  sc += (STG[stageOf(d).id] || {})[s.id] || 0;
  const f = grp(d).focus.indexOf(s.id); if (f >= 0) sc += 6 - f * .6;
  (d.goals||[]).forEach(g => { const G = D.goals.find(z => z.id === g); if (G && G.skills.includes(s.id)) sc += 6; });
  activeProbs(d.id).forEach(p => { if (p.plan.includes(s.id)) sc += 8; });
  if (d.kids && ["pozdrav","mjesto","rukovanje","pusti"].includes(s.id)) sc += 3;
  if (d.cats && ["pogledaj","ostavi","mjesto"].includes(s.id)) sc += 3;
  if (d.origin === "skloniste" && daysTog(d) < 21) { if (["mjesto","nadi","dodir","sam","ime","marker","kontakt"].includes(s.id)) sc += 5; else if (s.diff >= 3) sc -= 6; }
  if (d.exp === "prvi" && s.id === "marker") sc += 6;
  if (s.req.some(r => !reqMet(r, pid))) sc -= 40;
  if (x.ses > 0) sc += 4;
  /* netko drugi u kućanstvu već je svladao: lakše je i za ovu osobu */
  if (stBest(s.id).done) sc += 2;
  return sc;
}
export function focus(d) {
  const key = `focus_${d.id}_${S.me}`;
  const f = local.get(key, null);
  if (f && f.wk === weekKey() && f.ids.every(id => SK[id] && !st(id).done && score(d, SK[id]) > -30)) return f.ids;
  const ids = D.skills.map(s => [s.id, score(d, s)]).filter(a => a[1] > -30).sort((a,b) => b[1]-a[1]).slice(0,3).map(a => a[0]);
  local.set(key, {wk: weekKey(), ids}); return ids;
}
export const resetFocus = () => { const d = dog(); if (d) local.set(`focus_${d.id}_${S.me}`, null); };
export function review() { const now = Date.now(); return D.skills.filter(s => st(s.id).done && now - st(s.id).last > 10*DAY).sort((a,b) => st(a.id).last - st(b.id).last)[0]; }
export function walkSkills(d) {
  const W = ["kontakt","povodac","okret","dolazak","ostavi","pogledaj","ime","dodir","nadi","cekaj","sjedi","ham","popusti","dvakraja","slobodno","uznogu","dugipovodac","mimoilazak","zvizdaljka","sredina"];
  return W.map(id => SK[id]).filter(s => s && ageM(d)*4.35 >= s.minW).sort((a,b) => score(d,b) - score(d,a)).slice(0, 6);
}
/* Brzi trening tijekom šetnje: isti kriterij kao u vođenoj sesiji (8 od 10 uzastopnih pokušaja),
   upisuje se psu šetnje i osobi koja je šetnju vodila. Vraća {leveled: 0 | 1 | 2 (svladano)}. */
export function applyWalkTraining(skillId, ok, n, dogId, walkId, at = Date.now(), dur = 0) {
  const s = SK[skillId]; if (!s || !n) return null;
  const pid = S.me, x = st(skillId, pid, dogId);
  x.n += n; x.ok += ok; x.ses++; x.last = at; x.lastN = n;
  x.rates = (x.rates || []).concat([ok / n]).slice(-10);
  let leveled = 0;
  if (!x.done && n >= 10 && ok / n >= 0.8) {
    if (x.lvl >= s.levels.length - 1) { x.done = true; leveled = 2; toast("star", "Svladano: " + s.name); }
    else { x.lvl++; leveled = 1; toast("next", "Nova razina: " + s.levels[x.lvl].t); }
  }
  setSt(skillId, x, pid, dogId);
  save({c:"ses", dog: dogId, person: pid, at, sk: skillId, lvl: x.done ? s.levels.length - 1 : x.lvl, ok, n, dur, walk: walkId || "", media: []});
  if (n) track("ses", skillId, {lvl: x.lvl, n, ok, dur});
  return {leveled, done: x.done, lvl: x.lvl, skill: s};
}
export function insights(d) {
  const out = [], now = Date.now(), g = grp(d), mo = new Date().getMonth(), dt = new Date().getDate();
  if (d.origin === "skloniste" && d.arrived && daysTog(d) < 90) {
    const t = daysTog(d);
    out.push(t < 3 ? ["alert","Prva 3 dana: dekompresija. Mir, ista rutina, bez gostiju i izleta. Samo njuškanje, san i hrana."] :
      t < 21 ? ["paw",`${t}. dan zajedno: faza upoznavanja (3 tjedna). Osnove kroz igru, bez pritiska. Pravi karakter tek dolazi.`] :
      ["paw",`${t}. dan zajedno: pas se uči osjećati doma (do 3 mjeseca). Sad je pravi trenutak za izazovnije vještine.`]);
  }
  if ((mo === 11) || (mo === 0 && dt <= 6)) out.push(["alert","Sezona petardi. Počni desenzitizaciju na zvukove i pripremi sigurno skrovište (problem „Strah od zvukova”)."]);
  if (mo >= 5 && mo <= 7 && g.traits.vrucina >= 4) out.push(["alert","Ljeto i ova grupa pasa: šetnje prije 8 h i nakon 20 h, ruka na asfalt 7 sekundi."]);
  D.skills.forEach(s => { const x = st(s.id); if (x.done || x.rates.length < 2) return;
    const r = x.rates.slice(-2);
    if (r[0] < .5 && r[1] < .5) out.push(["undo",`„${s.name}” ide teško. Vrati se razinu niže, promijeni mjesto ili uzmi bolju nagradu. To je pametan trening, ne neuspjeh.`]);
    else if (r[1] >= .8 && x.lastN >= 10) out.push(["star",`„${s.name}”: prošli put ${Math.round(r[1]*100)}% uspjeha. Spremni ste za sljedeću razinu.`]); });
  /* razlike među ukućanima */
  const ppl = people();
  if (ppl.length > 1) D.skills.forEach(s => { const b = stBest(s.id); const mine = st(s.id); if (b.done && !mine.done && mine.ses === 0) out.push(["user",`„${s.name}” pas već zna s drugim ukućanom. S tobom krenite od 2. razine: psi ne generaliziraju automatski na novu osobu.`]); });
  const last = Math.max(0, ...list("ses", r => r.dog === d.id).map(s => s.at));
  if (last && now - last > 3*DAY) out.push(["timer","Nekoliko dana pauze. Kratka sesija od 3 minute vraća ritam; počni nečim što pas zna."]);
  const sg = stageOf(d); out.push(["book", sg.focus[Math.floor(now/DAY) % sg.focus.length]]);
  return out.slice(0, 4);
}

/* ---------- animacija vježbe ---------- */
let animTimers = [];
window.stopAnims = () => { animTimers.forEach(t => clearInterval(t)); animTimers = []; stopHarnessViz(); window.stopStages && window.stopStages(); window.stopDog3d && window.stopDog3d(); };
const ANIM = {};
const has3D = () => !!window.HAS3D;
const anim2D = (s, frames) => `<div class="stage"><svg class="sback" viewBox="0 0 240 156" aria-hidden="true"></svg><div class="rigbox" data-rig="${esc(JSON.stringify({look: D.lookFor(dog()), pose: frames[0][0], prop: "", scale: .86, label: s.name}))}"></div><svg class="sfront" viewBox="0 0 240 156" aria-hidden="true"></svg></div>`;
export function skillAnim(s) {
  if (s.viz) return harnessViz(s.viz);   // ham s dvije kopče: crtež s koracima umjesto psa s jednim povodcem
  const frames = ANIM[s.id] = s.a || [[s.pose, s.prop, "none", "", s.name]], d3 = has3D(), lab = local.get("stLabels", true) !== false;
  return `<div class="anim ${d3 ? "a3" : ""}" data-anim="${s.id}">
   ${d3 ? `<div class="stage s3"><div class="stload">${ic("paw")}</div></div>` : anim2D(s, frames)}
   <div class="cap"><span class="num">1</span><p aria-live="polite"></p><span class="ctl"><button data-a="prev" aria-label="Prethodni korak">${ic("back")}</button><button data-a="play" aria-label="Pauza">${ic("pause")}</button><button data-a="next" aria-label="Sljedeći korak">${ic("next")}</button></span></div>
   <div class="fdots">${frames.map((_,i) => `<button data-step="${i}" class="${i?"":"on"}" aria-label="${tl("Korak", "Step")} ${i + 1}"><i></i></button>`).join("")}</div>
   <div class="vidbar">${d3 ? `<button class="btn ghost sm" data-a="lab" aria-pressed="${lab}">${ic("tag")}${tl("Što je što", "Labels")}</button><button class="btn ghost sm" data-a="slow" aria-pressed="false">${ic("timer")}${tl("Sporije", "Slower")}</button><button class="btn ghost sm" data-a="who">${ic("user")}${tl("Trener", "Trainer")}</button>` : ""}<button class="btn ghost sm" data-a="vid">${ic("camera")}Spremi kao video</button></div></div>`;
}
window.initAnims = root => {
  window.initRigs && window.initRigs(root); initHarnessViz(root);
  root.querySelectorAll(".anim").forEach(async el => {
    const frames = ANIM[el.dataset.anim], s = animOf(el.dataset.anim); if (!frames || el._scene) return; el._scene = 1;
    const look = D.lookFor(dog()), still = matchMedia("(prefers-reduced-motion: reduce)").matches; let three = null;
    if (el.classList.contains("a3")) {
      try { const m = await import("../stage3d.js"); if (!el.isConnected) return; three = new m.Stage3D(el.querySelector(".stage"), {skill: s, frames, look, who: local.get("trainer", 0), labels: local.get("stLabels", true) !== false}); await three.ready; if (three.dead) return; el.querySelector(".stload")?.remove(); }
      catch (e) { /* bez WebGL-a ili bez mreže: crtež u dvije dimenzije */
        console.warn("3D prizor", e); try { three && three.stop(); } catch (x) {} three = null; if (!el.isConnected) return; el.classList.remove("a3"); el.querySelector(".stage").outerHTML = anim2D(s, frames); el.querySelectorAll('[data-a="lab"],[data-a="slow"],[data-a="who"]').forEach(b => b.remove()); window.initRigs(el); }
    }
    const sc = three || (await import("../scene.js")).mountScene(el, s, frames, look); el._scene = sc;
    let i = 0, playing = !still, timer = null, slow = 1;
    const show = n => {
      i = (n + frames.length) % frames.length; const f = frames[i];
      sc.show(i);
      el.querySelector(".cap p").textContent = f[4]; el.querySelector(".num").textContent = i + 1;
      el.querySelectorAll(".fdots button").forEach((d,k) => d.className = k === i ? "on" : "");
      el.dispatchEvent(new CustomEvent("step", {detail: i, bubbles: true}));
    };
    const PER = () => (three ? 4600 : 3200) * slow;
    const play = on => { playing = on; clearInterval(timer); if (on) { timer = setInterval(() => { if (!el.isConnected) { clearInterval(timer); return; } show(i+1); }, PER()); animTimers.push(timer); }
      const b = el.querySelector('[data-a="play"]'); b.innerHTML = ic(on ? "pause" : "play"); b.setAttribute("aria-label", on ? tl("Pauza", "Pause") : tl("Pokreni", "Play")); };
    const on = (a, fn) => { const b = el.querySelector(`[data-a="${a}"]`); if (b) b.onclick = () => fn(b); };
    on("prev", () => { play(false); show(i-1); }); on("next", () => { play(false); show(i+1); }); on("play", () => play(!playing));
    el.querySelectorAll("[data-step]").forEach(b => b.onclick = () => { play(false); show(+b.dataset.step); });
    on("lab", b => { const v = !three.labels; three.setLabels(v); local.set("stLabels", v); b.setAttribute("aria-pressed", v); });
    on("slow", b => { slow = slow === 1 ? 2 : 1; three.setSpeed(1 / slow); b.setAttribute("aria-pressed", slow === 2); if (playing) play(true); });
    on("who", () => { const w = (local.get("trainer", 0) + 1) % 4; local.set("trainer", w); three.setWho(w); });
    on("vid", async vb => { const old = vb.innerHTML; vb.disabled = true;
      try { const m = await import("../video.js"); await m.recordSkill(s, frames, look, (t) => vb.textContent = t); }
      catch (e) { toast("alert", e.message || "Snimanje nije uspjelo"); } vb.innerHTML = old; vb.disabled = false; });
    el._show = n => { play(false); show(n); };
    show(0); sc.start && sc.start(); play(playing);
  });
};
/* slikovnica: svi koraci odjednom, dodir otvara taj korak u prizoru */
export function storyHTML(s) {
  if (s.viz || !s.a) return "";
  return `<h3 style="margin-top:24px">${tl(`Ukratko, u ${s.a.length} slike`, `In short: ${s.a.length} pictures`)}</h3><ol class="story">${s.a.map((f, i) => `<li><button data-story="${i}"><span class="stpic" ${has3D() ? `data-shot="${s.id}:${i}"` : ""}>${thumbSVG(Object.assign({}, s, {a: [f]}), D.lookFor(dog()))}</span><span class="sttx"><i>${i + 1}</i>${esc(f[4])}</span></button></li>`).join("")}</ol>`;
}

export function bindStory() {
  $("#sheetBody").querySelectorAll("[data-story]").forEach(b => b.onclick = () => { const an = $("#sheetBody .anim"); if (an && an._show) { an._show(+b.dataset.story); an.scrollIntoView({block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); } });
}

/* ---------- videi i upute ---------- */
export const ytSearch = q => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
const webSearch = q => "https://www.google.com/search?q=" + encodeURIComponent(q + " (" + D.trust.map(t => "site:" + t).join(" OR ") + ")");
export const vidCards = l => (l||[]).map(v => `<button class="vid" data-yt="${esc(v[1])}" data-title="${esc(v[0])}"><i>${ic("yt")}</i><span><b>${esc(v[0])}</b><span>${v[2] ? esc(v[2]) + " · " : ""}YouTube · na engleskom</span></span></button>`).join("");
export function mediaSec(title, vids, en, webIdx) {
  const web = (webIdx||[]).map(i => D.web[i]).filter(Boolean);
  return `<h3 style="margin-top:24px">Videi: ${esc(title)}</h3>
  <p class="small mute">Odabrani videi trenera koji rade bez sile. Gledaj ih ovdje ili otvori u YouTubeu.</p>
  ${vids && vids.length ? `<div class="vids" style="margin-top:8px">${vidCards(vids)}</div>` : ""}
  <div class="row wrapr" style="margin-top:10px"><a class="btn ghost sm" href="${ytSearch("kikopup " + en)}" target="_blank" rel="noopener">${ic("search")}Kikopup: pronađi još</a><a class="btn ghost sm" href="${ytSearch(en + " positive reinforcement force free dog training")}" target="_blank" rel="noopener">${ic("search")}Svi videi bez sile</a></div>
  <h3 style="margin-top:20px">Upute na webu</h3>
  <div class="list">${web.map(w => `<a href="${w[1]}" target="_blank" rel="noopener">${ic("ext")}<span>${esc(w[0])}<br><span class="small mute">${esc(w[2])}</span></span></a>`).join("")}
  <a href="${webSearch(en + " dog training")}" target="_blank" rel="noopener">${ic("search")}<span>Pronađi upute na provjerenim stranicama<br><span class="small mute">Dogs Trust, Battersea, PDSA, Karen Pryor, Victoria Stilwell, AVSAB</span></span></a></div>`;
}

/* ---------- TRENING: pregled ---------- */
let trainSeg = "vjestine";
export function vTrening() {
  const d = dog();
  const seg = `<div class="seg" role="group" aria-label="Vrsta treninga">${[["vjestine","Vještine"],["prog","Programi"],["soc","Socijalizacija"],["obog","Obogaćivanje"]].map(s => `<button data-seg="${s[0]}" aria-pressed="${trainSeg===s[0]}">${s[1]}</button>`).join("")}</div>`;
  let body = "";
  if (trainSeg === "vjestine") {
    body = finderHTML();
  } else if (trainSeg === "prog") {
    body = (D.programs || []).map(pg => {
      const sk = pg.steps.map(id => D.skills.find(s => s.id === id)).filter(Boolean);
      const done = sk.filter(s => stBest(s.id).done).length, next = sk.find(s => !stBest(s.id).done), all = progState(pg).done;
      const books = (D.books || []).filter(b => b.for.includes(pg.id));
      return `<div class="card" id="prog-${pg.id}" style="margin:16px 0"><div class="row wrapr"><h2 style="margin:0">${esc(pg.name)}</h2><span class="sp small mute">${esc(pg.weeks)}</span>${askBtn("prog:" + pg.id)}${favBtn("prog:" + pg.id)}</div>
      <p class="small mute">${esc(pg.sub)}</p><p>${esc(pg.intro)}</p>
      <div class="row" style="margin:10px 0"><b>${done} / ${sk.length}</b><div class="meter" style="flex:1"><i style="width:${Math.round(done/sk.length*100)}%"></i></div></div>
      ${next ? `<button class="btn" data-skill="${next.id}" style="white-space:normal;max-width:100%;text-align:left;height:auto;padding-block:10px">${ic("play")}<span>Sljedeće: ${esc(next.name)}</span></button>` : `<p><span class="tag c">${ic("star")} Program svladan</span></p>`}
      ${all ? `<button class="btn ghost" data-progcard="${pg.id}" style="margin-top:8px">${ic("send")}Podijeli karticu programa</button>` : ""}
      <div data-chslot="${pg.id}"></div>
      <ol class="steps" style="margin-top:14px">${sk.map(s => { const x = st(s.id), locked = s.req.some(r => !reqMet(r)) && !x.done;
        return `<li class="${x.done?"ok":s===next?"cur":""}"><button class="linkbtn" data-skill="${s.id}" style="text-align:left"><b>${esc(s.name)}</b></button> <span class="small mute">${x.done?"svladano":"razina "+(x.lvl+1)+"/"+s.levels.length}${locked?" · prvo prethodni koraci":""}</span></li>`; }).join("")}</ol>
      ${books.length ? `<h3 style="margin-top:14px">Za dublje učenje</h3><div class="list">${books.map(b => `<a href="${esc(b.url)}" target="_blank" rel="noopener">${ic("book")}<span><b>${esc(b.t)}</b>${b.a?" · "+esc(b.a):""}<br><span class="small mute">${esc(b.why)}</span></span>${ic("ext","sp")}</a>`).join("")}</div>` : ""}</div>`;
    }).join("") + `<p class="small mute">Koraci su naš opis metoda bez sile; knjige su preporučeno štivo za cijeli postupak. <button class="linkbtn" data-art="knjige">Sve preporučene knjige</button></p>`;
  } else if (trainSeg === "soc") {
    const mine = new Set(list("soc", r => r.dog === d.id).map(r => r.item));
    const tot = D.social.reduce((a,c) => a + c[1].length, 0);
    body = `<div class="card" style="margin:16px 0"><p><b>Kako:</b> pas promatra s udaljenosti na kojoj je opušten, a ti daješ poslastice. Uvijek smije otići. Kvaliteta je važnija od količine. ${stageOf(d).id==="stene"?"Tvoje štene je u prozoru socijalizacije: ovo je sada najvažniji trening.":"Za odrasle pse vrijedi isto, samo sporije i s većom udaljenosti."}</p>
    <div class="row" style="margin-top:10px"><b>${mine.size} / ${tot}</b><div class="meter" style="flex:1"><i style="width:${Math.round(mine.size/tot*100)}%"></i></div></div></div>
    <div class="grid3">${D.social.map((c,ci) => `<div class="card w"><h3>${esc(c[0])}</h3>${c[1].map((it,ii) => { const k = ci+"-"+ii; return `<label class="chk"><input type="checkbox" data-soc="${k}" ${mine.has(k)?"checked":""}><span>${esc(it)}</span></label>`; }).join("")}</div>`).join("")}</div>`;
  } else {
    const wk = Date.now() - 7*DAY;
    body = `<p class="mute" style="margin:16px 0">Njuškanje, žvakanje i lizanje smiruju i umaraju mozak. Cilj: barem jedno obogaćivanje dnevno.</p><div class="grid3">${D.enrich.map(e => { const n = list("act", r => r.dog === d.id && r.t === e[0] && r.at > wk).length;
      return `<div class="card w"><h3>${esc(e[1])}</h3><p class="small mute">${tl(`${n} ${plural(n,"put","puta","puta")} ovaj tjedan`, `${n} ${n === 1 ? "time" : "times"} this week`)}</p><button class="btn sm" data-enr="${e[0]}">${ic("plus")}Zabilježi</button></div>`; }).join("")}</div>
      <div class="card" style="margin-top:16px"><h3>Ideje</h3><ul class="small"><li>Obrok iz konga ili iz kutije s papirom</li><li>Zamrznuta lizalica s jogurtom ili kašom od bundeve</li><li>Šetnja „pas bira”: 15 minuta bez žurbe, dulji povodac</li><li>Kartonske role s poslasticama, savijene na krajevima</li></ul></div>`;
  }
  return `<section class="sec"><div class="wrap"><div class="row wrapr" style="margin-bottom:12px;gap:16px"><h1>Trening</h1><span class="sp">${seg}</span></div>
  <p class="small mute">Treniraš kao <b>${esc((person()||{}).name||"")}</b>. Napredak se vodi za svakog ukućana posebno.</p>
  <a class="btn ghost sm" id="clkOpen" href="#kliker" style="margin-top:10px">${ic("speaker")}${tl("Otvori kliker", "Open the clicker")}</a>${body}</div></section>`;
}
export function trainEvents(t, ds) {
  if (ds.seg) { trainSeg = ds.seg; return true; }
  if (ds.cat) { trainSeg = "vjestine"; setCat(ds.cat); afterFilter(`#tCatRow [data-cat="${ds.cat}"]`, true); return true; }
  if (ds.tf) { filterEvent(ds.tf); afterFilter(`[data-tf="${ds.tf}"]`, ["all", "home", "reset", "open"].includes(ds.tf)); return true; }
  if (ds.tprog) { trainSeg = "prog"; location.hash = "#trening"; setTimeout(() => { const el = $("#prog-" + ds.tprog); el && el.scrollIntoView({block: "start"}); }, 120); return true; }
  if (ds.enr) { save({c:"act", dog: dog().id, at: Date.now(), t: ds.enr}); toast("check", "Zabilježeno: +4 XP"); return true; }
  return false;
}
export function socToggle(k, on) {
  const d = dog(); const ex = list("soc", r => r.dog === d.id && r.item === k)[0];
  if (on && !ex) save({c:"soc", dog: d.id, item: k, at: Date.now()}); else if (!on && ex) save(Object.assign({}, ex, {x:true}));
}

/* ---------- vještina: detalji ---------- */
export function openSkill(id) {
  const s = SK[id], x = st(id), locked = s.req.filter(r => !reqMet(r)), ppl = people();
  const matrix = ppl.length > 1 ? `<div class="card w" style="margin-top:16px"><h3>Kako ide kod svakog ukućana</h3><p class="small mute">Pas ne prenosi automatski naučeno na drugu osobu. Tko zaostaje, neka krene od 2. razine.</p>
    <div class="bars">${ppl.map(p => { const y = st(id, p.id); const pr = y.done ? 1 : y.lvl / s.levels.length; return `<div class="r"><span><i class="dot" style="background:${esc(p.color||"#888")}"></i>${esc(p.name)}</span><span class="meter"><i style="width:${Math.round(pr*100)}%"></i></span><span>${y.done?"✓":"r" + (y.lvl+1)}${y.n?" · "+Math.round(y.ok/y.n*100)+"%":""}</span></div>`; }).join("")}</div></div>` : "";
  openSheet(s.name, `<div class="run"><div>${skillAnim(s)}</div>
  <div><p>${esc(s.why)}</p><p class="small"><b>Oprema:</b> ${esc(s.gear)}</p>
  ${locked.length ? `<div class="alert">${ic("lock")}<div>Preporuka: prvo uvježbaj ${locked.map(r => `<b>${esc(SK[r].name)}</b>`).join(", ")} (barem 2. razinu). Možeš i odmah početi, ali bit će teže.</div></div>` : ""}
  <div class="row wrapr" style="margin-top:12px"><button class="btn" data-start="${id}">${ic("timer")}${x.done?"Ponovi vještinu":tl("Vodi me korak po korak · razina ", "Guide me step by step · level ")+(x.lvl+1)}</button>${s.cat === "Kliker" ? clickerToggle() : ""}</div>
  <p class="small mute" style="margin-top:8px">${x.ses} ${plural(x.ses,"sesija","sesije","sesija")} · ${x.n ? Math.round(x.ok/x.n*100) : 0}% ${tl("uspjeha (tvoje)", "success (yours)")}</p></div></div>
  ${storyHTML(s)}
  ${matrix}
  <div id="commStats" class="small mute" data-cs="${id}"></div><h3 style="margin-top:24px">Razine, korak po korak</h3><ol class="steps">${s.levels.map((l,i) => `<li class="${x.done||i<x.lvl?"ok":i===x.lvl?"cur":""}"><b>${esc(l.t)}</b>${i===x.lvl&&!x.done?' <span class="tag c">Sada</span>':""}<ol class="ssteps">${l.s.map(t => `<li>${esc(t)}</li>`).join("")}</ol><p class="small" style="margin-top:8px"><b>Spreman za dalje kad:</b> ${esc(l.c)}</p><div class="help"><b>Ako ne ide:</b> ${esc(l.h)}</div></li>`).join("")}</ol>
  <div class="grid2" style="margin-top:18px"><div class="card"><h3>Česte greške</h3><ul>${s.mistakes.map(m => `<li>${esc(m)}</li>`).join("")}</ul></div><div class="card"><h3>Savjeti</h3><ul>${s.tips.map(m => `<li>${esc(m)}</li>`).join("")}</ul></div></div>
  ${galleryFor(id)}
  ${mediaSec(s.name, D.vid[s.id], s.en, D.webSkill[s.id] || [0])}
  <div class="row wrapr" style="margin-top:18px"><span class="small mute">Ručno (tvoja razina):</span><button class="btn ghost sm" data-lv="-1">Razina niže</button><button class="btn ghost sm" data-lv="1">Razina više</button>${x.done?`<button class="btn ghost sm" data-lv="reset">Vrati na trening</button>`:""}</div>`, {fav: "skill:" + id});
  bindStory();
  $("#sheetBody").querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { const v = b.dataset.lv, y = st(id);
    if (v === "reset") { y.done = false; y.lvl = s.levels.length-1; } else if (v === "1") { if (y.lvl < s.levels.length-1) y.lvl++; else y.done = true; } else { if (y.done) y.done = false; else y.lvl = Math.max(0, y.lvl-1); }
    setSt(id, y); openSkill(id); });
  commStats(id);
}
async function commStats(id) {
  const g = grp(dog()), j = await skillStats(id, dog().group); const el = $("#commStats");
  if (!el || el.dataset.cs !== id || !j) return;
  const f = x => `${Math.round(x.ses)} ${plural(Math.round(x.ses), "trening", "treninga", "treninga")}, oko ${Math.max(1, Math.round(x.days))} ${plural(Math.max(1, Math.round(x.days)), "dan", "dana", "dana")}`;
  const parts = [];
  if (j.grp) parts.push(`${g.name}: ${f(j.grp)} do svladavanja (${j.grp.n} pasa)`);
  else if (j.done) parts.push(`Prosjek zajednice: ${f(j.done)} do svladavanja (${j.done.n} pasa)`);
  if (j.rate != null && j.sessions >= 20) parts.push(`uspješnost pokušaja ${Math.round(j.rate * 100)} %`);
  if (parts.length) el.innerHTML = `<div class="card" style="margin-top:16px">${ic("user")} <b>Iskustvo zajednice</b><br>${parts.join(" · ")}</div>`;
}
function galleryFor(id) {
  const ses = list("ses", r => r.dog === dog().id && r.sk === id && r.media && r.media.length).sort((a,b) => b.at - a.at).slice(0, 12);
  if (!ses.length) return "";
  return `<h3 style="margin-top:20px">Vaše fotografije i videi</h3>${mediaThumbs(ses.flatMap(s => s.media))}`;
}

/* ---------- sesija ---------- */
let sess = null, tick = null;
export const inSession = () => !!sess;
export function startSession(id, walkId) {
  const s = SK[id], x = st(id); sess = {id, lvl: x.done ? s.levels.length-1 : x.lvl, reps: [], all: [], t0: Date.now(), gained: 0, review: x.done, media: [], walk: walkId || "", g: 0};
  drawSession();
  clearInterval(tick); tick = setInterval(() => { const c = $("#clock"); if (!c || !sess) { clearInterval(tick); return; } const sec = (Date.now()-sess.t0)/1000; c.textContent = fmtDur(sec);
    const w = $("#timeWarn"); if (w) w.style.display = sec > sesLen(dog())*60 ? "block" : "none"; }, 1000);
}
function evalSess() {
  const r = sess.reps, n = r.length, ok10 = r.slice(-10).filter(Boolean).length, last5 = r.slice(-5).filter(Boolean).length;
  if (n >= 5 && last5 <= 1) return ["down","Previše teško. Olakšaj: bliže, kraće, mirnije mjesto ili bolja nagrada. Ili se vrati razinu niže."];
  if (n >= 10 && ok10 >= 8) return ["up", sess.lvl === SK[sess.id].levels.length-1 ? "Kriterij ispunjen! Vještina je spremna za oznaku „svladano”." : "Kriterij ispunjen (8 od 10)! Spremni za sljedeću razinu."];
  if (n >= 6 && ok10/Math.min(n,10) < .6) return ["down","Uspjeh je ispod 60%. Malo olakšaj zadatak; cilj je 8 od 10."];
  return null;
}
function drawSession() {
  const s = SK[sess.id], L = s.levels[sess.lvl];
  openSheet(s.name, `<div class="run"><div>${skillAnim(s)}
    <div class="row" style="margin-top:12px"><span class="clock" id="clock">${fmtDur((Date.now()-sess.t0)/1000)}</span><span class="sp tag">cilj ${sesLen(dog())} min</span></div>
    <div id="timeWarn" class="fb show down" style="display:none;margin-top:8px">Vrijeme je za pauzu. Završi nečim lakim, da sesija završi uspjehom.</div></div>
  <div><span class="tag b">Razina ${sess.lvl+1} / ${s.levels.length}${sess.review?" · ponavljanje":""}</span><h2 style="margin:8px 0">${esc(L.t)}</h2>
    <div class="coach" id="coach" aria-live="polite"></div>
    <div class="big2"><button class="yes" id="rYes">${ic("check")}Uspjeh</button><button class="no" id="rNo">${ic("x")}Nije uspjelo</button></div>
    <div class="row"><div class="dots" id="rDots" aria-label="Zadnjih 10 pokušaja"></div><span class="sp small" id="rCnt"></span><button class="iconbtn" id="rUndo" aria-label="Poništi zadnji pokušaj">${ic("undo")}</button></div>
    <div class="fb" id="rFb" style="margin-top:12px"></div>
    <div class="row wrapr" style="margin-top:14px">${clickerToggle()}${attachBtn("ses", "Snimi foto / video")}<span class="small mute" id="rMed"></span></div>
    <div class="row wrapr" style="margin-top:14px"><button class="btn ink" id="rEnd">Završi sesiju</button></div>
    <details style="margin-top:14px"><summary class="small"><b>Pomoć: greške i savjeti</b></summary><ul class="small">${s.mistakes.concat(s.tips).map(m => `<li>${esc(m)}</li>`).join("")}</ul></details>
  </div></div>`, {fav: "skill:" + sess.id, keep:true, onClose: () => { if (sess && sess.all.length) { endSession(); return false; } clearInterval(tick); sess = null; }});
  drawCoach();
  $("#rYes").onclick = () => { sess.reps.push(1); sess.all.push(1); updSess(); };
  $("#rNo").onclick = () => { sess.reps.push(0); sess.all.push(0); updSess(); };
  $("#rUndo").onclick = () => { if (!sess.reps.length) return; sess.reps.pop(); sess.all.pop(); updSess(); };
  $("#rEnd").onclick = endSession;
  updSess();
}
export function sessAttach(ids) { if (!sess) return; sess.media.push(...ids); const el = $("#rMed"); if (el) el.textContent = sess.media.length + " " + plural(sess.media.length,"prilog","priloga","priloga"); }
/* vođenje: jedna uputa po jedna (može i naglas), a tijekom vježbe savjet prema zadnjim pokušajima */
const say = txt => { try { if (!local.get("coachVoice", false) || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt.replace(/[„”“]/g, "")); u.lang = tl("hr-HR", "en-GB"); u.rate = .95; speechSynthesis.speak(u); } catch (e) {} };
function coachTip() {
  const s = SK[sess.id], lv = s.levels[sess.lvl], r = sess.reps, n = r.length, last = r.slice(-3), run = (() => { let k = 0; for (let i = n - 1; i >= 0 && r[i]; i--) k++; return k; })();
  if (!n) return [tl("Sad vi: 5 do 10 kratkih pokušaja", "Your turn: 5 to 10 short tries"), tl("Nakon svakog pokušaja dodirni Uspjeh ili Nije uspjelo. Ja pratim i javljam što dalje.", "After each try tap Success or Didn’t work. I’ll keep track and tell you what’s next.")];
  if (last.length >= 2 && !last[last.length - 1] && !last[last.length - 2]) return [tl("Olakšajmo malo", "Let’s make it easier"), lv.h];
  if (!last[last.length - 1]) return [tl("Ništa zato, idemo opet", "No problem, try again"), tl("Pričekaj trenutak, bez „ne”. Ponovi mirno i nagradi i mali napredak.", "Wait a moment and skip the “no”. Repeat calmly and reward small progress too.")];
  if (run >= 5) return [tl(`${run} zaredom, odlično!`, `${run} in a row, excellent!`), tl("Napravi kratku pauzu: malo igre ili njuškanja, pa nastavite.", "Take a short break: a little play or sniffing, then carry on.")];
  if (n === 1) return [tl("Prvi uspjeh!", "First success!"), tl("Nagrada stiže unutar jedne sekunde. Ponovi potpuno isto.", "The reward comes within one second. Repeat exactly the same.")];
  return [tl("Samo tako", "Just like that"), s.tips[n % s.tips.length]];
}
function drawCoach(speak) {
  const el = $("#coach"); if (!el || !sess) return; const lv = SK[sess.id].levels[sess.lvl], N = lv.s.length, g = Math.min(sess.g, N), learn = g < N, tip = learn ? null : coachTip(), voice = local.get("coachVoice", false), canTalk = !!window.speechSynthesis;
  el.innerHTML = `<div class="cotop"><span class="tag c">${learn ? `${tl("Uputa", "Step")} ${g + 1}/${N}` : tl("Vježbajte", "Practise")}</span><span class="cobar">${lv.s.map((_, i) => `<i class="${i < g ? "ok" : i === g ? "on" : ""}"></i>`).join("")}</span>${canTalk ? `<button class="iconbtn" data-co="voice" aria-pressed="${voice}" aria-label="${tl("Čitaj upute naglas", "Read the steps aloud")}">${ic(voice ? "speaker" : "mute")}</button>` : ""}</div>
   <p class="cobig">${esc(learn ? lv.s[g] : tip[0])}</p>${learn ? "" : `<p>${esc(tip[1])}</p>`}
   <p class="small"><b>Cilj:</b> ${esc(lv.c)}</p>
   <div class="row">${g ? `<button class="btn ghost sm" data-co="back">${ic("back")}${learn ? tl("Prethodno", "Previous") : tl("Ponovi upute", "Steps again")}</button>` : ""}${learn ? `<button class="btn sm sp" data-co="next">${g === N - 1 ? tl("Razumijem, krećemo", "Got it, let’s start") : tl("Dalje", "Next")}${ic("next")}</button>` : ""}</div>`;
  el.querySelectorAll("[data-co]").forEach(b => b.onclick = () => { const k = b.dataset.co; if (k === "voice") { local.set("coachVoice", !voice); if (voice && window.speechSynthesis) speechSynthesis.cancel(); drawCoach(!voice); return; } sess.g = k === "next" ? g + 1 : learn ? g - 1 : 0; drawCoach(true); });
  if (speak) say(learn ? lv.s[g] : tip.join(". "));
}
function updSess() {
  if (sess.reps.length) { sess.g = 99; drawCoach(true); }
  const s = SK[sess.id], L = s.levels[sess.lvl], fb = evalSess(), r = sess.reps, ok = r.filter(Boolean).length;
  $("#rDots").innerHTML = r.slice(-10).map(v => `<i class="${v?"y":"n"}"></i>`).join("");
  $("#rCnt").innerHTML = `<b>${ok}</b> / ${r.length}`;
  $("#rUndo").style.visibility = r.length ? "visible" : "hidden";
  const el = $("#rFb"); el.className = "fb" + (fb ? " show " + fb[0] : "");
  el.innerHTML = fb ? esc(fb[1]) + (fb[0] === "down" ? `<div class="help" style="margin-top:8px"><b>Savjet za ovu razinu:</b> ${esc(L.h)}</div>` : "")
    + (fb[0]==="up" ? `<div style="margin-top:10px"><button class="btn" id="rUp">${sess.lvl===s.levels.length-1?ic("star")+"Označi svladanim":ic("next")+"Sljedeća razina"}</button></div>` : "")
    + (fb[0]==="down" && sess.lvl>0 ? `<div style="margin-top:10px"><button class="btn ghost" id="rDown">${ic("undo")}Razina niže</button></div>` : "") : "";
  if ($("#rUp")) $("#rUp").onclick = () => levelMove(1);
  if ($("#rDown")) $("#rDown").onclick = () => levelMove(-1);
}
function levelMove(dir) {
  const s = SK[sess.id], x = st(sess.id), d = dog();
  if (dir > 0) { if (sess.lvl >= s.levels.length-1) { x.done = true; sess.gained += 60; toast("star", "Svladano: " + s.name);
      { const fs = list("ses", r => r.dog === d.id && r.sk === sess.id).reduce((a, r) => Math.min(a, r.at), Date.now()); track("done", sess.id, {lvl: sess.lvl, ses: x.ses + 1, days: Math.round((Date.now() - fs) / DAY)}); }
      autoShare("ach", tl(`🏅 ${d.name} je svladao/la vještinu „${s.name}” s ${(person()||{}).name || ""}!`, `🏅 ${d.name} mastered the skill “${s.name}” with ${(person()||{}).name || ""}!`)); }
    else { x.lvl = sess.lvl+1; sess.gained += 25; toast("next", "Nova razina: " + s.levels[x.lvl].t); } }
  else { x.lvl = Math.max(0, sess.lvl-1); x.done = false; local.set("backUsed", (local.get("backUsed",0)||0)+1); toast("undo", "Korak unatrag: pametan potez"); }
  setSt(sess.id, x);
  if (x.done) { endSession(); return; }
  sess.lvl = x.lvl; sess.reps = []; sess.g = 0; drawSession();
}
export function endSession() {
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
  clearInterval(tick); if (!sess) return;
  const s = SK[sess.id], d = dog(), n = sess.all.length, ok = sess.all.filter(Boolean).length, dur = Math.round((Date.now()-sess.t0)/1000);
  if (n > 0 || sess.media.length) {
    const x = st(sess.id); x.n += n; x.ok += ok; x.ses++; x.last = Date.now(); x.lastN = sess.reps.length;
    if (n) x.rates = (x.rates||[]).concat([sess.reps.length ? sess.reps.filter(Boolean).length/sess.reps.length : ok/n]).slice(-10);
    setSt(sess.id, x);
    save({c:"ses", dog: d.id, person: S.me, at: Date.now(), sk: sess.id, lvl: sess.lvl, ok, n, dur, media: sess.media, walk: sess.walk});
    if (n) track("ses", sess.id, {lvl: sess.lvl, n, ok, dur});
    sess.gained += ok + 10;
    autoShare("ses", `🎯 ${d.name} · ${s.name}: ${ok}/${n} ${tl("uspjeha", "successes")} (${(person()||{}).name || ""})`, sess.media);
  }
  const nx = focus(d).find(id => id !== sess.id), done = sess, wasWalk = !!sess.walk;
  sess = null;
  if (wasWalk) { closeSheet(); toast("check", `${s.name}: ${ok}/${n}`); return; }
  openSheet("Sesija završena", `<div class="card" style="text-align:center;padding:28px"><div style="max-width:320px;margin:0 auto">${dogPic({live:true, pose:"bow", prop:"treat", cls:"hero-dog"})}</div>
    <h2 style="margin:10px 0">${n ? "Bravo, " + esc(d.name) + "!" : "Sesija bez zapisa"}</h2>
    <div class="stats" style="margin:16px 0;text-align:center"><div class="stat"><b>${ok}/${n}</b><span class="small mute">${tl("uspjeha", "successes")}</span></div><div class="stat"><b>${fmtDur(dur)}</b><span class="small mute">trajanje</span></div><div class="stat"><b>+${done.gained}</b><span class="small mute">XP</span></div></div>
    <p class="mute">${n && ok/n >= .8 ? "Odličan omjer. Završili ste na uspjehu." : n ? "Sljedeći put olakšaj početak: pas uči najbrže kad uspijeva." : "Zabilježi pokušaje gumbima Uspjeh i Nije uspjelo."}</p>
    <div class="row wrapr" style="justify-content:center;margin-top:16px">${nx?`<button class="btn wrap" data-start="${nx}">${ic("next")}<span>Sljedeće: ${esc(SK[nx].name)}</span></button>`:""}<button class="btn ghost" data-close="1">Gotovo</button></div></div>`);
}

/* ---------- PROBLEMI ---------- */
export function probCard(p) {
  const a = list("prob", r => r.dog === dog().id && r.pid === p.id)[0];
  return favWrap("prob:" + p.id, `<button class="skill" data-prob="${p.id}">${dogPic({pose:p.pose, label:p.name})}<span class="row">${a&&!a.done?'<span class="tag c">Aktivan plan</span>':""}${a&&a.done?'<span class="tag b">Riješeno</span>':""}</span><b>${esc(p.name)}</b><span class="small mute">${esc(p.why.split(". ")[0].replace(/\.$/, ""))}.</span></button>`);
}
export function vProblemi() {
  return `<section class="sec"><div class="wrap"><h1>Rješavanje problema</h1><p class="mute" style="max-width:62ch">Odaberi problem i odgovori na par pitanja. Dobit ćeš plan: što odmah promijeniti u okolini, koje vještine trenirati i kada potražiti stručnu pomoć.</p>
  <div class="grid3" style="margin-top:18px">${D.problems.map(probCard).join("")}</div>
  <div class="card w" style="margin-top:20px"><h3>Kada odmah stručnjak</h3><p>Ugriz, panika uz samoozljeđivanje i nagla promjena ponašanja. Prvo veterinar (bol i bolest), zatim veterinarski biheviorist ili certificirani trener humanih metoda.</p></div></div></section>`;
}
export function openProblem(id, answers) {
  const p = PR[id], d = dog(), a = list("prob", r => r.dog === d.id && r.pid === id)[0];
  answers = answers || (a && a.ans) || null;
  if (!answers) {
    openSheet(p.name, `<p>${esc(p.why)}</p><form id="triage">${p.ask.map((qq,qi) => `<fieldset style="border:0;padding:0;margin:18px 0"><legend><h3>${esc(qq.q)}</h3></legend>${qq.o.map((o,oi) => `<label class="opt"><input type="radio" name="q${qi}" value="${oi}" ${oi===0?"checked":""}><span>${esc(o[0])}</span></label>`).join("")}</fieldset>`).join("")}
      <button class="btn" type="submit">${ic("next")}Prikaži plan</button></form>`, {fav: "prob:" + id});
    $("#triage").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); openProblem(id, p.ask.map((_,i) => +f.get("q"+i))); };
    return;
  }
  let sc = 0; const fl = new Set();
  p.ask.forEach((qq,i) => { const o = qq.o[answers[i]] || qq.o[0]; sc += o[1]; if (o[2]) fl.add(o[2]); });
  const al = [];
  if (fl.has("vet")) al.push("Nagla promjena ponašanja često ima zdravstveni uzrok (bol, štitnjača, sluh, vid). Prvo posjet veterinaru.");
  if (fl.has("pro") || sc >= 4) al.push("Ovo zvuči ozbiljno. Uz ovaj plan preporuka je veterinarski biheviorist ili certificirani trener koji radi isključivo humanim metodama.");
  if (fl.has("sigurnost")) al.push("Sigurnost na prvom mjestu: dok trenirate, upravljaj okolinom tako da se problem ne može ponoviti.");
  ["reakt","sep"].forEach(k => { if (fl.has(k) && k !== id) al.push("Pogledaj i problem: " + PR[k].name + "."); });
  const m = (a && a.m) || {};
  openSheet(p.name, `${al.map(t => `<div class="alert">${ic("alert")}<div>${esc(t)}</div></div>`).join("")}
  <p>${esc(p.why)}</p>
  <div class="grid2" style="margin-top:14px"><div class="card"><h3>Odmah: upravljanje okolinom</h3><p class="small mute">Spriječi ponavljanje dok pas uči. Označi što si uveo.</p>${p.manage.map((t,i) => `<label class="chk"><input type="checkbox" data-man="${i}" ${m[i]?"checked":""}><span>${esc(t)}</span></label>`).join("")}</div>
  <div class="card"><h3>Plan treninga</h3><ol class="steps">${p.steps.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div></div>
  <h3 style="margin-top:20px">Vještine koje rješavaju problem</h3><div class="grid3" style="margin-top:10px">${p.plan.map(sid => { const s = SK[sid], x = st(sid);
    return `<button class="task" data-skill="${sid}">${dogPic({pose:s.pose, prop:s.prop, skill:sid})}<span><b>${esc(s.name)}</b><span class="small mute">${x.done?"Svladano":"Razina "+(x.lvl+1)+"/"+s.levels.length}</span></span>${ic("next")}</button>`; }).join("")}</div>
  ${(fs => fs.length ? `<h3 style="margin-top:20px">${tl("Vodiči za strahove", "Fear guides")}</h3><div class="list">${fs.map(f => `<button data-fear="${f.id}">${ic("heart")}<span>${esc(f.name)}</span>${ic("next","sp")}</button>`).join("")}</div>` : "")(D.fears.filter(f => f.prob === id || id === "strah" && (f.snd || f.id === "fsada") || id === "reakt" && /^f(psi|ljudi|kotaci)$/.test(f.id)))}
  <div class="card w" style="margin-top:18px"><h3>Crvene zastavice</h3><ul>${p.red.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
  ${mediaSec(p.name, D.pvid[id], D.pen[id] || p.name, id === "sep" ? [7,0] : [0])}
  ${p.art.length?`<h3 style="margin-top:18px">Pročitaj</h3><div class="list">${p.art.filter(x => AR[x]).map(x => `<button data-art="${x}">${ic("book")}<span>${esc(AR[x].title)}</span>${ic("next","sp")}</button>`).join("")}</div>`:""}
  <div class="row wrapr" style="margin-top:20px">${a&&!a.done?`<button class="btn" id="pDone">${ic("check")}Označi riješenim</button>`:`<button class="btn" id="pStart">${ic("plus")}Pokreni plan (fokus u Danas)</button>`}<button class="btn ghost" id="pRedo">Ponovi pitanja</button></div>`, {fav: "prob:" + id});
  const ensure = () => { const cur = list("prob", r => r.dog === d.id && r.pid === id)[0]; if (cur && !cur.done) return cur; return save({c:"prob", dog: d.id, pid: id, start: Date.now(), ans: answers, m:{}}); };
  $("#sheetBody").querySelectorAll("[data-man]").forEach(c => c.onchange = () => { const o = ensure(); save(Object.assign({}, o, {m: Object.assign({}, o.m, {[c.dataset.man]: c.checked})})); });
  if ($("#pStart")) $("#pStart").onclick = () => { ensure(); resetFocus(); toast("check","Plan pokrenut: vještine su u fokusu tjedna"); openProblem(id, answers); };
  if ($("#pDone")) $("#pDone").onclick = () => { save(Object.assign({}, a, {done: Date.now()})); resetFocus(); toast("star","Bravo! +50 XP"); autoShare("ach", tl(`✅ ${d.name}: riješen problem „${p.name}”`, `✅ ${d.name}: solved the problem “${p.name}”`)); openProblem(id, answers); };
  $("#pRedo").onclick = () => { if (a) save(Object.assign({}, a, {ans: null})); openProblem(id, null); };
}
