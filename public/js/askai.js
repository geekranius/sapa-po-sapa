/* Gumb „AI” uz srce: gotovo pitanje o toj vježbi ili vodiču otvara se u AI-u koji korisnik odabere (ai-tools.js), gdje nastavlja razgovor.
   Ako je MCP uključen (mcp-client.js) i alat ga podržava, pitanje kaže AI-u da prvo pročita podatke o psu; inače su u njemu samo osnovni podaci,
   a sve o psu može se poslati izvozom (extAiSheet). Aplikacija sama ništa ne šalje: tekst se vidi prije otvaranja i može se promijeniti. */
import { esc, dog, SK, CG, FG, st, ageTxt, dHR, list } from "./core.js";
import { L, APP_NAME, breedName } from "./i18n.js";
import { ic, showBox, hideBox, sheetOpen, closeSheet } from "./ui.js";
import { favItem } from "./favs.js";
import { aiReady } from "./ai.js";
import { aiPicker, aiTool } from "./ai-tools.js";
import * as M from "./mcp-client.js";
import { fearState } from "./views/fears.js";

const MAX = 1500;   // dulje poveznice neke mobilne aplikacije odrežu
const KIND = {skill: ["vježba", "exercise"], prog: ["program treninga", "training programme"], care: ["vodič za njegu", "care guide"], fear: ["vodič za strah", "fear guide"], prob: ["problem u ponašanju", "behaviour problem"], art: ["članak", "article"]};
const QS = {
  skill: () => [L("Kako da ovu vježbu najbolje radimo na idućem treningu?", "How should we best practise this exercise in our next session?"), L("Ne ide nam. Što vjerojatno radim krivo?", "It isn’t working. What am I probably doing wrong?"), L("Kako da vježbu prilagodim svom psu?", "How do I adapt this exercise to my dog?")],
  prog: () => [L("Kako da ovaj program rasporedim po danima?", "How should I spread this programme over the days?"), L("Je li ovaj program dobar za mog psa sada?", "Is this programme right for my dog now?")],
  care: () => [L("Kako da ovo napravim mirno i sigurno sa svojim psom?", "How do I do this calmly and safely with my dog?"), L("Pas to ne voli. Kako da ga naviknem?", "My dog doesn’t like it. How do I get them used to it?"), L("Koliko često to trebamo raditi?", "How often do we need to do this?")],
  fear: () => [L("Napravi mi plan za idućih 7 dana.", "Make me a plan for the next 7 days."), L("Što da radim kad se pas upravo boji?", "What should I do when my dog is scared right now?"), L("Kako ću znati da možemo na iduću razinu?", "How will I know we can move up a level?")],
  prob: () => [L("Odakle da krenemo i što da odmah promijenim?", "Where do we start and what should I change right away?"), L("Što bi mogao biti uzrok kod mog psa?", "What could be the cause with my dog?")],
  art: () => [L("Što od ovoga vrijedi za mog psa?", "Which parts of this apply to my dog?"), L("Objasni mi ovo jednostavnije.", "Explain this to me more simply.")]};

function progress(kind, id) {
  if (kind === "skill") { const s = SK[id], x = st(id), l = s.levels[Math.min(x.lvl, s.levels.length - 1)];
    return x.done ? L("Vježba je svladana.", "The exercise is mastered.") : L("Sada smo na razini ", "We’re on level ") + `${x.lvl + 1}/${s.levels.length}: ${l.t}.` + (x.n ? " " + L("Uspješnost: ", "Success rate: ") + Math.round(x.ok / x.n * 100) + " %." : ""); }
  if (kind === "fear") { const f = FG[id], s = fearState(f); return s.done ? L("Strah je svladan.", "The fear is mastered.") : L("Sada smo na razini ", "We’re on level ") + `${s.lv + 1}/${f.lv.length}: ${f.lv[s.lv]}`; }
  if (kind === "care") { const r = list("hyg", r => r.dog === dog().id && r.g === id).sort((a, b) => b.at - a.at)[0]; return r ? L("Zadnji put obavljeno: ", "Last done: ") + dHR(r.at) : ""; }
  return "";
}
/* cijeli tekst koji korisnik šalje; mcp = je li veza uključena */
export function askText(key, q, mcp = !!M.cfg()) {
  const i = key.indexOf(":"), kind = key.slice(0, i), id = key.slice(i + 1), it = favItem(key), d = dog();
  const about = [breedName(d.breed), ageTxt(d), d.sex === "f" ? L("ženka", "female") : L("mužjak", "male")].filter(Boolean).join(", ");
  return [q.trim().slice(0, 700),
    `${L("Tema", "Topic")}: ${L(...KIND[kind])} ${L("„", "“")}${it.name || it.title}”. ${progress(kind, id)}`.trim(),
    `${L("Pas", "Dog")}: ${d.name} (${about}).`,
    mcp ? L(`Prije odgovora pročitaj podatke o psu preko konektora ${APP_NAME} (get_dog_data). Ako ga nemaš, reci mi to i odgovori bez njega.`, `Before answering, read my dog’s data with the ${APP_NAME} connector (get_dog_data). If you don’t have it, tell me and answer without it.`) : "",
    L("Predlaži samo nagrađivanje, bez kažnjavanja. Za zdravlje me uputi veterinaru. Odgovori kratko, a ja ću pitati dalje.", "Suggest reward-based methods only, no punishment. For health questions refer me to a vet. Keep it short and I’ll ask follow-up questions.")].filter(Boolean).join("\n").slice(0, MAX);
}

export function openAsk(key) {
  const it = favItem(key), d = dog(); if (!it || !d) return;
  const kind = key.slice(0, key.indexOf(":")), qs = QS[kind](), on = !!M.cfg();
  const box = document.createElement("div"); box.className = "lightbox askbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "askT");
  box.innerHTML = `<div class="card"><div class="row"><h3 id="askT">${L("Pitaj AI: ", "Ask AI: ")}${esc(it.name || it.title)}</h3><button class="iconbtn sp" data-x aria-label="${L("Zatvori", "Close")}">${ic("x")}</button></div>
   <label class="f" for="askQ">${L("Tvoje pitanje", "Your question")}</label><textarea id="askQ" rows="3" maxlength="700">${esc(qs[0])}</textarea>
   <div class="chips">${qs.map(q => `<button class="chip" data-askq="${esc(q)}">${esc(q)}</button>`).join("")}</div>
   <h4>${L("Tvoj AI", "Your AI")}</h4><div id="askPick"></div>
   <p class="small mute" id="askInfo"></p>
   ${aiReady() ? `<button class="btn ghost" data-here>${ic("chat")}${L("Pitaj ovdje, u aplikaciji", "Ask here, in the app")}</button>` : ""}
   <details><summary class="small"><b>${L("Što se točno šalje", "Exactly what is sent")}</b></summary><p class="small" id="askAll" style="white-space:pre-wrap;overflow-wrap:anywhere"></p></details></div>`;
  const $b = s => box.querySelector(s), Q = $b("#askQ"), txt = a => askText(key, Q.value.trim() || qs[0], on && a.mcp);
  let unused = false;   // MCP link postoji, a nijedan ga AI još nije koristio
  const info = a => { const mcp = (n) => ` <a href="#mcp" data-leave="mcp">${n}</a>`, exp = ` <button class="linkbtn" data-exp>${L("Pošalji sve o psu", "Send everything about the dog")}</button>`;
    $b("#askInfo").innerHTML = on && a.mcp && !unused ? L("AI će preko MCP-a pročitati podatke o psu, ako si ondje spojio/la aplikaciju.", "The AI will read your dog’s data through MCP, if you connected the app there.") + mcp(L("Kako spojiti", "How to connect"))
      : on && a.mcp ? L("MCP link postoji, ali ga još nijedan AI nije koristio.", "The MCP link exists, but no AI has used it yet.") + mcp(L("Kako spojiti", "How to connect"))
      : a.mcp ? L("AI vidi samo ovo pitanje. Uz MCP bi sam pročitao i trening, zdravlje i dnevnik.", "The AI only sees this question. With MCP it would also read training, health and the journal.") + mcp(L("Spoji MCP", "Connect MCP")) + " ·" + exp
      : L("Ovaj AI vidi samo pitanje.", "This AI only sees the question.") + exp;
    if ($b("[data-leave]")) $b("[data-leave]").onclick = e => { e.preventDefault(); leave("mcp"); };
    if ($b("[data-exp]")) $b("[data-exp]").onclick = () => { const t = txt(a); hideBox(box); setTimeout(() => import("./aiflow.js").then(m => m.extAiSheet({question: t})), 80); }; };
  /* odlazak na drugu stranicu: prvo zatvori prozor i vodič (svaki troši korak povijesti), pa promijeni adresu */
  const leave = r => { hideBox(box); setTimeout(() => { if (sheetOpen()) closeSheet(); setTimeout(() => { location.hash = "#" + r; }, 80); }, 80); };
  const sync = aiPicker($b("#askPick"), txt, a => { $b("#askAll").textContent = txt(a); info(a); });
  Q.oninput = sync; box.querySelectorAll("[data-askq]").forEach(b => b.onclick = () => { Q.value = b.dataset.askq; sync(); });
  if ($b("[data-here]")) $b("[data-here]").onclick = () => { window.APP.ask = askText(key, Q.value.trim() || qs[0], false); leave("trener"); };
  $b("[data-x]").onclick = () => hideBox(box); box.onclick = e => { if (e.target === box) hideBox(box); };
  showBox(box);
  if (on) {   // svježi podaci prije pitanja
    M.upload().catch(() => {});
    M.status().then(s => { if (s && !s.used && box.isConnected) { unused = true; info(aiTool()); } }).catch(() => {});
  }
}
