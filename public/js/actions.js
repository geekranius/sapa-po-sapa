/* Radnje koje predlaže AI (vlastiti ključ, vanjski AI preko Markdowna ili MCP): bilješke, podsjetnici, zdravlje,
   lijekovi, težina, profil, fokus treninga. Uvijek se prvo prikažu korisniku na pregled, pa se primijene označene. */
import { list, get, save, dog, dkey, local, S, SK, PR, D, ageTxt, stageOf, grp, masteredAny, streak, weekKey, stBest } from "./core.js";
import { L, t, isEn, APP_NAME, breedName, LOCALE } from "./i18n.js";

import { vetText, vetName, vetByName } from "./vet-core.js";
import { VKINDS, RKINDS, PROFILE_KEYS, SECTIONS } from "./action-schema.js";
export { VKINDS, RKINDS };
const isDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = s => typeof s === "string" && /^\d{1,2}:\d{2}$/.test(s);
const str = (s, n = 200) => typeof s === "string" ? s.trim().slice(0, n) : "";
const hhmm = s => { const [h, m] = s.split(":").map(Number); return String(Math.min(23, h)).padStart(2, "0") + ":" + String(Math.min(59, m)).padStart(2, "0"); };

/* format odgovora koji AI mora vratiti (isti za vanjski AI, čitanje dokumenata i MCP) */
export function actionSpec() {
  return isEn ? `## Response format (required)
Answer the question normally in Markdown. If you suggest anything the app should record, add at the very end ONE code block marked \`sapa\` with JSON:

\`\`\`sapa
{"actions": [
  {"type": "note", "date": "YYYY-MM-DD", "text": "A note for the dog's journal"},
  {"type": "reminder", "title": "Short title", "time": "HH:MM", "date": "YYYY-MM-DD (one-off) or omit", "days": [0-6, 0 = Monday, omit = every day], "from": "YYYY-MM-DD", "until": "YYYY-MM-DD", "kind": "vet|med|feed|walk|train|groom|custom", "note": "..."},
  {"type": "health", "kind": "vaccine|flea|deworm|collar|visit|med|surgery|test|doc", "title": "e.g. Rabies vaccine or Bravecto spot-on", "date": "YYYY-MM-DD (when given/done)", "due": "YYYY-MM-DD (next due / valid until)", "product": "", "batch": "", "clinic": "", "notes": ""},
  {"type": "medication", "title": "Medication name", "dose": "e.g. 1 tablet 50 mg", "times": ["08:00", "20:00"], "from": "YYYY-MM-DD", "until": "YYYY-MM-DD", "notes": "with food"},
  {"type": "weight", "date": "YYYY-MM-DD", "kg": 12.4},
  {"type": "profile", "allergies": "", "conditions": "", "vet": "", "chip": "", "passport": "", "insurance": ""},
  {"type": "focus", "skills": ["skill ids from the list above"]}
]}
\`\`\`
Use only facts from the data or documents; never invent dates or doses. Leave out fields you don't know. Dates are YYYY-MM-DD, times 24-hour HH:MM.`
  : `## Format odgovora (obavezno)
Na pitanje odgovori normalno u Markdownu. Ako predlažeš nešto što aplikacija treba zapisati, na samom kraju dodaj JEDAN blok koda označen \`sapa\` s JSON-om:

\`\`\`sapa
{"actions": [
  {"type": "note", "date": "YYYY-MM-DD", "text": "Bilješka za dnevnik psa"},
  {"type": "reminder", "title": "Kratki naslov", "time": "HH:MM", "date": "YYYY-MM-DD (jednokratno) ili izostavi", "days": [0-6, 0 = ponedjeljak, izostavi = svaki dan], "from": "YYYY-MM-DD", "until": "YYYY-MM-DD", "kind": "vet|med|feed|walk|train|groom|custom", "note": "..."},
  {"type": "health", "kind": "vaccine|flea|deworm|collar|visit|med|surgery|test|doc", "title": "npr. Cjepivo protiv bjesnoće ili ampula Bravecto", "date": "YYYY-MM-DD (kad je dano/obavljeno)", "due": "YYYY-MM-DD (sljedeći rok / vrijedi do)", "product": "", "batch": "", "clinic": "", "notes": ""},
  {"type": "medication", "title": "Naziv lijeka", "dose": "npr. 1 tableta 50 mg", "times": ["08:00", "20:00"], "from": "YYYY-MM-DD", "until": "YYYY-MM-DD", "notes": "uz hranu"},
  {"type": "weight", "date": "YYYY-MM-DD", "kg": 12.4},
  {"type": "profile", "allergies": "", "conditions": "", "vet": "", "chip": "", "passport": "", "insurance": ""},
  {"type": "focus", "skills": ["oznake vještina s popisa iznad"]}
]}
\`\`\`
Koristi samo činjenice iz podataka ili dokumenata; nikad ne izmišljaj datume ni doze. Polja koja ne znaš izostavi. Datumi su YYYY-MM-DD, vrijeme 24-satno HH:MM.`;
}

/* izvuci radnje iz odgovora AI-a: blok ```sapa```, ```json``` ili goli JSON */
export function parseActions(text) {
  const src = String(text || ""); let found = null;
  const blocks = [...src.matchAll(/```(?:sapa|json)?\s*\n?([\s\S]*?)```/g)].map(m => m[1]);
  for (const b of blocks.concat([src])) { try { const j = JSON.parse(b.trim()); if (j && (Array.isArray(j.actions) || Array.isArray(j))) { found = Array.isArray(j) ? {actions: j} : j; break; } } catch (e) {} }
  if (!found) { const m = src.match(/\{[\s\S]*"actions"[\s\S]*\}/); if (m) { try { found = JSON.parse(m[0]); } catch (e) {} } }
  const actions = (found && found.actions || []).map(clean).filter(Boolean);
  const answer = src.replace(/```(?:sapa|json)[\s\S]*?```/g, "").trim();
  return {actions, answer, summary: found && typeof found.summary === "string" ? found.summary : ""};
}
function clean(a) {
  if (!a || typeof a !== "object") return null;
  const today = dkey(Date.now());
  switch (a.type) {
    case "note": { const text = str(a.text, 2000); return text ? {type: "note", date: isDate(a.date) ? a.date : today, text} : null; }
    case "reminder": { const title = str(a.title, 80); if (!title || !isTime(a.time)) return null;
      return {type: "reminder", title, time: hhmm(a.time), date: isDate(a.date) ? a.date : "", days: Array.isArray(a.days) ? a.days.filter(x => Number.isInteger(x) && x >= 0 && x <= 6) : [], from: isDate(a.from) ? a.from : "", until: isDate(a.until) ? a.until : "", kind: RKINDS.includes(a.kind) ? a.kind : "custom", note: str(a.note, 300)}; }
    case "health": { const title = str(a.title, 120); if (!title) return null;
      return {type: "health", kind: VKINDS.includes(a.kind) ? a.kind : "visit", title, date: isDate(a.date) ? a.date : "", due: isDate(a.due) ? a.due : "", product: str(a.product, 120), batch: str(a.batch, 60), clinic: str(a.clinic, 120), notes: str(a.notes, 1000)}; }
    case "medication": { const title = str(a.title, 120); const times = (Array.isArray(a.times) ? a.times : [a.time]).filter(isTime).map(hhmm).slice(0, 6); if (!title || !times.length) return null;
      return {type: "medication", title, dose: str(a.dose, 120), times, from: isDate(a.from) ? a.from : today, until: isDate(a.until) ? a.until : "", days: Array.isArray(a.days) ? a.days.filter(x => Number.isInteger(x) && x >= 0 && x <= 6) : [], notes: str(a.notes, 300)}; }
    case "weight": { const kg = parseFloat(String(a.kg).replace(",", ".")); return kg > 0.3 && kg < 150 ? {type: "weight", date: isDate(a.date) ? a.date : today, kg: Math.round(kg * 10) / 10, bcs: a.bcs >= 1 && a.bcs <= 9 ? Math.round(a.bcs) : null} : null; }
    case "profile": { const o = {type: "profile"}; let n = 0; for (const k of PROFILE_KEYS) if (str(a[k])) { o[k] = str(a[k], 300); n++; } return n ? o : null; }
    case "focus": { const ids = (Array.isArray(a.skills) ? a.skills : []).filter(id => SK[id]).slice(0, 4); return ids.length ? {type: "focus", skills: ids} : null; }
    default: return null;
  }
}
const VKL = () => ({vaccine: L("Cijepljenje", "Vaccination"), flea: L("Buhe i krpelji", "Fleas and ticks"), deworm: L("Unutarnji paraziti", "Internal parasites"), collar: L("Antiparazitska ogrlica", "Parasite collar"), visit: L("Pregled", "Check-up"), med: L("Lijek / terapija", "Medication / therapy"), surgery: L("Zahvat", "Procedure"), test: L("Nalaz", "Test result"), doc: L("Dokument", "Document")});
const dd = s => s ? new Date(s + "T12:00:00").toLocaleDateString(LOCALE, {day: "numeric", month: "short", year: "numeric"}) : "";
const dayNames = () => isEn ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["pon", "uto", "sri", "čet", "pet", "sub", "ned"];
/* opis radnje za pregled prije spremanja */
export function describe(a) {
  switch (a.type) {
    case "note": return {icon: "doc", title: L("Bilješka u dnevnik", "Journal note"), text: `${dd(a.date)}: ${a.text}`};
    case "reminder": return {icon: "bell", title: L("Podsjetnik", "Reminder") + ": " + a.title, text: `${a.time} · ${a.date ? dd(a.date) : a.days.length ? a.days.map(i => dayNames()[i]).join(", ") : L("svaki dan", "every day")}${a.from ? " · " + L("od", "from") + " " + dd(a.from) : ""}${a.until ? " · " + L("do", "until") + " " + dd(a.until) : ""}`};
    case "health": return {icon: "heart", title: (VKL()[a.kind] || a.kind) + ": " + a.title, text: [a.date && L("dano", "given") + " " + dd(a.date), a.due && L("sljedeće do", "next by") + " " + dd(a.due), a.product, a.clinic].filter(Boolean).join(" · ")};
    case "medication": return {icon: "timer", title: L("Terapija", "Medication") + ": " + a.title, text: [a.dose, a.times.join(", "), L("od", "from") + " " + dd(a.from), a.until && L("do", "until") + " " + dd(a.until), a.notes].filter(Boolean).join(" · ")};
    case "weight": return {icon: "scale", title: L("Težina", "Weight"), text: `${a.kg} kg · ${dd(a.date)}`};
    case "profile": return {icon: "user", title: L("Zdravstveni podaci psa", "Dog health details"), text: Object.entries(a).filter(([k]) => k !== "type").map(([k, v]) => `${{allergies: L("alergije", "allergies"), conditions: L("stanja", "conditions"), vet: L("veterinar", "vet"), chip: L("čip", "microchip"), passport: L("putovnica", "passport"), insurance: L("osiguranje", "insurance"), color: L("boja", "colour")}[k] || k}: ${v}`).join(" · ")};
    case "focus": return {icon: "train", title: L("Fokus treninga ovaj tjedan", "Training focus this week"), text: a.skills.map(id => SK[id].name).join(", ")};
  }
  return {icon: "doc", title: a.type, text: ""};
}

/* primijeni odabrane radnje za psa; media = ID-jevi priloženih dokumenata */
export async function applyActions(actions, {dogId, media = [], source = ""} = {}) {
  const d = get(dogId) || dog(); let n = 0; const today = dkey(Date.now());
  for (const a of actions) {
    if (a.type === "note") { const id = `mood_${d.id}_${a.date}`, m = get(id) || {id, c: "mood", dog: d.id, day: a.date, mood: 0, tags: []};
      save(Object.assign({}, m, {note: [m.note, a.text].filter(Boolean).join("\n\n"), media: (m.media || []).concat(media.filter(x => !(m.media || []).includes(x)))}), true); n++; }
    else if (a.type === "reminder") { save({c: "rem", dog: d.id, kind: a.kind, title: a.title, time: a.time, date: a.date, days: a.date ? [] : a.days, from: a.from, until: a.until, note: a.note, active: true, src: source}, true); n++; }
    else if (a.type === "health") {
      const r = save({c: "vet", dog: d.id, kind: a.kind, title: a.title, date: a.date || today, due: a.due, product: a.product, batch: a.batch, clinic: a.clinic, notes: a.notes, media, remPre: a.due ? 3 : -1, src: source}, true);
      if (a.due && a.due >= today) save({c: "rem", dog: d.id, kind: "vet", src: r.id, title: a.title + L(" (rok)", " (due)"), date: dkey(new Date(a.due + "T12:00:00").getTime() - 3 * 864e5), time: "09:00", active: true, note: VKL()[a.kind]}, true);
      n++;
    }
    else if (a.type === "medication") {
      const course = save({c: "vet", dog: d.id, kind: "med", title: a.title, date: a.from, due: a.until, product: a.title, notes: [a.dose, a.notes].filter(Boolean).join(" · "), media, remPre: -1, src: source}, true);
      a.times.forEach(tm => save({c: "rem", dog: d.id, kind: "med", title: a.title + (a.dose ? " · " + a.dose : ""), time: tm, date: "", days: a.days, from: a.from, until: a.until, note: a.notes, active: true, src: course.id}, true));
      n++;
    }
    else if (a.type === "weight") { save({c: "weight", dog: d.id, at: new Date(a.date + "T12:00:00").getTime(), kg: a.kg, bcs: a.bcs}, true); n++; }
    else if (a.type === "profile") { const up = Object.assign({}, a); delete up.type; if (up.vet) up.vetId = (vetByName(up.vet) || {}).id || ""; save(Object.assign({}, get(d.id), up), true); n++; }
    else if (a.type === "focus") { local.set(`focus_${d.id}_${S.me}`, {wk: weekKey(), ids: a.skills}); n++; }
  }
  save(Object.assign({}, get(d.id)));   // jedno osvježavanje prikaza i sinkronizacije
  try { const { calendarSync } = await import("./gcal.js"); await calendarSync(false); } catch (e) {}
  return n;
}

/* ---------- Markdown o psu za vanjski AI (bez API ključa) ---------- */
export const DOSSIER_PARTS = () => [["profile", L("Profil i zdravstveni podaci", "Profile and health details")], ["training", L("Trening i vještine", "Training and skills")], ["health", L("Zdravlje: cijepljenja, antiparazitici, lijekovi", "Health: vaccinations, parasite treatments, medications")], ["food", L("Hrana i težina", "Food and weight")], ["walks", L("Šetnje (30 dana)", "Walks (30 days)")], ["journal", L("Dnevnik stanja (30 dana)", "Mood journal (30 days)")], ["reminders", L("Podsjetnici", "Reminders")]];
export function dossierMd(question, parts = SECTIONS, {extra = "", d = dog()} = {}) {
  const out = [`# ${APP_NAME}: ${d.name}`, `${L("Izvezeno", "Exported")}: ${new Date().toLocaleString(LOCALE)} · ${L("jezik odgovora", "answer language")}: ${isEn ? "English" : "hrvatski"}`, "",
    L("## Upute za AI", "## Instructions for the AI"), L(
    "Ti si trener pasa i savjetnik za brigu o psu. Radiš ISKLJUČIVO humanim metodama nagrađivanja (AVSAB 2021.): bez prong, šok, sprej ili davilica, bez kažnjavanja i „alfa” metoda. Odgovaraj na hrvatskom, toplo i konkretno. Kod zdravstvenih problema uputi na veterinara, ne postavljaj dijagnoze i ne navodi doze lijekova koje veterinar nije propisao.",
    "You are a dog trainer and care adviser. You work EXCLUSIVELY with humane, reward-based methods (AVSAB 2021): no prong, shock, spray or choke collars, no punishment and no “alpha” methods. Answer in English, warmly and concretely. For health problems refer to a vet; don’t diagnose and don’t give medication doses a vet hasn’t prescribed."), ""];
  if (question) out.push(L("## Pitanje", "## Question"), question, "");
  if (extra) out.push(extra, "");
  const secs = dossierSections(d, parts); SECTIONS.filter(k => parts.includes(k)).forEach(k => { if (secs[k]) out.push(secs[k], ""); });
  out.push(actionSpec());
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}
/* odjeljci podataka o psu (Markdown) — za izvoz i za MCP */
export function dossierSections(d = dog(), parts = SECTIONS) {
  const now = Date.now(), since = now - 30 * 864e5, P = new Set(parts), S2 = {};
  const sexTxt = d.sex === "f" ? L("ženka", "female") : L("mužjak", "male"), J = a => a.filter(x => x !== null && x !== undefined && x !== "").join("\n");
  if (P.has("profile")) S2.profile = J([L("## Profil psa", "## Dog profile"), `- ${L("Ime", "Name")}: ${d.name}`, `- ${L("Pasmina", "Breed")}: ${breedName(d.breed) || "-"} (${t(grp(d).name)})`, `- ${L("Spol", "Sex")}: ${sexTxt}${d.neut ? L(", kastriran/a", ", neutered") : ""}`,
      `- ${L("Dob", "Age")}: ${ageTxt(d)} · ${L("faza", "stage")}: ${t(stageOf(d).name)}`, d.birth ? `- ${L("Rođen/a", "Born")}: ${dkey(d.birth)}` : "",
      ...[["chip", L("Čip", "Microchip")], ["passport", L("Putovnica", "Passport")], ["color", L("Boja", "Colour")], ["allergies", L("Alergije", "Allergies")], ["conditions", L("Kronična stanja / terapija", "Chronic conditions / therapy")], ["_vet", L("Veterinar", "Vet")], ["insurance", L("Osiguranje", "Insurance")]].map(([k, l]) => [k === "_vet" ? vetText(d) : d[k], l]).filter(x => x[0]).map(([v, l]) => `- ${l}: ${v}`)]);
  if (P.has("training")) {
    const sk = [...new Set(list("sk", r => r.dog === d.id).map(r => r.skill))].filter(id => SK[id]).map(id => Object.assign({skill: id}, stBest(id, d.id))).sort((a, b) => (b.last || 0) - (a.last || 0)).slice(0, 40);
    const pr = list("prob", r => r.dog === d.id && !r.done && PR[r.pid]);
    S2.training = J([L("## Trening", "## Training"), `- ${L("Svladano vještina", "Skills mastered")}: ${masteredAny(d.id)} · ${L("niz dana", "streak")}: ${streak(d.id)}`,
      ...sk.map(r => { const s = SK[r.skill]; return `- ${s.name} (\`${s.id}\`): ${r.done ? L("svladano", "mastered") : L("razina", "level") + " " + ((r.lvl || 0) + 1) + "/" + s.levels.length}${r.n ? `, ${r.ok || 0}/${r.n} ${L("uspjeha", "successes")}` : ""}`; }),
      pr.length ? `- ${L("Aktivni problemi", "Active problems")}: ${pr.map(r => PR[r.pid].name).join(", ")}` : "",
      `- ${L("Oznake vještina (za fokus)", "Skill ids (for focus)")}: ${D.skills.map(s => s.id).join(", ")}`]);
  }
  if (P.has("health")) {
    const v = list("vet", r => r.dog === d.id).sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 40);
    S2.health = J([L("## Zdravlje", "## Health"), v.length ? "" : L("_Nema zapisa._", "_No entries._"),
      ...v.map(r => `- ${r.date || "?"} · ${VKL()[r.kind] || r.kind}: ${t(r.title)}${r.product ? " (" + r.product + ")" : ""}${r.due ? " · " + L("rok", "due") + " " + r.due : ""}${vetName(r) ? " · " + vetName(r) : ""}${[["why", L("razlog", "reason")], ["done", L("rađeno", "done")], ["dx", L("nalaz", "findings")], ["advice", L("upute", "instructions")]].filter(([k]) => r[k]).map(([k, l]) => ` · ${l}: ${r[k].replace(/\s+/g, " ").slice(0, 200)}`).join("")}${r.notes ? " · " + r.notes.replace(/\s+/g, " ").slice(0, 160) : ""}`)]);
  }
  if (P.has("food")) {
    const w = list("weight", r => r.dog === d.id).sort((a, b) => b.at - a.at).slice(0, 10), m = list("meal", r => r.dog === d.id && r.at > since), foods = list("food");
    S2.food = J([L("## Hrana i težina", "## Food and weight"), ...w.map(r => `- ${dkey(r.at)}: ${r.kg} kg${r.bcs ? " · BCS " + r.bcs : ""}`),
      foods.length ? `- ${L("Hrana", "Food")}: ${foods.map(f => f.name + (f.kcal ? ` (${f.kcal} kcal/100 g)` : "")).join("; ")}` : "",
      m.length ? `- ${L("Obroka u 30 dana", "Meals in 30 days")}: ${m.length}, ${L("prosječno pojedeno", "average eaten")} ${Math.round(m.reduce((a, x) => a + (x.eaten === "all" ? 1 : x.eaten === "part" && x.given ? Math.min(1, (x.eatenG || 0) / x.given) : x.eaten === "none" ? 0 : 1), 0) / m.length * 100)} %` : ""]);
  }
  if (P.has("walks")) { const w = list("walk", r => r.dog === d.id && r.start > since);
    S2.walks = J([L("## Šetnje (30 dana)", "## Walks (30 days)"), `- ${w.length} ${L("šetnji", "walks")}, ${(w.reduce((a, x) => a + (x.dist || 0), 0) / 1000).toFixed(1)} km, ${Math.round(w.reduce((a, x) => a + (x.dur || 0), 0) / 60)} min`]); }
  if (P.has("journal")) { const j = list("mood", r => r.dog === d.id && r.day >= dkey(since)).sort((a, b) => a.day.localeCompare(b.day));
    S2.journal = J([L("## Dnevnik stanja (30 dana)", "## Mood journal (30 days)"), ...j.map(r => `- ${r.day}: ${r.mood ? L("raspoloženje", "mood") + " " + r.mood + "/5" : ""}${r.energy ? " · " + L("energija", "energy") + " " + r.energy + "/5" : ""}${r.tags && r.tags.length ? " · " + r.tags.map(x => t(x)).join(", ") : ""}${r.note ? " · " + r.note.replace(/\s+/g, " ").slice(0, 200) : ""}`)]); }
  if (P.has("reminders")) { const r = list("rem", x => x.dog === d.id && x.active !== false && (!x.until || x.until >= dkey(now)) && (!x.date || x.date >= dkey(now)));
    S2.reminders = J([L("## Podsjetnici", "## Reminders"), ...r.map(x => `- ${x.time} ${t(x.title)}${x.date ? " · " + x.date : x.days && x.days.length && x.days.length < 7 ? " · " + x.days.map(i => dayNames()[i]).join(", ") : " · " + L("svaki dan", "every day")}${x.from ? " · " + L("od", "from") + " " + x.from : ""}${x.until ? " · " + L("do", "until") + " " + x.until : ""}`)]); }
  return S2;
}
