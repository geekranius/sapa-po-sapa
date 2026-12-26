/* AI pratitelj: plutajući lik na svakoj stranici; dodir otvara razgovor.
   Tko odgovara (engineOf): znanje aplikacije (zadano: besplatno, na uređaju, bez interneta), korisnikov AI iz Postavki
   njegov Nomi ili besplatni AI preko našeg poslužitelja (functions/api/companion.js, samo uz pristanak). Hitni znakovi (companion-core.js) uvijek se pokažu prije bilo kojeg odgovora.
   Postavke i izgled samo su na ovom uređaju (local „comp”); razgovor se nigdje ne sprema. */
import { $, esc, D, SK, PR, CG, FG, AR, local, person, dog, bus, st, get, ageTxt, S, setDog, list } from "./core.js";
import { L, t, isEn, breedName } from "./i18n.js";
import { ic, showBox, hideBox, sheetOpen, fillMsg } from "./ui.js";
import { ask, aiReady, aiCfg, PROVIDERS, SYSTEM } from "./ai.js";
import { findAll } from "./views/search.js";
import { ctx, openArt, actBtn } from "./views/learn.js";
import { openSkill, openProblem, focus, inSession } from "./views/train.js";
import { openCare, careDays, everyTxt } from "./views/hygiene.js";
import { openFear } from "./views/fears.js";
import { remsToday } from "./views/care.js";
import { mainVet } from "./vet-core.js";
import { aiPicker } from "./ai-tools.js";
import { charSVG } from "./companion-art.js";
import { normCfg, engineOf, urgentOf, intentOf, keyQuery, nomiText, rank, wants, MIN, MAX } from "./companion-core.js";

export const cfg = () => { const c = normCfg(local.get("comp", {})), d = dog(); if (c.who === "photo" && !(d && d.photoThumb)) c.who = "dog"; return c; };
export function setCfg(p) { local.set("comp", normCfg(Object.assign(local.get("comp", {}), p))); paint(); bus.dispatchEvent(new CustomEvent("companion-cfg")); }
/* besplatni AI se nudi samo dok ga poslužitelj ima (/api/config → freeAi) */
let free = false; export const freeOn = () => free;
export const engine = () => { const c = cfg(); return engineOf(free ? c : Object.assign(c, {cfOk: false}), aiReady()); };
export const nameOf = (c = cfg()) => c.name || ((c.who === "dog" || c.who === "photo") && dog() ? dog().name : L("Njuško", "Sniffy"));

/* ---------- izgled ---------- */
const isDog = c => c.who === "dog" || c.who === "custom";
export const lookOf = c => c.who === "custom" ? c.look : D.lookFor(dog());
/* glava psa izbliza iz 2D crteža (dog2.js): jasno pokazuje pasminu i boje i u maloj ikoni, a crta se odmah */
function face2d(look) {
  const p = window.DOG.points({look}, "sit"), k = window.DOG.normLook({look}).fit || 1, at = q => [120 + (q[0] - 120) * k, 142 + (q[1] - 142) * k], a = at(p.nose), b = at(p.nape || p.collar), s = Math.max(30, Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.8);
  return window.dogSVG({look, pose: "sit", label: ""}).replace('viewBox="0 0 240 156"', `viewBox="${[(a[0] + b[0]) / 2 - s / 2, (a[1] + b[1]) / 2 - s * .55, s, s].map(v => v.toFixed(1)).join(" ")}"`);
}
/* mala slika lica (gumb, popis, poruke) */
export function face(c = cfg()) {
  const pic = c.who === "photo" ? dog().photoThumb : c.who === "custom" ? c.thumb : "";
  if (pic) return `<span class="cpface pic"><img src="${esc(pic)}" alt=""></span>`;
  if (!isDog(c)) return `<span class="cpface">${charSVG(c)}</span>`;
  return `<span class="cpface pic">${face2d(lookOf(c))}</span>`;
}
/* veliki živi prikaz: 3D pas ili lik koji trepće i priča */
export const stage = (c = cfg()) => isDog(c) && !(c.who === "custom" && c.thumb) ? `<div class="cpstage"><div class="rigbox" data-rig="${esc(JSON.stringify({look: lookOf(c), pose: "sit", label: nameOf(c)}))}">${window.dogSVG({look: lookOf(c), pose: "sit", label: nameOf(c)})}</div></div>` : `<div class="cpstage flat">${face(c)}</div>`;
/* idle | think | talk */
function mood(root, m) {
  const s = root.querySelector(".cpstage"); if (!s) return; s.classList.toggle("think", m === "think"); s.classList.toggle("talk", m === "talk");
  const r = s.querySelector("[data-rig]"); if (r && r._rig) try { r._rig.setPose(m === "think" ? "sniff" : m === "talk" ? "paw" : "sit"); } catch (e) {}
}

/* ---------- plutajući gumb ---------- */
let btn = null, drawn = "";
const EDGE = 10, view = () => ({w: document.documentElement.clientWidth, h: window.innerHeight});
/* slobodno područje: ispod zaglavlja i iznad donjeg izbornika; na računalu je izbornik gore */
function area(s) { const v = view(), wide = v.w >= 900; return {l: EDGE, t: wide ? 130 : 70, w: Math.max(0, v.w - s - 2 * EDGE), h: Math.max(0, v.h - s - (wide ? 130 + 18 : 70 + 84))}; }
const allowed = () => !!(person() && dog() && cfg().on && !inSession() && !["#trener", "#pratitelj"].includes(location.hash));
function paint() {
  const on = allowed(); document.body.classList.toggle("hascmp", on);
  if (!on) { if (btn) btn.hidden = true; return; }
  if (!btn) make(); const c = cfg(), s = c.size, a = area(s); btn.hidden = false;
  btn.style.setProperty("--cs", s + "px"); btn.style.left = a.l + c.x * a.w + "px"; btn.style.top = a.t + c.y * a.h + "px";
  btn.setAttribute("aria-label", L(`${nameOf(c)}, AI pratitelj: otvori razgovor (strelice ga pomiču)`, `${nameOf(c)}, AI companion: open the chat (arrow keys move it)`));
  const d = dog(), key = JSON.stringify([c.who, c.c1, c.c2, c.hat, c.look, c.thumb.length, isDog(c) || c.who === "photo" ? [d.id, d.look || d.breed, d.coat, (d.photoThumb || "").length] : 0]);
  if (key !== drawn) { drawn = key; btn.innerHTML = face(c); }
}
function make() {
  btn = document.createElement("button"); btn.id = "cmp"; btn.type = "button"; btn.setAttribute("translate", "no"); document.body.appendChild(btn);
  let moved = false;
  btn.addEventListener("pointerdown", e => { if (e.button) return; moved = false; const c = cfg(), a = area(c.size), sx = e.clientX, sy = e.clientY, id = e.pointerId;
    try { btn.setPointerCapture(id); } catch (x) {}
    const nd = q => q.preventDefault(); addEventListener("dragstart", nd, true);   // mišem: da preglednik ne povuče poveznicu ispod gumba
    const mv = q => { if (q.pointerId !== id) return; const dx = q.clientX - sx, dy = q.clientY - sy; if (!moved && Math.hypot(dx, dy) < 10) return; moved = true; btn.classList.add("drag"); setCfg({x: Math.max(0, Math.min(1, c.x + dx / Math.max(1, a.w))), y: Math.max(0, Math.min(1, c.y + dy / Math.max(1, a.h)))}); };
    const up = q => { if (q.pointerId !== id) return; btn.removeEventListener("pointermove", mv); btn.removeEventListener("pointerup", up); btn.removeEventListener("pointercancel", up); removeEventListener("dragstart", nd, true); btn.classList.remove("drag"); };
    btn.addEventListener("pointermove", mv); btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); });
  btn.addEventListener("click", () => { if (moved) { moved = false; return; } openCompanion(); });
  btn.addEventListener("contextmenu", e => e.preventDefault());
  btn.addEventListener("keydown", e => { const k = {ArrowLeft: [-.06, 0], ArrowRight: [.06, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06]}[e.key]; if (!k) return; e.preventDefault(); const c = cfg(); setCfg({x: Math.max(0, Math.min(1, c.x + k[0])), y: Math.max(0, Math.min(1, c.y + k[1]))}); });
}
export function startCompanion() {
  fetch("/api/config").then(r => r.json()).then(j => { if (j.freeAi === true) { free = true; bus.dispatchEvent(new CustomEvent("companion-free")); } }).catch(() => {});
  paint(); addEventListener("resize", paint); addEventListener("hashchange", () => setTimeout(paint, 0)); bus.addEventListener("change", () => setTimeout(paint, 0));
  /* za vrijeme sesije treninga gumb se makne da ne smeta brojanju pokušaja */
  new MutationObserver(paint).observe($("#sheet"), {attributes: true, attributeFilter: ["class"]}); new MutationObserver(paint).observe($("#sheetTitle"), {childList: true});
}

/* ---------- odgovor iz aplikacije ---------- */
const li = a => a.length ? `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "", par = x => x ? `<p>${esc(x)}</p>` : "", OPEN = {skill: openSkill, prob: openProblem, care: openCare, fear: openFear, art: openArt};
const OPENTXT = () => ({skill: L("Otvori vježbu", "Open the exercise"), prob: L("Otvori plan", "Open the plan"), care: L("Otvori vodič", "Open the guide"), fear: L("Otvori vodič", "Open the guide"), art: L("Otvori članak", "Open the article")});
/* kratak sažetak vježbe, plana, vodiča ili članka */
export function digest([k, id]) {
  if (k === "skill") { const s = SK[id], x = st(id), l = s.levels[Math.min(x.lvl, s.levels.length - 1)]; return par(s.why) + `<p><b>${L("Razina", "Level")} ${Math.min(x.lvl, s.levels.length - 1) + 1}: ${esc(l.t)}</b></p>` + li(l.s); }
  if (k === "prob") { const p = PR[id]; return par(p.why) + li(p.steps.slice(0, 4)); }
  if (k === "care") { const g = CG[id]; return par(g.why) + `<p><b>${esc(g.parts[0].t)}</b> · ${esc(everyTxt(careDays(g)))}</p>` + li(g.parts[0].s.slice(0, 4)) + (g.vet[0] ? `<p class="small"><b>${L("Veterinaru:", "See a vet:")}</b> ${esc(g.vet[0])}</p>` : ""); }
  if (k === "fear") { const f = FG[id]; return par(f.why) + `<p><b>${L("Odmah pomaže", "What helps right now")}</b></p>` + li(f.now); }
  if (k === "art") { const b = AR[id].body.filter(x => !/^(\[viz:|## )/.test(x)).slice(0, 6); return b.map(x => /^- /.test(x) ? li([x.slice(2)]) : par(x)).join("").replace(/<\/ul><ul>/g, ""); }
  return "";
}
/* → {html, main: {title, open, label}, more: [{title, icon, open}], weak} */
export function localAnswer(q) {
  const d = dog(), it = intentOf(q);
  if (it === "hello") return {html: par(hello())};
  if (it === "thanks") return {html: par(L("Nema na čemu! Tu sam kad god zatreba.", "You’re welcome! I’m here whenever you need me."))};
  if (it === "who") return {html: par(L("Pomažem s treningom, ponašanjem, njegom i strahovima, i nađem što je zapisano o tvom psu. Odgovaram iz vježbi i vodiča u aplikaciji, bez interneta.", "I help with training, behaviour, care and fears, and I can find what’s recorded about your dog. I answer from the exercises and guides in the app, no internet needed."))};
  if (it === "today") { const r = remsToday(d), f = focus(d).slice(0, 3).filter(id => SK[id]);
    return {html: (r.length ? `<p><b>${L("Podsjetnici za danas", "Today’s reminders")}</b></p>` + li(r.map(x => [x.time, t(x.title)].filter(Boolean).join(" "))) : par(L("Danas nema podsjetnika.", "No reminders today."))) + (f.length ? `<p><b>${L("Za trening predlažem", "For training I suggest")}</b></p>` : ""), more: f.map(id => ({title: SK[id].name, icon: "train", open: () => openSkill(id)}))}; }
  const hits = rank(findAll(keyQuery(q)), wants(q)), best = hits[0];
  if (!best || best.top < 3) return {none: true, html: par(L("O tome nemam ništa u aplikaciji. Probaj drugim riječima ili pitaj AI.", "I have nothing about that in the app. Try different words or ask an AI."))};
  const weak = !best.all;
  const go = i => () => { if (i.dog && i.dog !== S.dogId) setDog(i.dog); i.open(); }, meta = i => { try { return i.meta() || ""; } catch (e) { return ""; } };
  const more = hits.filter(h => h !== best && h.top >= 3 && h.w >= best.w * .4).slice(0, 3).map(h => ({title: h.it.title, icon: h.it.icon, open: go(h.it)}));
  const b = best.it, html = b.ref ? digest(b.ref) : par(meta(b)) + (b.cat === "app" ? "" : par(b.body && b.body.length < 400 ? b.body : ""));
  return {title: b.title, html, weak, main: {title: b.title, label: b.ref ? OPENTXT()[b.ref[0]] : L("Otvori", "Open"), open: b.ref ? () => OPEN[b.ref[0]](b.ref[1]) : go(b)}, more, ref: b.ref};
}
function hello() { const d = dog(), r = remsToday(d).filter(x => (x.time || "") >= new Date().toTimeString().slice(0, 5))[0];
  return L(`Bok! Pitaj me bilo što o psu ${d.name}.`, `Hi! Ask me anything about ${d.name}.`) + (r ? " " + L(`Sljedeće danas: ${r.time} ${r.title}.`, `Next up today: ${r.time} ${t(r.title)}.`) : ""); }

/* ---------- Nomi ---------- */
async function nomiCall(path, key, body) {
  const u = "https://api.nomi.ai/v1/nomis" + path, o = {method: body ? "POST" : "GET", headers: Object.assign({Authorization: key}, body ? {"content-type": "application/json"} : {}), body: body ? JSON.stringify(body) : undefined};
  let r; try { r = await fetch(u, o); } catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(u), o); }
  const j = await r.json().catch(() => ({})); if (r.ok) return j;
  const type = (j.error && j.error.type) || "", M = {InvalidAPIKey: L("Nomi ključ nije ispravan.", "The Nomi key isn’t valid."), LimitExceeded: L("Potrošene su današnje poruke na tvom Nomi računu.", "Today’s messages on your Nomi account are used up."), NomiStillResponding: L("Nomi još odgovara na prethodnu poruku. Probaj za trenutak.", "Your Nomi is still answering the previous message. Try again in a moment."), MessageLengthLimitExceeded: L("Pitanje je predugo za Nomi.", "The question is too long for Nomi."), NoReply: L("Nomi nije odgovorio. Probaj ponovno.", "Your Nomi didn’t reply. Try again.")};
  throw new Error(M[type] || (r.status === 401 ? M.InvalidAPIKey : L("Nomi trenutačno ne odgovara", "Nomi isn’t responding right now") + " (" + (type || "HTTP " + r.status) + ")"));
}
export const nomiList = async key => ((await nomiCall("", key)).nomis || []).map(n => ({id: n.uuid, name: String(n.name || "Nomi").slice(0, 40)})).filter(n => /^[0-9a-f-]{36}$/i.test(n.id));
async function askNomi(q) { const n = cfg().nomi, d = dog(); const j = await nomiCall("/" + encodeURIComponent(n.id) + "/chat", n.key, {messageText: nomiText(q, `${L("Pas", "Dog")}: ${d.name}, ${breedName(d.breed)}, ${ageTxt(d)}`, L("Samo humane metode, bez kazni", "Force-free methods only"))}); return (j.replyMessage && j.replyMessage.text) || ""; }

/* ---------- besplatni AI (Cloudflare, samo uz pristanak) ---------- */
export const cfInfo = () => L("Tvoje pitanje, zadnjih nekoliko poruka, naziv otvorene stranice te ime, pasmina, dob, spol i težina psa idu preko poslužitelja aplikacije u AI kod Cloudflarea. Ondje se ne spremaju i ne služe za učenje AI-a. Nemoj upisivati osobne podatke. Besplatno je i nema naplate: kad se zajednički dnevni limit potroši, odgovara znanje aplikacije.", "Your question, the last few messages, the name of the open page, and your dog’s name, breed, age, sex and weight go through the app’s server to an AI at Cloudflare. They aren’t stored there or used to train AI. Please don’t type personal details. It’s free and never charges you: once the shared daily limit is used up, the app’s own knowledge answers instead.");
async function askCf(q, near) {
  if (!cfg().cfOk) throw new Error(L("Nema pristanka", "No consent given"));
  const d = dog(), w = list("weight", r => r.dog === d.id).sort((a, b) => b.at - a.at)[0], msgs = log.filter(m => m.text && !m.err).slice(-7).map(m => ({role: m.me ? "user" : "assistant", content: m.text.slice(0, 600)}));
  if (q.length > 600) throw new Error(L("Pitanje je predugo, skrati ga na 600 znakova", "The question is too long, keep it under 600 characters"));
  const src = near && near.ref && !near.weak ? `${near.title}: ` + near.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 1100) : "";
  let r; try { r = await fetch("/api/companion/ask", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({consent: true, lang: isEn ? "en" : "hr", name: nameOf(), msgs, page: looking(), src, dog: {name: d.name, breed: breedName(d.breed), age: ageTxt(d), sex: d.sex === "f" ? L("ženka", "female") : L("mužjak", "male"), kg: w ? w.kg + " kg" : ""}})}); }
  catch (e) { throw new Error(L("Nema veze s internetom", "No internet connection")); }
  const j = await r.json().catch(() => ({})); if (r.ok && j.text) return j.text;
  throw new Error({day: L("Današnji besplatni odgovori su potrošeni, sutra ih opet ima", "Today’s free answers are used up, there’ll be more tomorrow"), you: L("Potrošeni su tvoji besplatni odgovori za danas", "You’ve used your free answers for today"), rate: L("Previše pitanja odjednom, pričekaj minutu", "Too many questions at once, wait a minute"), off: L("Besplatni AI trenutačno nije uključen", "The free AI isn’t switched on right now")}[j.error] || L("Trenutačno nije dostupan", "It isn’t available right now"));
}
/* pitanje za AI izvan aplikacije (ChatGPT, Gemini…): samo osnovno o psu; sve o psu ide izvozom (extAiSheet) */
const extText = q => { const d = dog(); return [q.slice(0, 900), `${L("Pas", "Dog")}: ${d.name} (${breedName(d.breed)}, ${ageTxt(d)}, ${d.sex === "f" ? L("ženka", "female") : L("mužjak", "male")}).`, L("Predlaži samo nagrađivanje, bez kažnjavanja. Za zdravlje me uputi veterinaru. Odgovori kratko.", "Suggest reward-based methods only, no punishment. For health questions refer me to a vet. Keep it short.")].join("\n"); };

/* ---------- razgovor ---------- */
let log = [], busy = false;   // [{me, text} | {html, title, main, more, urgent, foot}]
const looking = () => sheetOpen() ? $("#sheetTitle").textContent.trim() : "";
async function askAi(q, near) {
  const hist = log.filter(m => m.text && !m.err).slice(-9).map(m => ({role: m.me ? "user" : "assistant", content: m.text})); while (hist.length && hist[0].role !== "user") hist.shift();
  const at = looking(), src = near && near.ref ? "\n\n" + L("Iz vodiča u aplikaciji", "From the guides in the app") + ` („${near.title}”): ` + near.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 1200) : "";
  hist[0] = {role: "user", content: ctx() + (at ? "\n" + L("Korisnik trenutačno gleda: ", "The user is currently looking at: ") + at : "") + src + "\n\n" + hist[0].content};
  const { CHAT_ACTIONS } = await import("./aiflow.js");
  const me = L(`\nU ovoj aplikaciji si pratitelj imena ${nameOf()}. Odgovaraj kratko (do oko 120 riječi), kao u porukama. Ne glumi da si korisnikov pas i ne tvrdi što njegov pas misli.`, `\nIn this app you are a companion called ${nameOf()}. Keep answers short (up to about 120 words), like chat messages. Don’t pretend to be the user’s dog or claim to know what their dog is thinking.`);
  return ask(hist, {system: SYSTEM + me + CHAT_ACTIONS(), maxTokens: 900});
}
const urgentHtml = k => { if (k === "sick") return `<div class="alert cpurg">${ic("heart")}<div>${L("Ako traje dulje od dan ili dva, ponavlja se, vidiš krv ili je pas trom, nazovi veterinara. Kod šteneta, starijeg ili bolesnog psa nazovi odmah.", "If it lasts more than a day or two, keeps happening, you see blood or your dog is listless, call a vet. For a puppy, an older or an ill dog, call right away.")}</div></div>`; const v = mainVet(dog()), ph = v && (v.phone24 || v.phone);
  return `<div class="alert cpurg">${ic("alert")}<div><b>${k === "poison" ? L("Ako je pas nešto takvo pojeo, odmah nazovi veterinara.", "If your dog has eaten something like that, call a vet right away.") : L("Ako se to upravo događa, odmah nazovi veterinara.", "If this is happening now, call a vet right away.")}</b> ${k === "poison" ? L("Ne izazivaj povraćanje na svoju ruku. Pripremi podatak što je i koliko pojeo i kad.", "Don’t make your dog vomit on your own. Have ready what was eaten, how much and when.") : L("Ne čekaj odgovor ovdje.", "Don’t wait for an answer here.")}
   <div class="row wrapr" style="margin-top:8px">${ph ? `<a class="btn sm" href="tel:${esc(ph.replace(/[^\d+]/g, ""))}">${ic("phone")}${L("Nazovi", "Call")}: ${esc(v.name)}</a>` : `<button class="btn sm" data-cpgo="veterinari">${ic("phone")}${L("Veterinari", "Vets")}</button>`}<button class="btn ghost sm" data-cpart="${k === "poison" ? "otrovno" : "veterinar"}">${esc(AR[k === "poison" ? "otrovno" : "veterinar"].title)}</button></div></div></div>`; };
/* zatvori razgovor, pa tek kad je povijest preglednika mirna otvori stranicu ili vodič */
function leave(box, fn) { let done = false; const go = () => { if (done) return; done = true; fn(); }; addEventListener("popstate", () => setTimeout(go, 0), {once: true}); hideBox(box); setTimeout(go, 400); }
function quick() {
  const at = looking(), r = location.hash.slice(1) || "danas";
  const by = {setnja: [L("Kako da ne vuče na povodcu?", "How do I stop pulling on the lead?")], hrana: [L("Što je otrovno za pse?", "What is toxic to dogs?")], zdravlje: [L("Kada odmah kod veterinara?", "When to go to the vet right away?")], higijena: [L("Kako mu rezati nokte?", "How do I trim nails?")], strahovi: [L("Boji se petardi", "Scared of fireworks")], pucnjava: [L("Boji se petardi", "Scared of fireworks")]}[r] || [];
  return [...(at && findAll(at).some(h => h.it.ref && h.it.title === at) ? [at] : []), L("Što danas?", "What’s on today?"), ...by, L("Kako da dođe na poziv?", "How do I teach recall?"), L("Kako znam da je pod stresom?", "How do I know my dog is stressed?")].slice(0, 4);
}
const engTxt = () => { const e = engine(); return e === "nomi" ? `Nomi: ${esc(cfg().nomi.name || "Nomi")}` : e === "ai" ? esc(t(PROVIDERS[aiCfg().provider].name).replace(/ \(.*/, "")) : e === "cf" ? L("Besplatni AI (Cloudflare)", "Free AI (Cloudflare)") : L("Odgovara iz aplikacije, na uređaju", "Answers from the app, on your device"); };
export function openCompanion(q) {
  if ($(".cpbox") || !dog()) return;
  const box = document.createElement("div"), c = cfg(); box.className = "lightbox cpbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", L("Razgovor s pratiteljem", "Chat with your companion"));
  box.innerHTML = `<div class="cppanel"><div class="cphead">${stage(c)}<div class="cpwho"><b translate="no">${esc(nameOf(c))}</b><span class="small mute" id="cpEng">${engTxt()}</span></div><button class="iconbtn" id="cpSet" aria-label="${L("Izgled i postavke pratitelja", "Companion’s look and settings")}">${ic("gear")}</button><button class="iconbtn" id="cpX" aria-label="${L("Zatvori", "Close")}">${ic("x")}</button></div>
   <div class="cplog" id="cpLog" aria-live="polite"></div>
   <div class="chips cpq" id="cpQ">${quick().map(x => `<button class="chip" data-cpq="${esc(x)}">${esc(x)}</button>`).join("")}</div>
   <form class="cpform" id="cpF"><textarea id="cpIn" rows="1" placeholder="${L("Pitaj me…", "Ask me…")}" aria-label="${L("Pitanje pratitelju", "Question for your companion")}"></textarea><button class="btn" type="submit" aria-label="${L("Pošalji", "Send")}">${ic("send")}</button></form></div>`;
  showBox(box); window.initRigs && window.initRigs(box); draw(box);
  $("#cpIn").focus({preventScroll: true}); if (matchMedia("(pointer:coarse)").matches) $("#cpX").focus({preventScroll: true});   // na mobitelu ne otvaraj tipkovnicu preko razgovora
  $("#cpX").onclick = () => hideBox(box); $("#cpSet").onclick = () => leave(box, () => { location.hash = "#pratitelj"; });
  let bg = false; box.addEventListener("pointerdown", e => { bg = e.target === box; }); box.addEventListener("click", e => {
    if (e.target === box && bg) { hideBox(box); return; }
    const b = e.target.closest("[data-cpq],[data-cpm],[data-cpgo],[data-cpart],[data-cpext],[data-cpall],[data-cpcf],[data-cpok]"); if (!b) return; const ds = b.dataset;
    if (ds.cpq) send(ds.cpq); else if (ds.cpgo) leave(box, () => { location.hash = "#" + ds.cpgo; }); else if (ds.cpart) leave(box, () => openArt(ds.cpart));
    else if (ds.cpext) { const m = log[+ds.cpext]; m.ext = !m.ext; draw(box); const x = box.querySelector(".cpext"); if (x) x.scrollIntoView({block: "nearest"}); }
    else if (ds.cpall) leave(box, () => import("./aiflow.js").then(m => m.extAiSheet({question: ds.cpall})));
    else if (ds.cpcf) { if (busy) return; if (cfg().cfOk) reply(ds.cpcf, box, "cf"); else { log.push({ask: ds.cpcf}); draw(box); } }
    else if (ds.cpok) { if (busy) return; setCfg({engine: "cf", cfOk: true}); $("#cpEng").textContent = engTxt(); log = log.filter(x => !x.ask); reply(ds.cpok, box); }
    else { const [i, j] = ds.cpm.split(":"), m = log[+i], x = j === "m" ? m.main : m.more[+j]; leave(box, x.open); }
  });
  const send = async text => { text = String(text).trim(); if (!text || busy) return; $("#cpIn").value = ""; await reply(text, box); };
  $("#cpF").onsubmit = e => { e.preventDefault(); send($("#cpIn").value); };
  $("#cpIn").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("#cpIn").value); } };
  if (q) send(q);
}
async function reply(text, box, once) {
  busy = true; log.push({me: true, text}); if (log.length > 40) log = log.slice(-40);
  const k = urgentOf(text), e = once || engine(), it = intentOf(text), near = localAnswer(text); let m;
  if (e === "app" || it === "today" || (e === "cf" && it)) m = Object.assign({}, near, {q: text});
  else {
    log.push({wait: true}); draw(box); mood(box, "think");
    try { const r = e === "cf" ? await askCf(text, near) : e === "nomi" ? await askNomi(text) : await askAi(text, near); if (!r.trim()) throw new Error(L("Prazan odgovor", "Empty answer"));
      m = {text: r, ai: true, q: text, more: [near.main && !near.weak ? {title: near.main.title, icon: "book", open: near.main.open} : null].filter(Boolean), foot: e === "nomi" ? L("Odgovara tvoj Nomi, a ne aplikacija. Provjeri savjet prije nego ga primijeniš.", "This is your Nomi answering, not the app. Check the advice before you use it.") : e === "cf" ? L("Odgovorio je besplatni AI i može pogriješiti. Za zdravlje pitaj veterinara.", "Answered by the free AI, which can make mistakes. For health, ask a vet.") : ""}; if (e === "ai") localStorage.setItem("sapa.aiUsed", "1"); }
    catch (x) { m = Object.assign({}, near, {q: text, err: true, note: x.message}); }
    log = log.filter(x => !x.wait);
  }
  m.urgent = k; log.push(m); busy = false;
  if (box.isConnected) { draw(box); mood(box, "talk"); setTimeout(() => box.isConnected && mood(box, "idle"), 2600); }
}
function draw(box) {
  const el = box.querySelector("#cpLog"); el.innerHTML = "";
  const node = (cls, html) => { const x = document.createElement("div"); x.className = "msg " + cls; x.innerHTML = html; el.appendChild(x); return x; };
  if (!log.length) node("", par(hello()));
  log.forEach((m, i) => {
    if (m.me) { node("me", "").textContent = m.text; return; }
    if (m.ask) { node("cpask", `<h3>${L("Uključiti besplatni AI?", "Turn on the free AI?")}</h3><p class="small">${cfInfo()}</p><button class="btn sm" data-cpok="${esc(m.ask)}">${L("Slažem se, pitaj", "I agree, ask")}</button>`); return; }
    if (m.wait) { node("cpwait", `<span class="sr">${L("Razmišljam…", "Thinking…")}</span><i></i><i></i><i></i>`); return; }
    const x = node("", `${m.urgent ? urgentHtml(m.urgent) : ""}${m.note ? `<p class="small mute">${esc(L("AI nije odgovorio: ", "The AI didn’t answer: ") + m.note)}. ${L("Evo što ima u aplikaciji:", "Here’s what the app has:")}</p>` : ""}${m.weak ? `<p class="small mute">${L("Nisam siguran da je to to, ali možda pomogne:", "I’m not sure this is it, but it may help:")}</p>` : ""}${m.title ? `<h3>${esc(m.title)}</h3>` : ""}<div class="cpt">${m.html || ""}</div>
     ${m.main ? `<button class="btn sm" data-cpm="${i}:m">${m.main.label}${ic("next")}</button>` : ""}${m.more && m.more.length ? `<div class="cpmore">${m.main ? `<span class="small mute">${L("Možda i ovo:", "Maybe also:")}</span>` : ""}${m.more.map((o, j) => `<button data-cpm="${i}:${j}">${ic(o.icon)}<span>${esc(o.title)}</span></button>`).join("")}</div>` : ""}
     ${m.q && (m.main || m.none || m.ai) ? `${free && !m.ai && !m.err && engine() === "app" ? `<button class="btn ghost sm" data-cpcf="${esc(m.q)}">${ic("sparkle")}${L("Pitaj besplatni AI", "Ask the free AI")}</button>` : ""}<button class="linkbtn small" data-cpext="${i}" aria-expanded="${!!m.ext}">${L("Pitaj u drugom AI-u (ChatGPT, Gemini, Claude…)", "Ask in another AI (ChatGPT, Gemini, Claude…)")}</button>${m.ext ? `<div class="cpext"></div><button class="linkbtn small" data-cpall="${esc(m.q)}">${L("Pošalji sve o psu i vrati odgovor u aplikaciju", "Send everything about your dog and bring the answer back")}</button>` : ""}` : ""}${m.foot ? `<p class="small mute">${m.foot}</p>` : ""}`);
    if (m.ext) aiPicker(x.querySelector(".cpext"), () => extText(m.q));
    if (m.ai) { fillMsg(x.querySelector(".cpt"), m.text); actBtn(x, m.text); }
  });
  const q = box.querySelector("#cpQ"); q.hidden = log.length > 0;
  const last = el.lastElementChild, prev = last.previousElementSibling; if (last) el.scrollTop = Math.max(0, (prev && prev.classList.contains("me") ? prev : last).offsetTop - el.offsetTop - 8);
}
export { MIN, MAX };
