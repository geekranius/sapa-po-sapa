/* Pretraga cijele aplikacije (#trazi): vježbe, problemi, znanje, podaci o psu, dnevnik, šetnje, zdravlje, hrana, podsjetnici,
   prilozi, kupnja, novosti i dijelovi aplikacije, odjednom i po skupinama. Radi samo na uređaju: upit se nikamo ne šalje.
   Pravila pretrage (padeži, sinonimi, tipfeleri, datumi) su u ../search-core.js.
   Nova vrsta zapisa → dodaj je u personal(); nova stranica ili važan gumb → dodaj u APP_ITEMS(). */
import { $, esc, D, SK, CG, FG, S, list, get, dog, dogs, people, setDog, bus, local, dkey, hm, dHR, num, fmtDur, fmtKm, plural, norm, st, grp, size, stageOf, ageTxt, activeProbs } from "../core.js";
import { isEn, L, t, breedName } from "../i18n.js";
import { ic, toast, openSheet, viewMedia } from "../ui.js";
import { prep, search, marks, snippet } from "../search-core.js";
import { openSkill, openProblem, trainEvents } from "./train.js";
import { openArt, newsAll, newsEvents, ACH, REFS } from "./learn.js";
import { openWalk } from "./walk.js";
import { careEvents, VK, RK } from "./care.js";
import { openDay, openAi, MOODS } from "./journal.js";
import { rateSheet, rxSheet, openSwitch, signsTxt } from "./foods.js";
import { openVet } from "./vets.js";
import { vetText, mainVet, vetName, eur } from "../vet-core.js";
import { openCard } from "./cards.js";
import { openFear, fearText, fearState } from "./fears.js";
import { openCare, careText, careDays, everyTxt } from "./hygiene.js";
import { CHAPTERS } from "../tour.js";

/* skupine: ključ, ikona, naziv */
const CATS = [["pas", "paw", "Moj pas", "My dog"], ["trening", "train", "Trening", "Training"], ["problem", "help", "Problemi", "Problems"], ["strah", "heart", "Strahovi i fobije", "Fears and phobias"], ["njega", "drop", "Higijena i njega", "Hygiene and care"], ["zdravlje", "heart", "Zdravlje", "Health"], ["dnevnik", "cal", "Dnevnik", "Journal"], ["setnja", "walk", "Šetnje", "Walks"], ["hrana", "food", "Hrana i težina", "Food and weight"], ["podsjetnik", "bell", "Podsjetnici", "Reminders"], ["prilog", "camera", "Fotografije i dokumenti", "Photos and documents"], ["kupnja", "cart", "Kupnja", "Shopping"], ["znanje", "book", "Znanje", "Knowledge"], ["novosti", "news", "Novosti", "News"], ["app", "grid", "U aplikaciji", "In the app"]];
const CAT = Object.fromEntries(CATS.map(c => [c[0], {icon: c[1], name: L(c[2], c[3])}]));
const F = {q: "", cat: "", more: new Set()};
const SHOW = 4, PAGE = 60;

/* otvori stranicu i pokaži traženi dio */
function go(route, find) {
  location.hash = "#" + route; if (!find) return; const t0 = Date.now();
  const look = () => { const el = location.hash === "#" + route && (typeof find === "string" ? [...document.querySelectorAll(find)].find(e => e.getClientRects().length || e.closest("details:not([open])")) : find());
    if (!el) { if (Date.now() - t0 < 2000) setTimeout(look, 80); return; }
    const dt = el.closest("details"); if (dt) dt.open = true; const x = el.closest("label,.newsi") || el;
    x.scrollIntoView({block: "center"}); x.classList.add("gflash"); setTimeout(() => x.classList.remove("gflash"), 2400); };
  setTimeout(look, 120);
}
const seg = (s, sel) => { trainEvents(null, {seg: s}); go("trening", sel); };
const isoDay = x => typeof x === "string" ? x.slice(0, 10) : x ? dkey(x) : "";
const cut = (s, n = 90) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };
const join = (...a) => a.filter(Boolean).join(" · ");

/* ---------- baza znanja (ne mijenja se dok aplikacija radi, osim novosti) ---------- */
function groupSheet(g, breed) {
  const x = D.groups[g]; if (!x) return;
  openSheet(breed ? breedName(breed) : x.name, `<span class="tag">${esc(x.name)}</span><p style="margin-top:10px">${esc(x.note)}</p>${x.dangers && x.dangers.length ? `<h3>${L("Pazi na", "Watch out for")}</h3><ul>${x.dangers.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
   <h3>${L("Ključne vještine", "Key skills")}</h3><div class="list">${x.focus.filter(k => SK[k]).map(k => `<button data-skill="${k}">${ic("train")}<span>${esc(SK[k].name)}</span>${ic("next", "sp")}</button>`).join("")}</div>`);
}
function stageSheet(s) { const ul = (h, a) => a && a.length ? `<h3>${h}</h3><ul>${a.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  openSheet(s.name, `<p class="mute">${esc(s.sub)}</p>${ul(L("Na što se usmjeriti", "What to focus on"), s.focus)}${ul(L("Zdravlje", "Health"), s.health)}${ul(L("Oprez", "Take care"), s.caution)}`); }
const ext = u => window.open(u, "_blank", "noopener");
function knowledge() {
  const out = [], add = o => out.push(prep(o)), probs = {};
  D.problems.forEach(p => p.plan.forEach(id => (probs[id] ||= []).push(p.name)));
  D.skills.forEach(s => add({cat: "trening", icon: "train", title: s.name, ref: ["skill", s.id], tags: (D.skillTags[s.id] || "") + " " + (s.en || ""), sub: t(s.cat) + " " + (probs[s.id] || []).join(" "), boost: 1.1,
    body: [s.why, s.gear, ...s.levels.map(l => [l.t, ...l.s, l.c, l.h].join(" ")), ...s.tips, ...s.mistakes].join(" "),
    meta: () => { const x = st(s.id); return join(t(s.cat), x.done ? L("svladano", "mastered") : L(`razina ${x.lvl + 1}/${s.levels.length}`, `level ${x.lvl + 1}/${s.levels.length}`)); }, open: () => openSkill(s.id)}));
  D.fears.forEach(f => add({cat: "strah", icon: "heart", title: f.name, ref: ["fear", f.id], tags: f.tags + " " + f.en, sub: L("strah fobija", "fear phobia") + " " + D.fearAreas.find(a => a.id === f.area).name, boost: 1.1, body: fearText(f), meta: () => { const x = fearState(f); return x.done ? L("Svladano", "Mastered") : L("Korak po korak", "Step by step") + (x.tries ? ` · ${x.lv + 1}/${f.lv.length}` : ""); }, open: () => openFear(f.id)}));
  D.care.forEach(g => add({cat: "njega", icon: "drop", title: g.name, ref: ["care", g.id], tags: g.tags + " " + g.en, sub: L("higijena njega", "hygiene care grooming") + " " + D.careAreas.find(a => a.id === g.area).name, boost: 1.1, body: careText(g), meta: () => join(L("Korak po korak", "Step by step"), everyTxt(careDays(g))), open: () => openCare(g.id)}));
  D.programs.forEach(p => add({cat: "trening", icon: "train", title: p.name, tags: L("program plan", "programme program plan"), sub: p.sub, body: p.intro + " " + p.steps.map(id => SK[id] ? SK[id].name : "").join(", "), meta: () => join(L("Program", "Programme"), p.weeks), open: () => { trainEvents(null, {seg: "prog"}); go("trening", "#prog-" + p.id); }}));
  D.social.forEach((c, i) => c[1].forEach((x, j) => add({cat: "trening", icon: "paw", title: x, tags: "", sub: L("Socijalizacija", "Socialisation") + " " + c[0], boost: .7, meta: () => join(L("Socijalizacija", "Socialisation"), c[0]), open: () => seg("soc", `[data-soc="${i}-${j}"]`)})));
  D.enrich.forEach(e => add({cat: "trening", icon: "paw", title: e[1], tags: "", sub: L("Obogaćivanje", "Enrichment"), boost: .8, meta: () => L("Obogaćivanje", "Enrichment"), open: () => seg("obog", `[data-enr="${e[0]}"]`)}));
  D.problems.forEach(p => add({cat: "problem", icon: "help", title: p.name, ref: ["prob", p.id], tags: D.pen && D.pen[p.id] || "", sub: "", boost: 1.1, body: p.why + " " + p.steps.join(" "), meta: () => activeProbs().some(a => a.id === p.id) ? L("Aktivan plan", "Active plan") : L("Plan korak po korak", "Step-by-step plan"), open: () => openProblem(p.id)}));
  D.articles.forEach(a => add({cat: "znanje", icon: "book", title: a.title, ref: ["art", a.id], tags: a.tags, sub: t(a.cat), body: a.body.filter(l => !/^\[viz:/.test(l)).map(l => l.replace(/^(- |## )/, "")).join(" "), meta: () => join(L("Članak", "Article"), t(a.cat)), open: () => openArt(a.id)}));
  D.stages.forEach(s => add({cat: "znanje", icon: "paw", title: s.name, tags: "", sub: s.sub + " " + L("životna faza dob", "life stage age"), body: [...s.focus, ...s.health, ...s.caution].join(" "), meta: () => join(L("Životna faza", "Life stage"), s.sub), open: () => stageSheet(s)}));
  Object.entries(D.groups).forEach(([k, g]) => add({cat: "znanje", icon: "paw", title: g.name, tags: "", sub: L("skupina pasmina", "breed group"), boost: .8, body: g.note + " " + (g.dangers || []).join(" "), meta: () => L("Skupina pasmina", "Breed group"), open: () => groupSheet(k)}));
  D.breeds.forEach(b => add({cat: "znanje", icon: "paw", title: breedName(b[0]), tags: b[0], sub: L("pasmina", "breed"), boost: .8, meta: () => join(L("Pasmina", "Breed"), D.groups[b[1]] && D.groups[b[1]].name), open: () => groupSheet(b[1], b[0])}));
  D.books.forEach(b => add({cat: "znanje", icon: "book", title: b.t, tags: L("knjiga", "book"), sub: b.a || "", body: b.why, boost: .8, meta: () => join(L("Knjiga", "Book"), b.a), open: () => ext(b.url)}));
  REFS.forEach(r => add({cat: "znanje", icon: "doc", title: t(r[0]), tags: "", sub: L("izvor istraživanje", "source research"), body: t(r[1]), boost: .6, meta: () => L("Izvor", "Source"), open: () => ext(r[2])}));
  newsAll().forEach(n => add({cat: "novosti", icon: "news", title: n[2], tags: "", sub: t(n[1]), body: n[3], boost: .8, day: /^\d{4}-\d\d-\d\d$/.test(n[0]) ? n[0] : "", meta: () => join(t(n[1]), /^\d{4}-\d\d-\d\d$/.test(n[0]) ? dHR(n[0]) : n[0]), open: () => { newsEvents({ntype: "Sve"}); go("novosti", () => [...document.querySelectorAll(".newsi a")].find(a => a.href === n[5] || a.getAttribute("href") === n[5])); }}));
  return out.concat(APP_ITEMS());
}
/* dijelovi aplikacije: [stranica, selektor, ikona, hr, en, ključne riječi (oba jezika)]; uz njih i koraci vodiča */
function APP_LIST() {
  const P = [
    ["danas", "", "home", "Danas", "Today", "početna home pregled plan dana"], ["trening", "", "train", "Trening", "Training", "vježbe vještine programi exercises skills"], ["trening", "#tCats", "filter", "Vježbe po skupinama i filtri", "Exercises by category and filters", "kategorije tema vrste vježbi filtriraj oprema dob categories topics filter gear age"], ["setnja", "", "walk", "Šetnja", "Walk", "gps ruta trasa route"], ["dnevnik", "", "cal", "Dnevnik", "Journal", "kalendar bilješke raspoloženje calendar notes mood diary"],
    ["hrana", "", "food", "Hrana i težina", "Food and weight", "obroci kalorije kcal koliko hrane meals calories"], ["higijena", "", "drop", "Higijena i njega", "Hygiene and care", "njega čistoća kupanje četkanje uši zubi nokti grooming bath brushing ears teeth nails"], ["strahovi", "", "heart", "Strahovi i fobije", "Fears and phobias", "boji se panika petarde voda kupanje desenzitizacija scared panic desensitisation"], ["favoriti", "", "heart", "Favoriti", "Favourites", "omiljeno spremljeno srce najdraže favorites saved heart bookmarks"], ["trening", "#tRes .askb", "chat", "Pitaj AI o vježbi", "Ask AI about an exercise", "claude chatgpt gemini mcp pitanje question"], ["strahovi", "#fPlan", "heart", "Plan za strahove", "Fear plan", "razine napredak levels progress"], ["higijena", "#hPlan", "drop", "Plan njege", "Care plan", "koliko često raspored interval schedule how often"], ["zdravlje", "", "heart", "Zdravlje i veterinar", "Health and vet", "cijepljenje rokovi vaccination due"], ["veterinari", "", "steth", "Veterinari", "Vets", "ambulanta klinika kontakt telefon posjet pregled račun nalaz clinic contact phone visit invoice"], ["karta", "#kVet", "qr", "Pokaži veterinaru (QR kod)", "Show to the vet (QR code)", "podijeli karta poveznica ordinacija share card link practice"], ["veterinari", "#vcAdd", "plus", "Dodaj veterinara", "Add a vet", "nova ambulanta new clinic"], ["karta", "", "doc", "Karta za veterinara", "Vet card", "ispis pdf print sažetak"], ["podsjetnici", "", "bell", "Podsjetnici", "Reminders", "obavijesti alarm notifications"],
    ["problemi", "", "help", "Rješavanje problema", "Problem solving", "pomoć ponašanje behaviour help"], ["znanje", "", "book", "Znanje", "Knowledge", "članci pasmine articles breeds"], ["novosti", "", "news", "Novosti i istraživanja", "News and research", "zakon studije law studies"], ["napredak", "", "chart", "Napredak i postignuća", "Progress and achievements", "xp razina statistika bedž level stats badge"],
    ["trener", "", "chat", "AI trener", "AI trainer", "pitaj chat umjetna inteligencija ask"], ["pratitelj", "", "smile", "AI pratitelj", "AI companion", "bot pomoćnik maskota avatar izgled razgovor assistant buddy mascot look chat nomi"], ["pratitelj", "#cpWho", "paw", "Izgled pratitelja", "Companion’s look", "lik boja šešir avatar psa character colour hat"], ["mcp", "", "plug", "AI i MCP", "AI and MCP", "claude chatgpt povezivanje connect"], ["pracenje", "", "pin", "Praćenje i GPS", "Tracking and GPS", "find hub meshtastic ogrlica zona izgubio lost collar fence tag"], ["kupnja", "", "cart", "Kupnja i cijene", "Shopping and prices", "trgovina akcija popust shop sale"],
    ["kartice", "", "tag", "Moje kartice", "My cards", "kartica vjernosti klub bodovi barkod loyalty card club points"], ["kartice", "#cdAdd", "plus", "Dodaj karticu vjernosti", "Add a loyalty card", "skeniraj scan"], ["hrana", "#swNew", "sync", "Prijelaz na novu hranu", "Switch to a new food", "miješanje promjena hrane postupno transition mixing change"],
    ["kliker", "", "speaker", "Kliker", "Clicker", "klik zvuk click sound dresura clicker training"], ["kliker", "#clkNo", "speaker", "Dva klikera: DA i NE", "Two clickers: YES and NO", "znak ne krivo greška no reward marker drugi kliker"], ["kliker", "#clkLock", "lock", "Kliker na zaključanom mobitelu", "Clicker with the phone locked", "tipka glasnoća slušalice volume button headset"], ["kliker", "#clkWatch", "speaker", "Kliker na Garmin satu", "Clicker on a Garmin watch", "sat tipka instinct fenix forerunner venu watch button"], ["kliker", "#clkFullC", "grid", "Kliker preko cijelog zaslona", "Full-screen clicker", "veliki big"],
    ["mjesta", "", "map", "Mjesta za pse", "Dog places", "park za pse ograđen ograda karta lokacije plaža šetnja gužva grad pseći park dog park fenced beach map crowded busy walk"], ["mjesta", "#plAdd", "plus", "Dodaj mjesto za pse", "Add a dog place", "nova lokacija park new location"],
    ["pucnjava", "", "speaker", "Pucnjava", "Bangs and fireworks", "petarde vatromet grmljavina firecrackers"], ["igra", "", "play", "Brodske Šape (igra)", "Brod Paws (game)", "game igrica"], ["dijeljenje", "", "send", "Dijeljenje (Telegram, WhatsApp)", "Sharing (Telegram, WhatsApp)", "podijeli poruka share message"], ["izvori", "", "doc", "Izvori i znanost", "Sources and science", "istraživanja research avsab"], ["vodic", "", "help", "Vodič kroz aplikaciju", "App guide", "upute pomoć help tutorial"],
    ["postavke", "", "gear", "Postavke", "Settings", "opcije options"], ["postavke", "#langSel", "globe", "Jezik aplikacije", "App language", "hrvatski engleski croatian english jezik"], ["postavke", "#aiP", "chat", "Spoji svoj AI", "Connect your AI", "api ključ key claude chatgpt gemini grok"], ["postavke", "#editDog", "paw", "Uredi profil psa", "Edit your dog’s profile", "ime pasmina dob rođendan ciljevi name breed age goals"], ["postavke", "[data-avatar]", "camera", "Izgled i fotografija psa", "Your dog’s look and photo", "avatar slika boja picture colour"],
    ["postavke", "#exp", "dl", "Izvoz i uvoz podataka", "Export and import data", "sigurnosna kopija backup json"], ["postavke", "#wipe", "trash", "Obriši podatke s uređaja", "Delete data from the device", "brisanje reset ukloni remove"], ["postavke", "#delDog", "trash", "Obriši psa ili resetiraj napredak", "Delete a dog or reset progress", "brisanje remove"], ["postavke", "#dog2d", "paw", "Lagani 2D prikaz psa", "Light 2D dog view", "3d baterija sporo battery slow"], ["postavke", "#privCard", "lock", "Privatnost i anonimni podaci", "Privacy and anonymous data", "gdpr pristanak consent statistika"],
    ["ukucani", "", "cloud", "Ukućani i Google Drive", "Household and Google Drive", "obitelj sinkronizacija pozovi family sync invite drive"], ["ukucani", "#pAdd", "user", "Dodaj osobu", "Add a person", "ukućan član obitelj member family"], ["podsjetnici", "#calSync", "cal", "Google kalendar", "Google Calendar", "kalendar calendar sinkronizacija sync"], ["vise", "#addDog", "plus", "Dodaj psa", "Add a dog", "novi pas drugi new second"], ["vise", "[data-fbopen=bug]", "alert", "Prijavi problem ili predloži", "Report a problem or suggest", "greška bug podrška kontakt support contact feedback"],
    ["setnja", "#wManual", "walk", "Upiši ili uvezi šetnju", "Log or import a walk", "gpx tcx fit ručno manual"], ["setnja", "#gmCard", "walk", "Garmin sat", "Garmin watch", "sat watch povezivanje connect"], ["hrana", "#mealAdd", "food", "Zabilježi obrok", "Log a meal", "jelo hranjenje feeding"], ["hrana", "#wAdd", "scale", "Upiši težinu", "Log weight", "kilaža vaganje scale"], ["hrana", "#foodAdd", "food", "Dodaj hranu", "Add food", "barkod skeniraj barcode scan"], ["zdravlje", "#scanPass", "camera", "Skeniraj putovnicu", "Scan the passport", "eu putovnica fotografiraj photo"], ["zdravlje", "#docUp", "upload", "Učitaj dokument", "Add a document", "pdf nalaz račun result invoice"], ["dnevnik", "#aiRange", "chat", "AI analiza razdoblja", "AI analysis of a period", "obrasci sažetak patterns summary"]
  ].map(a => ({r: a[0], sel: a[1], icon: a[2], title: L(a[3], a[4]), tags: a[3] + " " + a[4] + " " + a[5], d: "", boost: .85}));
  /* koraci vodiča objašnjavaju pojedine dijelove; naziv koji već postoji samo dobiva opis */
  const steps = CHAPTERS.flatMap(c => c.steps.filter(s => s.sel && s.sel !== "#searchBtn").map(s => ({r: (s.sel.match(/^a\[href="#([a-z]+)"\]$/) || [, ""])[1] || s.r, sel: /^a\[href="#/.test(s.sel) ? "" : s.sel, icon: c.icon, title: L(s.t[0], s.t[1]), tags: "", d: L(s.d[0], s.d[1]), boost: .6})));
  for (const s of steps) { const same = P.find(p => p.r === s.r && p.sel === s.sel); if (same) same.d ||= s.d; else if (!P.some(p => norm(p.title) === norm(s.title))) P.push(s); }
  return P;
}
const APP_ITEMS = () => APP_LIST().map(p => prep({cat: "app", icon: p.icon, title: p.title, tags: p.tags, sub: "", body: p.d, boost: p.boost, meta: () => cut(p.d, 100), open: () => go(p.r, p.sel)}));

/* ---------- podaci kućanstva ---------- */
const eaten = x => ({all: L("pojeo sve", "ate everything"), part: L("pojeo dio", "ate some"), none: L("nije jeo", "didn’t eat"), later: L("kasnije", "later")})[x] || "";
function personal() {
  const out = [], ds = dogs(), many = ds.length > 1, cur = dog(), dn = Object.fromEntries(ds.map(d => [d.id, d.name])), ppl = Object.fromEntries(people().map(p => [p.id, p.name]));
  const add = o => { if (o.dog && !dn[o.dog]) return; const m = o.sub || "", who = many && o.dog ? dn[o.dog] : ""; o.meta ||= () => join(who, m); o.sub = m + " " + (o.dog ? dn[o.dog] : ""); o.boost ||= 1.15; out.push(prep(o)); };
  const each = (c, f) => list(c).forEach(r => { try { f(r); } catch (e) { console.error("pretraga", c, e); } });
  const mediaTxt = r => (r.media || []).map(id => { const m = get(id); return m ? (m.note || "") + " " + (m.kind === "file" ? m.name || "" : "") : ""; }).join(" ");
  for (const d of ds) {
    const w = list("weight", r => r.dog === d.id).sort((a, b) => b.at - a.at)[0], none = L("još nije upisano, dodirni za unos", "not entered yet, tap to add");
    const f = (icon, name, val, tags, open, miss) => { if (val || (miss && d.id === cur.id)) add({cat: "pas", icon, title: name + (val ? ": " + val : ""), tags, sub: val ? "" : none, dog: d.id, boost: val ? 1.3 : 1.1, meta: () => join(many ? d.name : "", val ? "" : none), open}); };
    const karta = () => go("karta", "#kEdit"), prof = () => go("postavke", "#editDog");
    add({cat: "pas", icon: "paw", title: d.name, tags: L("pas profil", "dog profile"), sub: join(breedName(d.breed), ageTxt(d), t(stageOf(d).name)), dog: d.id, boost: 1.3, meta: () => join(breedName(d.breed), ageTxt(d), stageOf(d).name), open: () => go("danas")});
    f("paw", L("Pasmina", "Breed"), breedName(d.breed), "rasa " + grp(d).name, () => groupSheet(d.group, d.breed));
    f("cal", L("Datum rođenja", "Date of birth"), d.birth ? dHR(d.birth) : "", "rođendan dob godine birthday age", prof);
    f("home", L("Kod nas od", "With us since"), d.arrived ? dHR(d.arrived) : "", "došao udomljen adopted arrived gotcha", prof);
    f("paw", L("Veličina i spol", "Size and sex"), join(size(d).name, d.sex === "f" ? L("ženka", "female") : L("mužjak", "male"), d.neut ? L("kastriran/a", "neutered") : ""), "kastracija sterilizacija neutered spayed", prof);
    f("scale", L("Težina", "Weight"), w ? num(w.kg) + " kg (" + dHR(w.at) + ")" : "", "kilaža", () => go("hrana", "#wAdd"), true);
    f("doc", L("Čip", "Microchip"), d.chip, "mikročip broj čipa number", karta, true); f("doc", L("Putovnica", "Passport"), d.passport, "eu broj number", karta, true);
    f("alert", L("Alergije i osjetljivosti", "Allergies and sensitivities"), d.allergies, "alergija ne smije jesti", karta, true); f("heart", L("Kronična stanja i terapija", "Ongoing conditions and medication"), d.conditions, "bolest dijagnoza illness diagnosis", karta);
    f("user", L("Matični veterinar", "Regular vet"), vetText(d), "telefon ambulanta phone clinic", mainVet(d) ? () => openVet(d.vetId) : () => go("veterinari", "#vcAdd"), true); f("doc", L("Osiguranje", "Insurance"), d.insurance, "polica policy", karta); f("user", L("Vlasnik / kontakt", "Owner / contact"), d.owner, "telefon phone", karta); f("paw", L("Boja", "Colour"), d.color, "dlaka coat", karta);
  }
  each("person", p => add({cat: "pas", icon: "user", title: p.name, tags: L("ukućan osoba", "household person"), sub: L("Ukućan", "Household member"), boost: .9, open: () => go("ukucani", `[data-person="${p.id}"]`)}));
  each("tracker", r => add({cat: "pas", icon: "pin", title: r.name, tags: "gps " + r.kind, sub: L("Uređaj za praćenje", "Tracking device"), dog: r.dog, open: () => go("pracenje", `[data-trk="${r.id}"]`)}));
  each("ach", r => { const a = ACH.find(x => x.id === r.aid); if (a) add({cat: "pas", icon: "star", title: a.n, tags: L("bedž", "badge"), sub: join(L("Postignuće", "Achievement"), dHR(r.at)), body: a.d, day: isoDay(r.at), dog: r.dog, boost: .7, open: () => go("napredak", `[data-achcard="${r.aid}"]`)}); });
  each("fear", r => { const f = r.r && FG[r.f]; if (f) add({cat: "strah", icon: "heart", title: f.name, tags: L("vježba zapis", "practice log"), sub: join({calm: L("Miran", "Calm"), tense: L("Napet", "Tense"), panic: L("Panika", "Panic")}[r.r], dHR(r.at), ppl[r.by]), day: isoDay(r.at), dog: r.dog, boost: .8, open: () => openFear(r.f)}); });
  each("hyg", r => { const g = CG[r.g]; if (g) add({cat: "njega", icon: "drop", title: g.name, tags: L("obavljeno njega", "done care"), sub: join(L("Obavljeno", "Done"), dHR(r.at), ppl[r.by]), day: isoDay(r.at), dog: r.dog, boost: .8, open: () => openCare(r.g)}); });
  each("vet", r => add({cat: "zdravlje", icon: "heart", title: t(r.title), tags: r.title + " " + t(VK[r.kind] || "") + " " + (VK[r.kind] || "") + " " + r.kind, sub: join(t(VK[r.kind] || ""), r.date ? dHR(r.date) : "", r.due && !r.doneNext ? L("vrijedi do ", "due ") + dHR(r.due) : ""), body: [vetName(r), r.why, r.dx, r.done, r.advice, r.product, r.batch, r.notes, r.cost ? eur(r.cost) : "", mediaTxt(r)].filter(Boolean).join(" · "), day: r.date || "", dog: r.dog, boost: 1.25, open: () => careEvents(null, {vet: r.id})}));
  each("vetc", v => add({cat: "zdravlje", icon: "steth", title: v.name, tags: L("veterinar ambulanta kontakt", "vet clinic contact") + " " + (v.people || ""), sub: join(v.people || L("Veterinar", "Vet"), v.phone), body: [v.addr, v.phone24, v.email, v.web, v.hours, v.note].filter(Boolean).join(" · "), boost: 1.25, open: () => openVet(v.id)}));
  each("mood", r => { const m = MOODS[r.mood - 1], tg = (r.tags || []).map(x => t(x)), nt = cut(r.note, 80); add({cat: "dnevnik", icon: "smile", title: nt || tg.join(", ") || (m ? L("Stanje: ", "Mood: ") + t(m[1]) : L("Bilješka", "Note")), tags: tg.join(" ") + " " + (r.tags || []).join(" "), sub: join(dHR(r.day), m && t(m[1]), nt ? tg.join(", ") : ""), body: (r.note || "") + " " + mediaTxt(r), day: r.day, dog: r.dog, open: () => openDay(r.day)}); });
  each("ai", r => add({cat: "dnevnik", icon: "chat", title: L("AI analiza", "AI analysis"), tags: "", sub: dHR(r.from) + " – " + dHR(r.to), body: r.text, day: isoDay(r.at), dog: r.dog, boost: .9, open: () => openAi(r.id)}));
  each("ses", r => { const s = SK[r.sk]; if (s) add({cat: "dnevnik", icon: "train", title: s.name + " " + r.ok + "/" + r.n, tags: "", sub: join(L("Odrađen trening", "Training done"), dHR(r.at), ppl[r.person || r.by]), day: isoDay(r.at), dog: r.dog, boost: .6, open: () => openDay(isoDay(r.at))}); });
  each("act", r => { const e = D.enrich.find(x => x[0] === r.t); if (e) add({cat: "dnevnik", icon: "paw", title: e[1], tags: "", sub: join(L("Obogaćivanje", "Enrichment"), dHR(r.at)), day: isoDay(r.at), dog: r.dog, boost: .5, open: () => openDay(isoDay(r.at))}); });
  each("bang", r => add({cat: "dnevnik", icon: "speaker", title: L("Pucnjava", "Bangs"), tags: "petarde vatromet fireworks", sub: join(dHR(r.start), hm(r.start)), day: isoDay(r.start), dog: r.dog, boost: .8, open: () => go("pucnjava", "#bgList")}));
  each("walk", r => add({cat: "setnja", icon: "walk", title: L("Šetnja ", "Walk ") + dHR(r.start), tags: L("šetnja", "walk"), sub: join(hm(r.start), fmtDur(r.dur || 0), fmtKm(r.dist || 0), ppl[r.by], (r.trainings || []).map(x => SK[x.sk] ? SK[x.sk].name : "").filter(Boolean).join(", ")), body: (r.note || "") + " " + mediaTxt(r), day: isoDay(r.start), dog: r.dog, boost: 1, open: () => openWalk(r.id)}));
  each("food", r => add({cat: "hrana", icon: "food", title: join(r.brand, r.name), tags: L("hrana", "food"), sub: join(t({dry: "Suha", wet: "Mokra", raw: "Sirova", treat: "Poslastica", home: "Domaća"}[r.type] || ""), r.kcal ? r.kcal + " kcal/100 g" : ""), body: r.note || "", open: () => careEvents(null, {food: r.id})}));
  each("foodrev", r => { const f = get(r.food); if (f) add({cat: "hrana", icon: "star", title: L("Ocjena hrane: ", "Food rating: ") + f.name, tags: "ocjena rating review", sub: r.like ? r.like + "/5" : "", body: r.note || "", day: isoDay(r.at), dog: r.dog, boost: .9, open: () => rateSheet(r.food)}); });
  each("foodrx", r => { const f = get(r.food); if (f) add({cat: "hrana", icon: "heart", title: L("Podnošenje hrane: ", "Food tolerance: ") + f.name, tags: "nuspojave podnosi reaction side effects", sub: join(dHR(r.date), signsTxt(r)), body: r.note || "", day: r.date, dog: r.dog, open: () => rxSheet(r.food, get(r.id))}); });
  each("foodsw", r => { const f = get(r.to); if (f) add({cat: "hrana", icon: "sync", title: L("Prijelaz na hranu: ", "Switch to food: ") + f.name, tags: "miješanje transition", sub: dHR(r.steps[0].date), day: r.steps[0].date, dog: r.dog, boost: .8, open: () => openSwitch(r.id)}); });
  each("card", r => add({cat: "kupnja", icon: "tag", title: r.name, tags: L("kartica vjernosti", "loyalty card"), sub: L("Kartica vjernosti", "Loyalty card"), body: r.note || "", open: () => openCard(r.id)}));
  each("meal", r => { const f = get(r.food); add({cat: "hrana", icon: "food", title: f ? f.name : L("Obrok", "Meal"), tags: L("obrok", "meal"), sub: join(dHR(r.at), hm(r.at), r.given ? r.given + " g" : "", eaten(r.eaten)), body: (r.note || "") + " " + mediaTxt(r), day: isoDay(r.at), dog: r.dog, boost: .6, open: () => careEvents(null, {meal: r.id})}); });
  each("weight", r => add({cat: "hrana", icon: "scale", title: L("Težina: ", "Weight: ") + num(r.kg) + " kg", tags: "kilaža vaganje", sub: dHR(r.at), day: isoDay(r.at), dog: r.dog, boost: .7, open: () => go("hrana", "#wAdd")}));
  each("rem", r => { if (r.date && r.date < dkey(Date.now())) return; add({cat: "podsjetnik", icon: "bell", title: t(r.title), tags: r.title + " " + t(RK[r.kind] || "") + " " + r.kind, sub: join(t(RK[r.kind] || ""), r.date ? dHR(r.date) : r.days && r.days.length && r.days.length < 7 ? L("određenim danima", "on set days") : L("svaki dan", "every day"), r.time, r.active === false ? L("isključeno", "off") : ""), body: t(r.note || ""), day: r.date || "", dog: r.dog, boost: 1, open: () => careEvents(null, {rem: r.id})}); });
  each("media", r => { if (r.purpose === "food") return; const k = {img: L("Fotografija", "Photo"), vid: L("Video", "Video"), yt: "YouTube", file: L("Dokument", "Document")}[r.kind] || ""; add({cat: "prilog", icon: r.kind === "file" ? "doc" : r.kind === "yt" ? "yt" : "camera", title: cut(r.note, 80) || (r.kind === "file" && r.name) || k, tags: k, sub: join(k, dHR(r.at)), body: r.name || "", day: isoDay(r.at), dog: r.dog, boost: .9, open: () => viewMedia(r.id)}); });
  each("pwatch", r => add({cat: "kupnja", icon: "cart", title: r.name || r.host, tags: L("cijena proizvod", "price product"), sub: (get(r.shop) || {}).name || r.host || "", open: () => go("kupnja", `[data-pw="${r.id}"]`)}));
  each("shop", r => add({cat: "kupnja", icon: "globe", title: r.name || r.host, tags: L("trgovina", "shop"), sub: r.host || "", open: () => go("kupnja", `[data-shop="${r.id}"]`)}));
  return out;
}
let K = null, kn = -1, P = null, pk = "";
const stale = () => { P = null; }; bus.addEventListener("change", stale); bus.addEventListener("saved", stale);
function items() {
  const n = newsAll().length; if (!K || kn !== n) { K = knowledge(); kn = n; }
  const key = S.dogId + dkey(Date.now()); if (!P || pk !== key) { P = personal(); pk = key; }
  return P.concat(K);
}

/* ---------- prikaz ---------- */
let shown = [];
const hl = (s, ts) => marks(s, ts).map(([x, on]) => on ? `<mark>${esc(x)}</mark>` : esc(x)).join("");
function row(it, ts) {
  const i = shown.push(it) - 1, sn = it.body && ts.length ? snippet(it.body, ts) : "", meta = it.cat === "app" && sn ? "" : it.meta(), dup = sn && (it.title.includes(sn.replace(/^… | …$/g, "").slice(0, 40)) || meta.includes(sn.slice(0, 40)));
  return `<button data-gi="${i}">${ic(it.icon)}<span><b>${hl(it.title, ts)}</b>${meta ? `<br><span class="small mute">${hl(meta, ts)}</span>` : ""}${sn && !dup ? `<span class="small mute gsn">${hl(sn, ts)}</span>` : ""}</span>${ic("next", "sp")}</button>`;
}
const recents = () => local.get("gsearch", []);
const count = n => `${n} ${isEn ? (n === 1 ? "result" : "results") : plural(n, "rezultat", "rezultata", "rezultata")}`;
function emptyHTML() {
  const d = dog(), ex = L(["vuče na povodcu", "čip", "cijepljenje", "prošli tjedan", "petarde", "nokti", "alergije"], ["pulls on the lead", "microchip", "vaccination", "last week", "fireworks", "nails", "allergies"]), rc = recents();
  const chips = a => `<div class="chips">${a.map(x => `<button class="chip" data-gq="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
  return `${rc.length ? `<div class="row" style="margin:18px 0 8px"><h2 style="font-size:20px">${L("Nedavno", "Recent")}</h2><button class="linkbtn sp" data-gclr="1">${L("Obriši", "Clear")}</button></div>${chips(rc)}` : ""}
   <h2 style="font-size:20px;margin:18px 0 8px">${L("Probaj", "Try")}</h2>${chips(ex)}
   <p class="small mute" style="margin-top:18px">${L(`Traži kroz vježbe, probleme, članke, novosti, postavke i sve što je zapisano o psu ${esc(d.name)}. Možeš upisati i datum, npr. „jučer” ili „12. 3.”. Pretraga radi na tvom uređaju i ništa se ne šalje.`, `Searches training, problems, articles, news, settings and everything recorded about ${esc(d.name)}. You can also type a date, e.g. “yesterday” or “12 March”. The search runs on your device and nothing is sent.`)}</p>`;
}
function askRow(q) { return `<div class="card w" style="margin-top:22px"><div class="row wrapr"><span style="flex:1;min-width:200px">${L("Nisi našao/la što trebaš?", "Didn’t find what you need?")}</span><button class="btn ghost sm" data-gask="1">${ic("chat")}${L("Pitaj AI trenera", "Ask the AI trainer")}</button></div></div>`; }
export function resultsHTML() {
  shown = []; const q = F.q.trim(); if (q.length < 2) return emptyHTML();
  const {hits, date, fixed, ts} = search(items(), q), by = new Map(); hits.forEach(h => by.has(h.it.cat) ? by.get(h.it.cat).push(h) : by.set(h.it.cat, [h]));
  if (F.cat && !by.has(F.cat)) F.cat = "";
  const span = date ? (date.from === date.to ? dHR(date.from) : dHR(date.from) + " – " + dHR(date.to)) : "";
  const info = [span ? `${ic("cal")}<span>${esc(span)}</span>` : "", fixed.length ? `${ic("search")}<span>${L("Traženo i kao: ", "Also searched for: ")}<b>${esc(fixed.join(", "))}</b></span>` : ""].filter(Boolean).map(x => `<p class="row small" style="gap:8px;margin:0 0 8px">${x}</p>`).join("");
  if (!hits.length) return `${info}<div class="card" style="text-align:center;padding:26px"><h3>${L("Nema rezultata", "No results")}</h3><p class="mute">${date ? L("Za to razdoblje nema takvih zapisa.", "There are no such entries for that period.") : L("Probaj kraću ili drugu riječ.", "Try a shorter or different word.")}</p></div>${askRow(q)}`;
  const cats = [...by.keys()];   // redom najboljeg pogotka
  const chips = `<div class="chips catrow" role="group" aria-label="${L("Skupine rezultata", "Result groups")}"><button class="chip" data-gcat="" aria-pressed="${!F.cat}">${L("Sve", "All")} ${hits.length}</button>${cats.map(c => `<button class="chip" data-gcat="${c}" aria-pressed="${F.cat === c}">${esc(CAT[c].name)} ${by.get(c).length}</button>`).join("")}</div>`;
  const secs = (F.cat ? [F.cat] : cats).map(c => { const ls = by.get(c), n = F.cat ? (F.more.has(c) ? ls.length : PAGE) : F.more.has(c) ? PAGE : ls.length === SHOW + 1 ? SHOW + 1 : SHOW, left = ls.length - n;
    return `<section class="gsec" data-gsec="${c}"><h2>${ic(CAT[c].icon)}${esc(CAT[c].name)} <span class="small mute">${ls.length}</span></h2><div class="list">${ls.slice(0, n).map(h => row(h.it, ts)).join("")}${left > 0 ? `<button class="gmore" data-gmore="${c}">${ic("plus")}<span>${L(`Prikaži još ${left}`, `Show ${left} more`)}</span></button>` : ""}</div></section>`; }).join("");
  return `${info}${chips}<p class="sr" role="status">${count(hits.length)}</p>${secs}${askRow(q)}`;
}
export function vTrazi() {
  return `<section class="sec"><div class="wrap" style="max-width:900px"><h1>${L("Traži", "Search")}</h1>
   <div class="search gsearch">${ic("search")}<input id="gq" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${L("Vježba, bilješka, čip, datum…", "Exercise, note, microchip, date…")}" value="${esc(F.q)}" aria-label="${L("Traži u cijeloj aplikaciji", "Search the whole app")}"><button class="iconbtn" data-gx="1" aria-label="${L("Obriši upit", "Clear search")}" ${F.q ? "" : "hidden"}>${ic("x")}</button></div>
   <div id="gRes">${resultsHTML()}</div></div></section>`;
}
const draw = () => { const el = $("#gRes"); if (!el) return; el.innerHTML = resultsHTML(); const x = $("[data-gx]"); if (x) x.hidden = !F.q; };
let deb = null;
export function setGQ(v) { F.q = v; F.cat = ""; F.more.clear(); clearTimeout(deb); deb = setTimeout(draw, 90); }
const put = v => { clearTimeout(deb); F.q = v; F.cat = ""; F.more.clear(); $("#gq").value = v; draw(); };
const remember = () => { const q = F.q.trim(); if (q.length > 1) local.set("gsearch", [q, ...recents().filter(x => norm(x) !== norm(q))].slice(0, 6)); };
let wantFocus = false;
export function bindTrazi() {
  const inp = $("#gq"); if (wantFocus) { wantFocus = false; inp.focus({preventScroll: true}); inp.select(); }
  inp.onkeydown = e => { if (e.key === "Enter") { clearTimeout(deb); draw(); remember(); inp.blur(); } };   // na mobitelu zatvara tipkovnicu
  inp.closest(".wrap").onclick = e => {
    const b = e.target.closest("[data-gi],[data-gq],[data-gcat],[data-gmore],[data-gclr],[data-gask],[data-gx]"); if (!b) return; const ds = b.dataset;
    if (ds.gi) { const it = shown[+ds.gi]; if (!it) return; remember(); if (it.dog && it.dog !== S.dogId) { setDog(it.dog); toast("paw", L("Odabran pas: ", "Selected dog: ") + dog().name); } it.open(); }
    else if (ds.gq) { put(ds.gq); }
    else if (ds.gcat !== undefined) { F.cat = ds.gcat; F.more.clear(); draw(); const c = $(`[data-gcat="${F.cat}"]`); if (c) { c.focus({preventScroll: true}); c.scrollIntoView({block: "nearest", inline: "center"}); } }
    else if (ds.gmore) { F.more.add(ds.gmore); draw(); }
    else if (ds.gclr) { local.set("gsearch", []); draw(); }
    else if (ds.gx) { put(""); inp.focus(); }
    else if (ds.gask) { window.APP.ask = F.q.trim(); go("trener", "#chatIn"); }
  };
}
/* povećalo u zaglavlju, polje na Danas, Ctrl+K; crta se odmah (u istom dodiru) da se na mobitelu otvori tipkovnica */
export function openSearch(q) {
  if (q) { F.q = q; F.cat = ""; F.more.clear(); }
  wantFocus = true;
  if (location.hash === "#trazi") { const i = $("#gq"); if (q && i) put(q); if (i) { wantFocus = false; i.focus(); i.select(); } window.scrollTo(0, 0); return; }
  history.pushState(null, "", "#trazi"); window.APP.render(); window.scrollTo(0, 0);
}
/* za pratitelja (companion.js): isti popis i ista pravila, bez prikaza */
export const findAll = q => search(items(), q).hits;
/* za test: svaka stranica i selektor iz popisa dijelova aplikacije moraju postojati */
export const appTargets = () => APP_LIST().map(p => [p.r, p.sel, p.title]);
