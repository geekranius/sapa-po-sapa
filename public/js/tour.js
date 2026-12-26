/* Vodič kroz aplikaciju: poglavlja s koracima koji istaknu dio zaslona i objasne čemu služi.
   - Uvijek se može preskočiti (✕ ili Esc), nastaviti gdje je stao, ponoviti cijeli ili samo jedno poglavlje.
   - Nalazi se: kartica na Danas (dok ga korisnik ne pogleda ili preskoči), gumb „?” u zaglavlju (vodič za ovu stranicu,
     cijeli vodič, sva poglavlja) i Više → Vodič kroz aplikaciju (#vodic).
   - Napredak (pregledana poglavlja, zadnji korak) je samo na ovom uređaju. */
import { $, esc, local } from "./core.js";
import { L } from "./i18n.js";
import { ic, closeSheet, openSheet } from "./ui.js";

const S = (r, sel, hr, en, dhr, den) => ({r, sel, t: [hr, en], d: [dhr, den]});
export const CHAPTERS = [
  {id: "start", icon: "home", r: "danas", t: ["Prvi koraci", "First steps"], d: ["Kako se snaći u aplikaciji", "Finding your way around"], steps: [
    S("danas", null, "Dobro došao/la u vodič", "Welcome to the guide", "Za par minuta pokazat ćemo ti najvažnije dijelove aplikacije. Vodič možeš preskočiti kad god želiš (✕ gore desno) i vratiti mu se poslije: gumb ? u zaglavlju ili Više → Vodič kroz aplikaciju.", "In a few minutes we’ll show you the most important parts of the app. You can skip the guide at any time (✕ top right) and come back later: the ? button in the header or More → App guide."),
    S("danas", "#nav", "Glavni izbornik", "Main menu", "Dolje su glavni dijelovi: Danas, Trening, Šetnja, Mapa, Dnevnik, Favoriti i Više. Iz bilo kojeg dijela vratiš se ovdje.", "At the bottom are the main sections: Today, Training, Walk, Map, Journal, Favourites and More. You can come back here from anywhere."),
    S("danas", ".quick", "Brzi prečaci", "Shortcuts", "Najčešće radnje na jedan dodir: kreni u šetnju, treniraj ili pogledaj zdravlje psa.", "The most common actions in one tap: start a walk, train or check your dog’s health."),
    S("danas", 'a[href="#podsjetnici"]', "Plan za danas", "Today’s plan", "Ovdje su današnje obaveze: šetnje, obroci, lijekovi i podsjetnici. Kad nešto obaviš, označi to.", "Here is today’s plan: walks, meals, medication and reminders. Mark things as done when you’ve done them."),
    S("danas", "#dogChip", "Tvoj pas", "Your dog", "Dodirni da promijeniš psa ako ih imaš više, ili da dodaš novog.", "Tap to switch dogs if you have more than one, or to add a new one."),
    S("danas", "#searchBtn", "Pretraga svega", "Search everything", "Povećalo traži kroz cijelu aplikaciju odjednom: vježbe, članke, dnevnik, šetnje, zdravlje i podatke o psu. Piši svojim riječima, npr. „vuče na povodcu”, „čip” ili „prošli tjedan”.", "The magnifying glass searches the whole app at once: training, articles, journal, walks, health and your dog’s details. Use your own words, e.g. “pulls on the lead”, “microchip” or “last week”."),
    S("danas", "#helpBtn", "Pomoć je uvijek ovdje", "Help is always here", "Gumb ? otvara vodič za stranicu na kojoj jesi, cijeli vodič i prijavu problema ili prijedloga.", "The ? button opens the guide for the page you’re on, the whole guide, and the form to report a problem or suggest something.")]},
  {id: "train", icon: "train", r: "trening", t: ["Trening", "Training"], d: ["Vještine, sesije i napredak", "Skills, sessions and progress"], steps: [
    S("trening", "#tPick", "Što vježbati sada?", "What to practise now?", "Aplikacija prema dobi, ciljevima i napretku predlaže jednu vježbu i kaže zašto. Reci jeste li kod kuće ili vani, ili dodirni „Druga”.", "Based on age, goals and progress, the app suggests one exercise and says why. Tell it whether you’re at home or outdoors, or tap “Another”."),
    S("trening", "#tCats", "Skupine vježbi", "Exercise categories", "Vježbe su složene po temi: kliker, temelji, šetnja, njega, trikovi i druge. Dodirni skupinu za sve njezine vježbe, od lakših prema težima. Ista vježba može biti u više skupina.", "Exercises are grouped by topic: clicker, foundations, walks, care, tricks and more. Tap a category to see all its exercises, from easier to harder. The same exercise can be in more than one category."),
    S("trening", ".tsearch", "Pretraga i filtri", "Search and filters", "Upiši svojim riječima što želiš, npr. „laje na zvono” ili „nokti”. Gumb „Filtri” sužava popis: gdje, težina, napredak, tempo, oprema, dob psa i cilj ili problem.", "Type what you want in your own words, e.g. “barks at the doorbell” or “nails”. The “Filters” button narrows the list: where, difficulty, progress, pace, equipment, your dog’s age and a goal or problem."),
    S("trening", "#clkOpen", "Kliker", "Clicker", "Kliker u aplikaciji: pomičeš ga i povećavaš, biraš zvuk i glasnoću, a radi i kad je mobitel zaključan. Uz njega idu i posebne vježbe.", "A clicker in the app: move it, resize it, choose the sound and volume, and use it even with the phone locked. It comes with its own exercises."),
    S("trening", "[data-skill]", "Vještine", "Skills", "Vještine su poredane od osnova prema težima. „Fokus” su one koje sada vježbate. Dodirni vještinu za upute korak po korak i 3D prikaz koji možeš okretati prstom.", "Skills go from the basics to harder ones. “Focus” marks the ones you’re working on now. Tap a skill for step-by-step instructions and a 3D view you can turn with your finger."),
    S("trening", null, "Sesija treninga", "A training session", "U vještini dodirni „Vodi me korak po korak”: dobivaš jednu po jednu uputu (može i naglas), bilježiš uspjehe i promašaje, a aplikacija predlaže kad podići razinu ili olakšati. Kratko i često (3–5 minuta) daje najbolje rezultate. Samo nagrađivanje, bez kažnjavanja.", "In a skill, tap “Guide me step by step”: you get one instruction at a time (aloud if you like), log successes and misses, and the app suggests when to make it harder or easier. Short and often (3–5 minutes) works best. Rewards only, no punishment."),
    S("danas", "[data-skill]", "Fokus tjedna", "Focus of the week", "Na Danas uvijek vidiš vještine na kojima ovaj tjedan radite, pa ih brzo pokreneš.", "On Today you always see the skills you’re working on this week, so you can start them quickly.")]},
  {id: "favs", icon: "heart", r: "favoriti", t: ["Favoriti", "Favourites"], d: ["Spremi vježbe i vodiče", "Save exercises and guides"], steps: [
    S("trening", "#tRes .favb", "Dodaj u favorite", "Add to favourites", "Dodirni srce na vježbi, programu, vodiču za strah ili njegu, problemu ili članku. Srce je i gore desno kad ih otvoriš. Gumb AI uz njega otvara tvoj AI s već upisanim pitanjem o tome.", "Tap the heart on an exercise, programme, fear or care guide, problem or article. The heart is also at the top right once you open one. The AI button next to it opens your AI with a question about it already typed in."),
    S("favoriti", '#nav a[href="#favoriti"]', "Sve na jednom mjestu", "All in one place", "Ovdje su svi tvoji favoriti, složeni po vrsti. Ponovni dodir na srce miče ih s popisa.", "All your favourites are here, grouped by type. Tap the heart again to remove one.")]},
  {id: "walk", icon: "walk", r: "setnja", t: ["Šetnja", "Walk"], d: ["GPS, vježbe u šetnji i uvoz sa sata", "GPS, training on walks and importing from a watch"], steps: [
    S("setnja", "#wStart", "Kreni u šetnju", "Start a walk", "GPS bilježi trasu, trajanje i udaljenost. Tijekom šetnje aplikacija predlaže kratke vježbe, a možeš dodati fotografije i video.", "GPS records the route, time and distance. During the walk the app suggests short exercises, and you can add photos and videos."),
    S("setnja", "#wManual", "Upiši ili uvezi", "Log or import", "Šetnju bez GPS-a upiši ručno, a aktivnost sa sata uvezi kao GPX, TCX ili FIT datoteku.", "Log a walk without GPS by hand, or import an activity from a watch as a GPX, TCX or FIT file."),
    S("setnja", "#gmCard", "Garmin sat", "Garmin watch", "Poveži Garmin jednom i šetnje snimljene na satu same stižu u aplikaciju, s trasom.", "Connect Garmin once and walks recorded on the watch arrive on their own, with the route.")]},
  {id: "journal", icon: "cal", r: "dnevnik", t: ["Dnevnik", "Journal"], d: ["Sve po danima i AI analiza", "Everything by day and AI analysis"], steps: [
    S("dnevnik", "#calNext", "Kalendar", "Calendar", "Dnevnik skuplja sve po danima: treninge, šetnje, obroke, zdravlje i bilješke. Dodirni dan za detalje i novu bilješku.", "The journal collects everything by day: training, walks, meals, health and notes. Tap a day for details and a new note."),
    S("dnevnik", "#aiRange", "AI analiza", "AI analysis", "Odaberi razdoblje i AI ti sažme napredak, obrasce ponašanja i prijedloge.", "Pick a period and the AI summarises progress, behaviour patterns and suggestions.")]},
  {id: "health", icon: "heart", r: "zdravlje", t: ["Zdravlje", "Health"], d: ["Putovnica, cijepljenja i dokumenti", "Passport, vaccinations and documents"], steps: [
    S("zdravlje", "#scanPass", "EU putovnica", "EU pet passport", "Fotografiraj stranice putovnice i AI očita cijepljenja i antiparazitike. Prije spremanja provjeri datume: aplikacija označi sumnjive i ponudi ispravak.", "Photograph the passport pages and the AI reads vaccinations and parasite treatments. Check the dates before saving: the app marks doubtful ones and offers a fix."),
    S("zdravlje", "#docUp", "Dokumenti", "Documents", "Nalazi, recepti i računi: AI ih sažme i predloži podsjetnike za lijekove i kontrole.", "Test results, prescriptions and receipts: the AI summarises them and suggests reminders for medication and check-ups."),
    S("zdravlje", 'a[href="#karta"]', "Karta za veterinara", "Vet card", "Sažetak zdravlja na jednoj stranici. Ispiši ga ili dodirni „Pokaži veterinaru”: veterinar skenira QR kod i 24 sata vidi kartu u svom pregledniku.", "A one-page health summary. Print it, or tap “Show to the vet”: the vet scans a QR code and sees the card in their browser for 24 hours."),
    S("veterinari", "#vcAdd", "Veterinari", "Vets", "Spremi svoje veterinare, dogovorene termine i svaki posjet: što je bilo, što je rađeno, nalaz i račun.", "Save your vets, appointments and every visit: what was wrong, what was done, the result and the invoice.")]},
  {id: "hygiene", icon: "drop", r: "higijena", t: ["Higijena i njega", "Hygiene and care"], d: ["Uši, zubi, nokti, dlaka i krpelji", "Ears, teeth, nails, coat and ticks"], steps: [
    S("higijena", ".hmap", "Karta tijela", "Body map", "Dodirni dio tijela na svom psu i otvori vodič: 3D koraci, crtež izbliza, videi i kada zvati veterinara.", "Tap a body part on your own dog to open a guide: 3D steps, a close-up drawing, videos and when to call the vet."),
    S("higijena", "#hPlan", "Plan njege", "Care plan", "Koliko često što raditi, prema vrsti dlake. Dodirni „Obavljeno” i vidiš kad je idući put, a po želji uključi i podsjetnik.", "How often to do what, based on coat type. Tap “Done” to see when it’s next due, and turn on a reminder if you like.")]},
  {id: "fears", icon: "heart", r: "strahovi", t: ["Strahovi i fobije", "Fears and phobias"], d: ["Petarde, voda, usisavač, samoća", "Fireworks, water, vacuum, being alone"], steps: [
    S("strahovi", "#fNow", "Prva pomoć", "First aid", "Kad se pas upravo boji, ovdje je što učiniti odmah, korak po korak.", "When your dog is scared right now, this is what to do, step by step."),
    S("strahovi", "#fPlan", "Plan po razinama", "Level by level", "Otvori strah, vježbaj razinu i zabilježi je li pas bio miran, napet ili u panici. Aplikacija ti kaže kad ići dalje, a kad natrag.", "Open a fear, practise a level and log whether your dog was calm, tense or panicking. The app tells you when to move on and when to go back.")]},
  {id: "food", icon: "food", r: "hrana", t: ["Hrana i težina", "Food and weight"], d: ["Obroci, hrana i koliko dati", "Meals, food and how much to give"], steps: [
    S("hrana", "#mealAdd", "Obroci", "Meals", "Upiši obrok jednim dodirom ili postavi raspored obroka s podsjetnicima.", "Log a meal in one tap or set a meal schedule with reminders."),
    S("hrana", "#foodAdd", "Tvoja hrana", "Your food", "Dodaj hranu pretragom, skeniranjem barkoda ili ručno. Aplikacija računa koliko dnevno dati. Dodirni hranu da je ocijeniš i zabilježiš kako je pas podnosi.", "Add food by searching, scanning the barcode or by hand. The app works out how much to give per day. Tap a food to rate it and note how your dog tolerates it."),
    S("hrana", "#swNew", "Nova hrana, postupno", "New food, gradually", "Kad mijenjaš hranu, napravi plan miješanja: podsjetit ćemo te na svaki korak i pitati kako je pas podnosi.", "When you change food, make a mixing plan: we’ll remind you of each step and ask how your dog is getting on."),
    S("hrana", "#wAdd", "Težina", "Weight", "Redovito upisuj težinu: vidiš krivulju i je li pas u dobroj kondiciji.", "Log the weight regularly: you’ll see the curve and whether your dog is in good shape.")]},
  {id: "reminders", icon: "bell", r: "podsjetnici", t: ["Podsjetnici", "Reminders"], d: ["Obavijesti i Google kalendar", "Notifications and Google Calendar"], steps: [
    S("podsjetnici", "#remAdd", "Novi podsjetnik", "New reminder", "Lijekovi, ampule protiv buha, cijepljenja, šišanje: postavi jednom ili da se ponavlja.", "Medication, flea treatments, vaccinations, grooming: set it once or make it repeat."),
    S("podsjetnici", "#notifOn, #calSync", "Obavijesti", "Notifications", "Uključi obavijesti da te mobitel podsjeti, ili pošalji podsjetnike u Google kalendar.", "Turn on notifications so your phone reminds you, or send reminders to Google Calendar.")]},
  {id: "household", icon: "user", r: "ukucani", t: ["Ukućani i Google Drive", "Household and Google Drive"], d: ["Podaci na tvom Driveu, zajedno s ukućanima", "Data on your Drive, shared with your household"], steps: [
    S("ukucani", "#gIn", "Prijava Googleom", "Sign in with Google", "Podaci se spremaju na tvoj uređaj i u tvoj Google Drive, nikad kod nas. Prijava je potrebna samo za sinkronizaciju i dijeljenje s ukućanima.", "Your data is stored on your device and in your own Google Drive, never with us. Signing in is only needed to sync and share with your household."),
    S("ukucani", "#hNew", "Kućanstvo", "Household", "Napravi kućanstvo ili se pridruži postojećem: svi ukućani vide istog psa i treninge.", "Create a household or join an existing one: everyone in the household sees the same dog and training.")]},
  {id: "ai", icon: "chat", r: "trener", t: ["AI trener", "AI trainer"], d: ["Pitaj bilo što o svom psu", "Ask anything about your dog"], steps: [
    S("trener", "#chatIn", "Pitaj trenera", "Ask the trainer", "AI trener zna podatke o tvom psu i savjetuje samo humane metode. Može i upisati podsjetnike ili bilješke, a ti ih potvrdiš.", "The AI trainer knows your dog’s data and only recommends humane methods. It can also add reminders or notes, which you confirm."),
    S("pratitelj", "#cpWho", "Tvoj pratitelj", "Your companion", "Mali pomoćnik koji je uvijek pri ruci: dodirni ga i pitaj. Ovdje mu biraš lik, boje i ime, a može izgledati i kao tvoj pas.", "A little helper that’s always at hand: tap it and ask. Here you choose its character, colours and name, and it can even look like your dog."),
    S("postavke", "#aiP", "Tvoj AI", "Your AI", "Spoji vlastiti AI (Claude, ChatGPT, Gemini…): ključ ostaje samo na tvom uređaju.", "Connect your own AI (Claude, ChatGPT, Gemini…): the key stays only on your device.")]},
  {id: "more", icon: "grid", r: "vise", t: ["Više", "More"], d: ["Problemi, znanje, praćenje i dijeljenje", "Problems, knowledge, tracking and sharing"], steps: [
    S("vise", 'a[href="#problemi"]', "Rješavanje problema", "Problem solving", "Vuče na povodcu, laje, skače na ljude? Plan korak po korak i kada potražiti stručnjaka.", "Pulling on the lead, barking, jumping up? A step-by-step plan and when to see a professional."),
    S("vise", 'a[href="#znanje"]', "Znanje", "Knowledge", "Članci o ponašanju, opremi i razvojnim fazama, s izvorima.", "Articles on behaviour, gear and life stages, with sources."),
    S("vise", 'a[href="#pracenje"]', "Praćenje", "Tracking", "Find Hub, GPS i Meshtastic oznake: gdje je pas i što ako se izgubi.", "Find Hub, GPS and Meshtastic tags: where your dog is and what to do if it gets lost."),
    S("vise", 'a[href="#kupnja"]', "Kupnja i cijene", "Shopping and prices", "Dodaj svoje trgovine i proizvode (npr. hranu): javimo ti kad cijena padne, kad je akcija ili se proizvod vrati na zalihu.", "Add your own shops and products (e.g. food): we’ll tell you when the price drops, there’s a sale or the product is back in stock."),
    S("vise", 'a[href="#kartice"]', "Moje kartice", "My cards", "Skeniraj kartice vjernosti trgovina i pokaži ih na blagajni s mobitela.", "Scan your shop loyalty cards and show them at the till from your phone."),
    S("mjesta", "#plMap", "Mjesta za pse", "Dog places", "Karta parkova za pse, šetnji i plaža. Odaberi koliko gužve odgovara tvom psu i dodaj mjesto koje nedostaje.", "A map of dog parks, walks and beaches. Choose how busy a place suits your dog and add any that are missing."),
    S("vise", 'a[href="#pucnjava"]', "Pucnjava", "Bangs and fireworks", "Petarde i vatromet: otvori kartu dojava i zabilježi kad čuješ pucanje.", "Firecrackers and fireworks: open the map of reports and note when you hear bangs."),
    S("vise", 'a[href="#napredak"]', "Napredak", "Progress", "Postignuća i napredak po vještinama; podijeli ga s prijateljima.", "Achievements and progress by skill; share it with friends."),
    S("vise", 'a[href="#vodic"]', "Vodič je uvijek ovdje", "The guide is always here", "Ovdje ponoviš cijeli vodič ili samo poglavlje koje ti nije jasno. Sretno s treningom!", "Here you can replay the whole guide or just the chapter that wasn’t clear. Happy training!")]}
];
const ROUTE_CH = {favoriti: "favs", kartice: "more", danas: "start", trazi: "start", trening: "train", setnja: "walk", dnevnik: "journal", zdravlje: "health", karta: "health", veterinari: "health", hrana: "food", podsjetnici: "reminders", ukucani: "household", trener: "ai", pratitelj: "ai", postavke: "ai", mcp: "ai", vise: "more", problemi: "more", znanje: "more", pracenje: "more", pucnjava: "more", mjesta: "more", napredak: "more", dijeljenje: "more", vodic: "start"};

const st = () => Object.assign({done: [], at: null, seen: false}, local.get("tour", {}));
const put = o => local.set("tour", Object.assign(st(), o));
const pick = a => L(a[0], a[1]);
export const tourState = st;
export const chapterFor = route => CHAPTERS.find(c => c.id === (ROUTE_CH[route] || "start"));
export const allDone = () => CHAPTERS.every(c => st().done.includes(c.id));
export function skipOffer() { put({seen: true}); }

/* ---------- izvođenje ---------- */
let run = null;   // {ci, si, single}
/* prvi vidljivi element (selektor može nabrojati zamjene: „#notifOn, #calSync”) */
const waitFor = async (sel, ms = 1500) => { const t0 = Date.now(); while (sel && Date.now() - t0 < ms) { const el = [...document.querySelectorAll(sel)].find(e => e.getClientRects().length); if (el) return el; await new Promise(r => setTimeout(r, 60)); } return null; };
export function startTour(chId, {single = false, resume = false} = {}) {
  closeSheet(); const s = st();
  let ci = chId ? CHAPTERS.findIndex(c => c.id === chId) : CHAPTERS.findIndex(c => !s.done.includes(c.id)), si = 0;
  if (resume && s.at) { ci = CHAPTERS.findIndex(c => c.id === s.at[0]); si = s.at[1] || 0; }
  if (ci < 0) ci = 0;
  run = {ci, si, single}; put({seen: true}); show();
}
export function stopTour(save = true) {
  if (run && save) put({at: [CHAPTERS[run.ci].id, run.si]});
  run = null; const o = $("#tour"); if (o) o.remove(); removeEventListener("keydown", onKey); removeEventListener("resize", place); removeEventListener("scroll", place, true);
}
function onKey(e) { if (!run) return; if (e.key === "Escape") { e.preventDefault(); stopTour(); } else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); }
function go(d) {
  if (!run) return; const ch = CHAPTERS[run.ci];
  run.si += d;
  if (run.si >= ch.steps.length) {
    put({done: [...new Set([...st().done, ch.id])]});
    if (run.single || run.ci === CHAPTERS.length - 1) { stopTour(false); put({at: null}); finished(); return; }
    run.ci++; run.si = 0;
  } else if (run.si < 0) { if (run.ci === 0 || run.single) run.si = 0; else { run.ci--; run.si = CHAPTERS[run.ci].steps.length - 1; } }
  put({at: [CHAPTERS[run.ci].id, run.si]}); show();
}
function finished() {
  const all = allDone();
  const box = document.createElement("div"); box.id = "tour"; box.innerHTML = `<div class="tourBlock"></div><div class="tourCard" role="dialog" aria-modal="true" aria-labelledby="tourT" style="top:50%;transform:translateY(-50%)">
    <h3 id="tourT">${all ? L("Vodič je gotov!", "That’s the whole guide!") : L("Poglavlje je gotovo", "Chapter done")}</h3>
    <p>${L("Vodič uvijek nađeš na gumbu ? u zaglavlju ili u Više → Vodič kroz aplikaciju. Tamo ponoviš bilo koje poglavlje.", "You can always find the guide on the ? button in the header or in More → App guide. You can replay any chapter there.")}</p>
    <div class="row wrapr"><button class="btn" id="tourOk">${ic("check")}${L("U redu", "OK")}</button><a class="btn ghost" href="#vodic" id="tourAll">${L("Sva poglavlja", "All chapters")}</a></div></div>`;
  document.body.appendChild(box); const close = () => box.remove();
  $("#tourOk").onclick = close; $("#tourAll").onclick = close; $("#tourOk").focus();
}
let seq = 0;
async function show() {
  if (!run) return; const ch = CHAPTERS[run.ci], sp = ch.steps[run.si], my = ++seq;
  const old = $("#tour"); if (old) { old.dataset.target = ""; old.querySelectorAll("button").forEach(b => b.disabled = true); }   // prijelaz: stari gumbi ne rade
  if (sp.r && location.hash.slice(1) !== sp.r) { location.hash = "#" + sp.r; await new Promise(r => setTimeout(r, 120)); if (my !== seq || !run) return; }
  let box = $("#tour");
  if (!box) { box = document.createElement("div"); box.id = "tour"; document.body.appendChild(box); addEventListener("keydown", onKey); addEventListener("resize", place); addEventListener("scroll", place, true); }
  const n = ch.steps.length, last = run.si === n - 1 && (run.single || run.ci === CHAPTERS.length - 1), first = run.si === 0 && (run.ci === 0 || run.single);
  box.innerHTML = `<div class="tourBlock"></div><div class="tourHole" hidden></div>
   <div class="tourCard" role="dialog" aria-modal="true" aria-labelledby="tourT" aria-describedby="tourD">
    <div class="row" style="align-items:center"><span class="small mute">${ic(ch.icon)} ${esc(pick(ch.t))} · ${run.si + 1}/${n}</span><button class="iconbtn sp" id="tourX" aria-label="${L("Zatvori vodič", "Close the guide")}">${ic("x")}</button></div>
    <h3 id="tourT">${esc(pick(sp.t))}</h3><p id="tourD">${esc(pick(sp.d))}</p>
    <div class="tourDots" aria-hidden="true">${ch.steps.map((_, i) => `<i class="${i === run.si ? "on" : ""}"></i>`).join("")}</div>
    <div class="row wrapr"><button class="btn ghost" id="tourPrev" ${first ? "disabled" : ""}>${ic("back")}${L("Natrag", "Back")}</button>
     <button class="btn" id="tourNext">${last ? ic("check") + L("Gotovo", "Done") : run.si === n - 1 ? L("Sljedeće poglavlje", "Next chapter") + ic("next") : L("Dalje", "Next") + ic("next")}</button>
     <button class="linkbtn sp" id="tourSkip">${L("Preskoči vodič", "Skip the guide")}</button></div></div>`;
  box.dataset.target = "";
  $("#tourX").onclick = () => stopTour(); $("#tourSkip").onclick = () => stopTour(); $("#tourPrev").onclick = () => go(-1); $("#tourNext").onclick = () => go(1);
  $("#tourNext").focus();
  const el = await waitFor(sp.sel);
  if (!run || my !== seq) return;
  box.dataset.target = el ? "1" : "0";
  if (el) { el.scrollIntoView({block: "center", behavior: "instant"}); await new Promise(r => setTimeout(r, 60)); }
  if (!run || my !== seq) return;
  run.el = el; place();
}
function place() {
  const box = $("#tour"); if (!box || !run) return; const hole = box.querySelector(".tourHole"), card = box.querySelector(".tourCard"); if (!hole || !card) return;
  const el = run.el && document.contains(run.el) ? run.el : null;
  if (!el) { hole.hidden = true; card.style.top = "50%"; card.style.bottom = ""; card.style.transform = "translateY(-50%)"; return; }
  const r = el.getBoundingClientRect(), p = 6;
  Object.assign(hole.style, {left: r.left - p + "px", top: r.top - p + "px", width: r.width + 2 * p + "px", height: r.height + 2 * p + "px"}); hole.hidden = false;
  const h = card.offsetHeight, below = innerHeight - r.bottom >= r.top;   // kartica tamo gdje ima više mjesta
  card.style.transform = "";
  if (below) { card.style.top = Math.max(12, Math.min(innerHeight - h - 12, r.bottom + 14)) + "px"; card.style.bottom = ""; }
  else { card.style.top = Math.max(12, Math.min(innerHeight - h - 12, r.top - h - 14)) + "px"; card.style.bottom = ""; }
}

/* ---------- ulazi u vodič ---------- */
/* kartica na Danas: dok vodič nije pogledan ni preskočen (ili je započet pa prekinut) */
export function tourCardHtml() {
  const s = st(); if (allDone() || (s.seen && !s.at)) return "";
  const resume = !!s.at;
  return `<div class="card w tourOffer" id="tourCard" style="margin-bottom:14px"><div class="row" style="align-items:flex-start;gap:10px">${ic("help")}<div><h3 style="margin:0">${resume ? L("Nastavi vodič kroz aplikaciju", "Continue the app guide") : L("Kratki vodič kroz aplikaciju", "A short app guide")}</h3>
    <p class="small" style="margin:4px 0 0">${resume ? L("Stao/la si na pola. Nastavi gdje si stao/la ili ga preskoči.", "You stopped halfway. Continue where you left off or skip it.") : L("Oko 3 minute: što sve aplikacija može i gdje se što nalazi. Možeš ga preskočiti i pokrenuti poslije na gumbu ?.", "About 3 minutes: what the app can do and where everything is. You can skip it and start it later from the ? button.")}</p></div></div>
    <div class="row wrapr" style="margin-top:10px"><button class="btn" id="tourGo">${ic("play")}${resume ? L("Nastavi", "Continue") : L("Kreni", "Start")}</button><button class="btn ghost" id="tourNo">${L("Preskoči", "Skip")}</button></div></div>`;
}
export function bindTourCard() {
  if ($("#tourGo")) $("#tourGo").onclick = () => startTour(null, {resume: !!st().at});
  if ($("#tourNo")) $("#tourNo").onclick = () => { put({seen: true, at: null}); $("#tourCard").remove(); };
}
/* gumb „?” u zaglavlju: pomoć za ovu stranicu, cijeli vodič, sva poglavlja, prijava problema */
export function openHelp() {
  const route = (location.hash || "#danas").slice(1), ch = chapterFor(route), s = st();
  openSheet(L("Pomoć", "Help"), `<div class="list">
    <button id="hpHere">${ic(ch.icon)}<span><b>${L("Vodič za ovu stranicu", "Guide for this page")}</b><br><span class="small mute">${esc(pick(ch.t))} · ${esc(pick(ch.d))}</span></span>${ic("next", "sp")}</button>
    <button id="hpAll">${ic("play")}<span><b>${s.at ? L("Nastavi cijeli vodič", "Continue the whole guide") : L("Cijeli vodič", "The whole guide")}</b><br><span class="small mute">${L("Oko 3 minute, poglavlje po poglavlje", "About 3 minutes, chapter by chapter")}</span></span>${ic("next", "sp")}</button>
    <a href="#vodic" id="hpList">${ic("book")}<span><b>${L("Sva poglavlja", "All chapters")}</b><br><span class="small mute">${L("Odaberi što želiš ponoviti", "Choose what to replay")}</span></span>${ic("next", "sp")}</a>
    <button id="helpFb">${ic("chat")}<span><b>${L("Prijavi problem ili predloži", "Report a problem or suggest")}</b><br><span class="small mute">${L("Javi što ne radi ili što bi dodao/la", "Tell us what doesn’t work or what you’d add")}</span></span>${ic("next", "sp")}</button></div>`);
  $("#hpHere").onclick = () => startTour(ch.id, {single: true});
  $("#hpAll").onclick = () => startTour(null, {resume: !!s.at});
  $("#hpList").onclick = () => closeSheet();
  $("#helpFb").onclick = () => { closeSheet(); import("./feedback.js").then(m => m.openFeedback()); };
}
/* stranica #vodic */
export function vVodic() {
  const s = st();
  return `<section class="sec"><div class="wrap"><h1>${L("Vodič kroz aplikaciju", "App guide")}</h1>
   <p>${L("Kratka poglavlja koja pokažu što i kako. Ponovi bilo koje, kad god želiš.", "Short chapters that show what and how. Replay any of them whenever you like.")}</p>
   <div class="row wrapr" style="margin:12px 0 16px"><button class="btn" id="vdAll">${ic("play")}${s.at ? L("Nastavi vodič", "Continue the guide") : allDone() ? L("Ponovi cijeli vodič", "Replay the whole guide") : L("Pokreni cijeli vodič", "Start the whole guide")}</button>${s.done.length ? `<button class="btn ghost" id="vdReset">${ic("undo")}${L("Kreni ispočetka", "Start over")}</button>` : ""}</div>
   <div class="list">${CHAPTERS.map(c => `<button data-tourch="${c.id}">${ic(c.icon)}<span><b>${esc(pick(c.t))}</b><br><span class="small mute">${esc(pick(c.d))} · ${c.steps.length} ${L("koraka", "steps")}</span></span>${s.done.includes(c.id) ? `<span class="tag sp">${ic("check")}${L("pogledano", "seen")}</span>` : ic("next", "sp")}</button>`).join("")}</div></div></section>`;
}
export function bindVodic() {
  $("#vdAll").onclick = () => allDone() && !st().at ? (put({done: [], at: null}), startTour("start")) : startTour(null, {resume: !!st().at});
  if ($("#vdReset")) $("#vdReset").onclick = () => { put({done: [], at: null}); window.APP.render(); };
  document.querySelectorAll("[data-tourch]").forEach(b => b.onclick = () => startTour(b.dataset.tourch, {single: true}));
}
