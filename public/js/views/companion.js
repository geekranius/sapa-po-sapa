/* Stranica AI pratitelja (#pratitelj): lik, boje, ime, veličina i tko odgovara. */
import { $, esc, D, dog, local, bus } from "../core.js";
import { L, t } from "../i18n.js";
import { ic, toast } from "../ui.js";
import { aiReady, aiCfg, PROVIDERS } from "../ai.js";
import { cfg, setCfg, face, stage, nameOf, engine, openCompanion, nomiList, cfInfo, freeOn, MIN, MAX } from "../companion.js";
import { CHARS, HATS, nomiHide } from "../companion-core.js";
import { PALETTE, ACCENTS } from "../companion-art.js";
import { openAvatar } from "./avatar.js";

const NAMES = () => ({dog: dog().name, photo: L("Fotografija", "Photo"), custom: L("Drugi pas", "Another dog"), pup: L("Psić", "Puppy"), fox: L("Lisica", "Fox"), cat: L("Mačka", "Cat"), owl: L("Sova", "Owl"), bear: L("Medo", "Bear"), bot: L("Robot", "Robot")});
const HATN = () => ({"": L("Ništa", "None"), cap: L("Kapa", "Cap"), party: L("Rođendanska kapa", "Party hat"), bow: L("Mašna", "Bow"), glasses: L("Naočale", "Glasses"), scarf: L("Marama", "Scarf")});
const sw = (k, c, on, i) => `<button type="button" class="swatch" data-cpc="${k}" data-v="${c}" style="background:${c}" aria-label="${L("Boja", "Colour")} ${i + 1}" aria-pressed="${on}"></button>`;
const colors = (k, list, v) => `<div class="chips">${list.map((c, i) => sw(k, c, v.toLowerCase() === c, i)).join("")}<label class="swatch custom" title="${L("Druga boja", "Another colour")}"><input type="color" data-cpcc="${k}" value="${esc(v)}" aria-label="${L("Druga boja", "Another colour")}"></label></div>`;
export function vPratitelj() {
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>${L("AI pratitelj", "AI companion")}</h1><p class="mute">${L("Mali pomoćnik na svakoj stranici. Dodirni ga i pitaj, a povuci ga da ga premjestiš.", "A little helper on every page. Tap it to ask, drag it to move it.")}</p><div id="cpP"></div></div></section>`;
}
function html() {
  const c = cfg(), d = dog(), N = NAMES(), H = HATN(), ch = CHARS.includes(c.who), e = engine(), ai = aiReady(), n = c.nomi || {};
  const whos = ["dog", ...(d.photoThumb ? ["photo"] : []), ...CHARS, "custom"];
  const radio = (v, on, title, text) => `<label class="chk"><input type="radio" name="cpE" value="${v}" ${on ? "checked" : ""}><span><b>${title}</b><br><span class="small mute">${text}</span></span></label>`;
  return `<div class="card w cphero">${stage(c)}<div><label class="f" for="cpN">${L("Ime", "Name")}</label><input type="text" id="cpN" maxlength="24" autocomplete="off" value="${esc(c.name)}" placeholder="${esc(nameOf(c))}">
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="cpTalk">${ic("chat")}${L("Razgovaraj", "Chat")}</button></div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="cpOn" ${c.on ? "checked" : ""}><span>${L("Prikaži ga na svim stranicama", "Show it on every page")}</span></label></div></div>
  <div class="card w" id="cpWho" style="margin-top:14px"><h3>${L("Izgled", "Look")}</h3><div class="cpgrid">${whos.map(w => `<button type="button" data-cpw="${w}" aria-pressed="${c.who === w}">${w === "custom" && !c.look ? `<span class="cpface cpnew">${ic("plus")}</span>` : face(Object.assign({}, c, {who: w}))}<span ${w === "dog" ? 'translate="no"' : ""}>${esc(N[w])}</span></button>`).join("")}</div>
   ${ch ? `<label class="f">${L("Boja", "Colour")}</label>${colors("c1", PALETTE, c.c1)}<label class="f">${L("Dodatak", "Accessory")}</label><div class="chips">${HATS.map(h => `<button type="button" class="chip" data-cph="${h}" aria-pressed="${c.hat === h}">${H[h]}</button>`).join("")}</div>${c.hat ? `<label class="f">${L("Boja dodatka", "Accessory colour")}</label>${colors("c2", ACCENTS, c.c2)}` : ""}`
     : c.who === "custom" ? `<button class="btn ghost sm" id="cpEdit" style="margin-top:12px">${ic("paw")}${L("Promijeni pasminu, boje i dodatke", "Change breed, colours and accessories")}</button>`
     : `<p class="small mute" style="margin-top:10px">${L("Izgleda kao tvoj pas i mijenja se zajedno s njim.", "It looks like your dog and changes along with it.")}</p><button class="btn ghost sm" data-avatar="1">${ic("paw")}${L("Uredi izgled psa", "Edit your dog’s look")}</button>`}
   <label class="f" for="cpS">${L("Veličina", "Size")}</label><input type="range" id="cpS" min="${MIN}" max="${MAX}" step="4" value="${c.size}"></div>
  <div class="card w" id="cpEngC" style="margin-top:14px"><h3>${L("Tko odgovara", "Who answers")}</h3>
   ${radio("app", e === "app", L("Znanje aplikacije", "The app’s own knowledge"), L("Besplatno i bez interneta. Pitanje ostaje na ovom uređaju.", "Free and offline. Your question stays on this device."))}
   ${freeOn() ? `${radio("cf", e === "cf", L("Besplatni AI", "Free AI"), L("Pravi razgovor bez prijave i ključa. Zajednički dnevni limit za sve korisnike.", "A real conversation with no sign-in or key. There’s a daily limit shared by all users."))}
   <div id="cpCf" class="cpsub" ${local.get("compCf", false) || c.cfOk ? "" : "hidden"}><p class="small mute">${cfInfo()}</p>${c.cfOk ? `<button type="button" class="linkbtn small" id="cpCfX">${L("Povuci pristanak", "Withdraw consent")}</button>` : `<button type="button" class="btn sm" id="cpCfOk">${L("Slažem se, uključi", "I agree, turn on")}</button>`}</div>` : ""}
   ${radio("ai", e === "ai", L("Moj AI", "My AI") + (ai ? ": " + esc(t(PROVIDERS[aiCfg().provider].name)) : ""), ai ? L("Pravi razgovor. Pitanje i podaci o psu idu izravno tvom AI pružatelju.", "A real conversation. Your question and your dog’s details go straight to your AI provider.") : L("Spoji Claude, ChatGPT, Gemini ili besplatni Groq u Postavkama.", "Connect Claude, ChatGPT, Gemini or the free Groq in Settings."))}
   ${radio("nomi", e === "nomi", "Nomi" + (n.name ? ": " + esc(n.name) : ""), L("Tvoj lik s Nomi.ai (18+), i s besplatnim računom. Poruke imaju dnevni limit i do 400 znakova.", "Your character from Nomi.ai (18+), including free accounts. There’s a daily message limit and up to 400 characters each."))}
   <form id="cpNomi" class="cpsub" ${c.engine === "nomi" || local.get("compNomi", false) ? "" : "hidden"}><p class="small mute">${L("Ključ je na Nomi.ai: Profil → Integracije. Čuva se samo na ovom uređaju. Nomi dobiva tvoje pitanje te ime, pasminu i dob psa. On nije trener pasa, pa savjet uvijek provjeri.", "You’ll find the key on Nomi.ai: Profile → Integration. It’s stored only on this device. Nomi receives your question and your dog’s name, breed and age. It isn’t a dog trainer, so always check its advice.")}</p>
    <label class="f" for="cpNK">${L("Nomi API ključ", "Nomi API key")}</label><div class="row"><input type="password" id="cpNK" autocomplete="off" placeholder="${esc(nomiHide(n.key))}" style="flex:1"><button class="btn ghost" type="submit">${L("Spoji", "Connect")}</button></div><div id="cpNL"></div>
    ${n.key ? `<button type="button" class="linkbtn small" id="cpNX">${L("Odspoji Nomi", "Disconnect Nomi")}</button>` : ""}</form>
   <p class="small mute">${L("Koristiš ChatGPT, Gemini, Copilot ili neki drugi AI? Ispod svakog odgovora možeš ga otvoriti s gotovim pitanjem, i s besplatnim računom.", "Using ChatGPT, Gemini, Copilot or another AI? Below every answer you can open it with the question ready, and a free account is enough.")}</p></div>`;
}
function draw() { const el = $("#cpP"); if (!el) return; const y = window.scrollY; el.innerHTML = html(); window.initRigs && window.initRigs(el); bind(); window.scrollTo(0, y); }
const upd = (p, sel) => { setCfg(p); draw(); const f = sel && $(sel); if (f) f.focus({preventScroll: true}); };
function editDog() { const c = cfg(); openAvatar({name: nameOf(c), look: c.look || D.lookFromCode(D.breedLook[D.breeds[Math.floor(Math.random() * D.breeds.length)][0]]), photoThumb: c.thumb, showPhoto: !!c.thumb}, v => upd({who: "custom", look: v.look, thumb: v.showPhoto !== false ? v.photoThumb || "" : ""})); }
function bind() {
  const el = $("#cpP"), all = (s, f) => el.querySelectorAll(s).forEach(f);
  $("#cpN").onchange = e => upd({name: e.target.value}); $("#cpTalk").onclick = () => openCompanion();
  $("#cpOn").onchange = e => { setCfg({on: e.target.checked}); toast("check", e.target.checked ? L("Pratitelj je na svim stranicama.", "Your companion is on every page.") : L("Pratitelj je sakriven. Naći ćeš ga pod Više → AI pratitelj.", "Your companion is hidden. You’ll find it under More → AI companion.")); };
  all("[data-cpw]", b => b.onclick = () => { const w = b.dataset.cpw; if (w === "custom" && !cfg().look) { editDog(); return; } upd({who: w}, `[data-cpw=${w}]`); });
  all("[data-cpc]", b => b.onclick = () => upd({[b.dataset.cpc]: b.dataset.v}, `[data-cpc=${b.dataset.cpc}][data-v="${b.dataset.v}"]`)); all("[data-cpcc]", i => i.onchange = () => upd({[i.dataset.cpcc]: i.value}));
  all("[data-cph]", b => b.onclick = () => upd({hat: b.dataset.cph}, `[data-cph="${b.dataset.cph}"]`));
  if ($("#cpEdit")) $("#cpEdit").onclick = editDog; $("#cpS").oninput = e => setCfg({size: +e.target.value});
  all("[name=cpE]", r => r.onchange = () => { const v = r.value; local.set("compNomi", v === "nomi"); local.set("compCf", v === "cf");
    if (v === "cf" && !cfg().cfOk) { $("#cpCf").hidden = false; $("#cpCfOk").focus(); return; }
    if (v === "ai" && !aiReady()) { setCfg({engine: ""}); location.hash = "#postavke"; setTimeout(() => { const x = $("#aiP"); x && x.scrollIntoView({block: "center"}); }, 300); return; }
    const c = cfg(); if (v === "nomi" && !(c.nomi && c.nomi.id)) { $("#cpNomi").hidden = false; $("#cpNK").focus(); return; } upd({engine: v}, `[name=cpE][value=${v}]`); });
  if ($("#cpCfOk")) $("#cpCfOk").onclick = () => { upd({engine: "cf", cfOk: true}, "[name=cpE][value=cf]"); toast("check", L("Odgovara besplatni AI.", "The free AI is answering.")); };
  if ($("#cpCfX")) $("#cpCfX").onclick = () => { local.set("compCf", false); upd({engine: cfg().engine === "cf" ? "" : cfg().engine, cfOk: false}, "[name=cpE][value=app]"); };
  $("#cpNomi").onsubmit = async e => { e.preventDefault(); const key = $("#cpNK").value.trim() || (cfg().nomi || {}).key, out = $("#cpNL"); if (!key) return; out.innerHTML = `<p class="small mute">${L("Spajam…", "Connecting…")}</p>`;
    try { const ls = await nomiList(key); if (!ls.length) throw new Error(L("Na tom računu još nema nijednog Nomija.", "There’s no Nomi on that account yet."));
      const pick = n => { upd({engine: "nomi", nomi: {key, id: n.id, name: n.name}}); toast("check", L("Odgovara: ", "Answering: ") + n.name); }; if (ls.length === 1) { pick(ls[0]); return; }
      out.innerHTML = `<p class="small" style="margin-top:10px">${L("Odaberi tko odgovara:", "Choose who answers:")}</p><div class="chips" translate="no">${ls.map((n, i) => `<button type="button" class="chip" data-cpn="${i}">${esc(n.name)}</button>`).join("")}</div>`; out.querySelectorAll("[data-cpn]").forEach(b => b.onclick = () => pick(ls[+b.dataset.cpn]));
    } catch (x) { out.innerHTML = `<p class="small" role="alert">${esc(x.message)}</p>`; } };
  if ($("#cpNX")) $("#cpNX").onclick = () => { local.set("compNomi", false); upd({engine: "", nomi: null}); };
}
bus.addEventListener("companion-free", draw);
export function bindPratitelj() { draw(); }
