/* Tok „AI predlaže, ti potvrdiš”: pregled radnji, vanjski AI preko Markdowna (bez API ključa), čitanje dokumenata,
   primanje odgovora podijeljenog iz druge aplikacije (Web Share Target). */
import { fhIsHub, fhParse } from "./findhub.js";
import { DATE_HINTS } from "./docdates.js";
import { $, esc, dog, get, save, dkey, local, blobs } from "./core.js";
import { L, APP_NAME } from "./i18n.js";
import { ic, toast, openSheet, closeSheet, addMedia, fillMsg, mediaThumbs, hydrate } from "./ui.js";
import { parseActions, describe, applyActions, dossierMd, DOSSIER_PARTS, actionSpec } from "./actions.js";
import { ask, aiReady, fileToDataUrl, blobToDataUrl } from "./ai.js";

const PENDING = "aimdPending";   // što čeka odgovor vanjskog AI-a: pas, prilozi, izvor

/* pregled prijedloga: korisnik označi što se upisuje */
export function reviewActions(el, parsed, {dogId, media = [], source = "", onDone, keepDoc = null} = {}) {
  const acts = parsed.actions || [];
  el.innerHTML = `${parsed.answer ? `<div class="msg aians"></div>` : ""}
   ${acts.length ? `<h3 style="margin-top:14px">${L("Prijedlozi za upis", "Suggested entries")} (${acts.length})</h3>
   <div class="list">${acts.map((a, i) => { const x = describe(a); return `<label class="chk"><input type="checkbox" data-ai-act="${i}" checked><span>${ic(x.icon)} <b>${esc(x.title)}</b>${x.text ? `<br><span class="small mute">${esc(x.text)}</span>` : ""}</span></label>`; }).join("")}</div>
   <p class="small mute">${L("Provjeri prije spremanja: AI može pogriješiti, posebno s datumima i dozama. Lijekove daj uvijek prema uputi veterinara.", "Check before saving: AI can make mistakes, especially with dates and doses. Always give medication as your vet instructed.")}</p>
   <div class="row wrapr" style="margin-top:10px"><button class="btn" data-ai-apply>${ic("check")}${L("Primijeni označeno", "Apply selected")}</button><button class="btn ghost" data-ai-none>${L("Ništa ne upisuj", "Don’t record anything")}</button></div>`
   : `<p class="mute" style="margin-top:12px">${L("U odgovoru nema prijedloga za upis (blok „sapa”). Ako želiš da se nešto upiše, zamoli svoj AI da odgovori prema formatu iz izvoza.", "The answer has no entries to record (no “sapa” block). If you want something recorded, ask your AI to answer in the format from the export.")}</p>`}`;
  if (parsed.answer) fillMsg(el.querySelector(".aians"), parsed.answer);
  const done = async sel => {
    let n = sel.length ? await applyActions(sel, {dogId, media, source}) : 0;
    if (keepDoc && !sel.some(a => a.type === "health" || a.type === "medication")) keepDoc();
    local.set(PENDING, null);
    toast("check", n ? L(`Upisano: ${n}`, `Recorded: ${n}`) : L("Ništa nije upisano", "Nothing recorded"));
    onDone && onDone(n);
  };
  const ap = el.querySelector("[data-ai-apply]");
  if (ap) ap.onclick = () => { ap.disabled = true; done([...el.querySelectorAll("[data-ai-act]:checked")].map(c => acts[+c.dataset.aiAct])); };
  const no = el.querySelector("[data-ai-none]"); if (no) no.onclick = () => done([]);
}

/* ---------- vanjski AI (bez ključa) ---------- */
const fname = (d, ext) => `${String(d.name || "pas").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")}-${dkey(Date.now())}.${ext}`;
async function copyText(txt, ta) {
  try { await navigator.clipboard.writeText(txt); return true; }
  catch (e) { if (ta) { ta.hidden = false; ta.value = txt; ta.select(); try { return document.execCommand("copy"); } catch (e2) {} } return false; }
}
function download(name, txt, type = "text/markdown") {
  const u = URL.createObjectURL(new Blob([txt], {type: type + ";charset=utf-8"})), a = document.createElement("a");
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
async function mediaFiles(ids) {
  const out = [];
  for (const id of ids) { const m = get(id); let b = await blobs.get(id); if (!b && window.SYNC) b = await window.SYNC.fetchMedia(id).catch(() => null); if (m && b) out.push(new File([b], m.name || id, {type: m.mime || b.type})); }
  return out;
}

/* opts: question, parts, media (ID-jevi dokumenata), source, title, hint */
export function extAiSheet(opts = {}) {
  const d = dog(); if (!d) return;
  const parts = opts.parts || DOSSIER_PARTS().map(p => p[0]), media = opts.media || [];
  openSheet(opts.title || L("Pitaj svoj AI", "Ask your own AI"), `
   <p class="mute">${L(`Ne trebaš API ključ. ${APP_NAME} složi Markdown sa svime o psu i tvojim pitanjem. Pošalji ga u ChatGPT, Claude, Gemini ili bilo koji AI, a odgovor vrati ovamo: aplikacija ga pročita i predloži upise u dnevnik, zdravlje, podsjetnike i kalendar.`, `No API key needed. ${APP_NAME} puts everything about your dog and your question into one Markdown file. Send it to ChatGPT, Claude, Gemini or any AI, then bring the answer back here: the app reads it and suggests entries for the journal, health, reminders and calendar.`)}</p>
   <h3 style="margin-top:14px">1. ${L("Pitanje", "Question")}</h3>
   <textarea id="xq" rows="3" placeholder="${esc(L("npr. Napravi plan treninga za sljedeća 2 tjedna i dodaj podsjetnike", "e.g. Make a training plan for the next 2 weeks and add reminders"))}">${esc(opts.question || "")}</textarea>
   <details style="margin-top:8px"><summary class="small">${L("Što se šalje", "What gets sent")}</summary><div class="chips" style="margin-top:8px">${DOSSIER_PARTS().map(([k, n]) => `<label class="chip"><input type="checkbox" data-xp="${k}" ${parts.includes(k) ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>
    <p class="small mute">${L("Ime psa i podaci idu samo u AI koji ti odabereš. Tvoje ime, e-mail i lokacija se ne šalju.", "Your dog’s name and data go only to the AI you choose. Your name, email and location aren’t included.")}</p></details>
   ${media.length ? `<div class="alert" style="margin-top:10px">${ic("doc")}<div>${L("Priloži i dokumente u svom AI-u (ili koristi „Podijeli s dokumentima”):", "Attach the documents in your AI too (or use “Share with documents”):")}${mediaThumbs(media)}</div></div>` : ""}
   <div class="row wrapr" style="margin-top:10px"><button class="btn" id="xCopy">${ic("copy")}${L("Kopiraj", "Copy")}</button>${navigator.share ? `<button class="btn ghost" id="xShare">${ic("send")}${L("Podijeli", "Share")}</button>` : ""}${navigator.share && media.length ? `<button class="btn ghost" id="xShareF">${ic("doc")}${L("Podijeli s dokumentima", "Share with documents")}</button>` : ""}<button class="btn ghost" id="xDl">${ic("download")}${L("Preuzmi .md", "Download .md")}</button></div>
   <textarea id="xTa" rows="4" hidden aria-label="Markdown"></textarea>
   <h3 style="margin-top:20px">2. ${L("Odgovor tvog AI-a", "Your AI’s answer")}</h3>
   <p class="small mute">${L("Zalijepi cijeli odgovor (s blokom „sapa” na kraju) ili ga iz aplikacije AI-a podijeli na", "Paste the whole answer (with the “sapa” block at the end) or share it from your AI app to")} ${esc(APP_NAME)}.</p>
   <textarea id="xa" rows="5" placeholder="${esc(L("Ovdje zalijepi odgovor…", "Paste the answer here…"))}"></textarea>
   <div class="row wrapr" style="margin-top:8px"><button class="btn" id="xRead">${ic("sparkle")}${L("Pročitaj odgovor", "Read the answer")}</button>${navigator.clipboard && navigator.clipboard.readText ? `<button class="btn ghost" id="xPaste">${ic("paste")}${L("Zalijepi", "Paste")}</button>` : ""}<label class="btn ghost">${ic("upload")}${L("Učitaj .md", "Load .md")}<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" id="xFile" hidden></label></div>
   <div id="xOut"></div>`);
  hydrate($("#sheet"));
  const md = () => dossierMd($("#xq").value.trim(), [...document.querySelectorAll("[data-xp]:checked")].map(c => c.dataset.xp), {extra: opts.extra || ""});
  const mark = () => local.set(PENDING, {dog: d.id, media, source: opts.source || "ai-md", at: Date.now()});
  $("#xCopy").onclick = async () => { mark(); const ok = await copyText(md(), $("#xTa")); toast(ok ? "check" : "alert", ok ? L("Kopirano. Zalijepi u svoj AI.", "Copied. Paste it into your AI.") : L("Označi i kopiraj tekst iz polja ispod.", "Select and copy the text from the box below.")); };
  $("#xDl").onclick = () => { mark(); download(fname(d, "md"), md()); };
  if ($("#xShare")) $("#xShare").onclick = async () => { mark(); try { await navigator.share({title: `${APP_NAME}: ${d.name}`, text: md()}); } catch (e) {} };
  if ($("#xShareF")) $("#xShareF").onclick = async () => { mark();
    const files = [new File([md()], fname(d, "md"), {type: "text/markdown"})].concat(await mediaFiles(media));
    try { if (navigator.canShare && !navigator.canShare({files})) throw new Error("files"); await navigator.share({title: `${APP_NAME}: ${d.name}`, files}); }
    catch (e) { if (e && e.name !== "AbortError") { toast("alert", L("Ovaj preglednik ne može dijeliti datoteke. Kopiraj tekst i priloži dokumente ručno.", "This browser can’t share files. Copy the text and attach the documents manually.")); } } };
  if ($("#xPaste")) $("#xPaste").onclick = async () => { try { $("#xa").value = await navigator.clipboard.readText(); $("#xRead").click(); } catch (e) { toast("alert", L("Dopusti pristup međuspremniku ili zalijepi ručno.", "Allow clipboard access or paste manually.")); } };
  $("#xFile").onchange = async e => { const f = e.target.files[0]; if (f) { $("#xa").value = await f.text(); $("#xRead").click(); } };
  $("#xRead").onclick = () => importAnswer($("#xa").value, $("#xOut"), {media, source: opts.source || "ai-md"});
}
/* pročitaj zalijepljeni odgovor i prikaži pregled */
export function importAnswer(text, el, {media, source} = {}) {
  if (!String(text || "").trim()) { toast("alert", L("Prvo zalijepi odgovor.", "Paste the answer first.")); return; }
  const p = local.get(PENDING, null), fresh = p && Date.now() - p.at < 3 * 864e5 ? p : null;
  const dogId = fresh && get(fresh.dog) ? fresh.dog : dog().id;
  reviewActions(el, parseActions(text), {dogId, media: media && media.length ? media : fresh ? fresh.media : [], source: source || (fresh && fresh.source) || "ai-md", onDone: () => { closeSheet(); window.APP.render(); }});
  el.scrollIntoView({behavior: "smooth", block: "start"});
}
/* odgovor podijeljen iz druge aplikacije (manifest share_target → /?text=…) */
export async function shareTargetImport() {
  const sp = new URLSearchParams(location.search); if (!sp.has("text") && !sp.has("title")) return false;
  const text = [sp.get("title"), sp.get("text"), sp.get("url")].filter(Boolean).join("\n\n");
  history.replaceState(null, "", location.pathname + location.hash);
  if (!dog()) return false;
  if (fhIsHub(fhParse(text).url) && !/```sapa|"actions"\s*:/.test(text)) return (await import("./views/track.js")).fhReceive(text);   // Find Hub → Podijeli → Paw to Paw
  openSheet(L("Odgovor iz AI-a", "Answer from your AI"), `<textarea id="xa" rows="6"></textarea><div class="row wrapr" style="margin-top:8px"><button class="btn" id="xRead">${ic("sparkle")}${L("Pročitaj odgovor", "Read the answer")}</button></div><div id="xOut"></div>`);
  $("#xa").value = text; $("#xRead").onclick = () => importAnswer($("#xa").value, $("#xOut"));
  if (/```sapa|"actions"\s*:/.test(text)) importAnswer(text, $("#xOut"));
  return true;
}

/* ---------- čitanje veterinarskih dokumenata ---------- */
export async function mediaDataUrl(id) {
  const m = get(id); let b = await blobs.get(id); if (!b && window.SYNC) b = await window.SYNC.fetchMedia(id).catch(() => null);
  if (!m || !b) return null;
  if (/pdf/.test(m.mime || "")) return (await blobToDataUrl(b)).replace(/^data:[^;]*;/, "data:application/pdf;");
  if (/^image\//.test(m.mime || "")) return fileToDataUrl(new File([b], m.name || id, {type: m.mime}), 2000);
  return null;
}
const docPrompt = (d, note) => L(
  `Priloženi su dokumenti za psa ${d.name} (nalaz, recept, uputa, račun, potvrda o cijepljenju ili sl.). Danas je ${dkey(Date.now())}.${note ? " Napomena vlasnika: " + note : ""}
Pročitaj ih pažljivo i odgovori kratko na hrvatskom: što piše, ključni nalazi i što vlasnik treba napraviti. Zatim u bloku sapa predloži radnje:
- za sam dokument JEDAN zapis "health" (kind "test" za nalaz, "visit" za pregled, "doc" za ostalo) s datumom dokumenta i sažetkom u notes;
- za cijepljenja i antiparazitike zapis "health" s datumom primjene i rokom (due);
- ${DATE_HINTS(true)} U EU putovnici tiskani brojevi retka (1, 2, 3) nisu dio datuma; kod bjesnoće su redom datum cijepljenja, vrijedi od i vrijedi do. Datum ne smije biti poslije današnjeg; ako jest, ponovno pogledaj znamenke;
- za propisanu terapiju "medication" s vremenima i trajanjem (npr. 2× dnevno 7 dana: times 08:00 i 20:00, until = početak + 6 dana);
- za kontrolni pregled "reminder" s datumom i vremenom 09:00;
- težinu ("weight") ako piše; alergije ili kronična stanja kao "profile".
Ne ponavljaj zapise koji već postoje u podacima ispod.`,
  `The attached documents are for ${d.name} (test result, prescription, instructions, invoice, vaccination certificate or similar). Today is ${dkey(Date.now())}.${note ? " Owner’s note: " + note : ""}
Read them carefully and answer briefly in English: what they say, key findings and what the owner should do. Then suggest actions in the sapa block:
- for the document itself ONE "health" entry (kind "test" for results, "visit" for a check-up, "doc" otherwise) with the document date and a summary in notes;
- for vaccinations and parasite treatments a "health" entry with the date given and the due date;
- ${DATE_HINTS()} In an EU pet passport the printed row numbers (1, 2, 3) are not part of the date; for rabies the rows are vaccination date, valid from and valid until. A date must not be after today; if it is, look at the digits again;
- for prescribed treatment a "medication" with times and duration (e.g. twice a day for 7 days: times 08:00 and 20:00, until = start + 6 days);
- for a follow-up visit a "reminder" with the date and time 09:00;
- weight ("weight") if stated; allergies or chronic conditions as "profile".
Don’t repeat entries that already exist in the data below.`);

/* ids: već spremljeni prilozi; out: element za rezultat */
export async function readDocs(ids, out, {note = "", saveDoc = true} = {}) {
  const d = dog();
  const keepDoc = saveDoc ? () => { const m = get(ids[0]); save({c: "vet", dog: d.id, kind: "doc", title: (m && m.name || L("Dokument", "Document")).replace(/\.[a-z0-9]{2,4}$/i, ""), date: dkey(Date.now()), media: ids, notes: note}); } : null;
  if (!aiReady()) {
    out.innerHTML = `<div class="alert">${ic("sparkle")}<div>${L("AI nije spojen. Dokument možeš poslati svom AI-u (ChatGPT, Claude, Gemini…) i vratiti odgovor ovamo, bez API ključa.", "AI isn’t connected. You can send the document to your own AI (ChatGPT, Claude, Gemini…) and bring the answer back here, no API key needed.")}</div></div>
     <div class="row wrapr" style="margin-top:10px"><button class="btn" id="rdExt">${ic("send")}${L("Pitaj svoj AI", "Ask your own AI")}</button><button class="btn ghost" id="rdKeep">${ic("check")}${L("Samo spremi dokument", "Just save the document")}</button></div>`;
    out.querySelector("#rdKeep").onclick = () => { keepDoc && keepDoc(); toast("check", L("Dokument spremljen u Zdravlje", "Document saved to Health")); closeSheet(); window.APP.render(); };
    out.querySelector("#rdExt").onclick = () => { keepDoc && keepDoc(); extAiSheet({title: L("Pročitaj dokument svojim AI-em", "Read the document with your AI"), question: docPrompt(d, note), parts: ["profile", "health", "reminders"], media: ids, source: "doc"}); };
    return;
  }
  out.innerHTML = `<p class="mute">${L("Čitam dokument…", "Reading the document…")}</p>`;
  try {
    const files = []; for (const id of ids) { const u = await mediaDataUrl(id); if (u) files.push(u); }
    if (!files.length) throw new Error(L("Dokument nije dostupan na ovom uređaju", "The document isn't available on this device"));
    const md = dossierMd(docPrompt(d, note), ["profile", "health", "reminders"]);
    const r = await ask([{role: "user", content: md}], {images: files, maxTokens: 3500, system: L("Precizno čitaš veterinarske dokumente i ništa ne izmišljaš. Odgovaraš prema traženom formatu.", "You read veterinary documents precisely and never invent anything. You answer in the requested format.")});
    reviewActions(out, parseActions(r), {dogId: d.id, media: ids, source: "doc", keepDoc, onDone: () => { closeSheet(); window.APP.render(); }});
  } catch (e) { out.innerHTML = `<p class="mute">${L("Greška", "Error")}: ${esc(e.message)}</p>`; }
}
/* listić „Učitaj dokument” (Zdravlje) */
export function docSheet() {
  openSheet(L("Učitaj dokument", "Add a document"), `<p>${L("Nalaz, recept, uputa za lijek, račun ili potvrda o cijepljenju: fotografija ili PDF. AI pročita dokument i predloži zapise, podsjetnike (npr. tablete, ampula protiv buha) i kontrolni pregled; ti ih potvrdiš.", "A test result, prescription, medication leaflet, invoice or vaccination certificate: a photo or PDF. AI reads it and suggests entries, reminders (e.g. tablets, flea spot-on) and a follow-up visit; you confirm them.")}</p>
   <label class="f" for="rdN">${L("Napomena za AI (neobavezno)", "Note for the AI (optional)")}</label><input type="text" id="rdN" placeholder="${esc(L("npr. kontrola nakon operacije", "e.g. check-up after surgery"))}">
   <label class="btn" style="margin-top:12px">${ic("camera")}${L("Odaberi ili snimi dokument", "Choose or take a photo")}<input type="file" accept="image/*,application/pdf" multiple id="rdF" hidden></label>
   <div id="rdMed"></div><div id="rdOut" style="margin-top:12px"></div>`);
  $("#rdF").onchange = async e => {
    const files = [...e.target.files]; if (!files.length) return;
    const ids = []; for (const f of files) ids.push((await addMedia(f, {purpose: "vetdoc"})).id);
    $("#rdMed").innerHTML = mediaThumbs(ids); hydrate($("#rdMed"));
    readDocs(ids, $("#rdOut"), {note: $("#rdN").value.trim()});
  };
}
/* za razgovor s AI trenerom: format radnji u sistemskoj poruci */
export const CHAT_ACTIONS = () => "\n\n" + L("Ako vlasnik traži da nešto zapišeš, zakažeš ili podsjetiš (ili je to očito korisno), dodaj na kraju blok sapa. Inače ga ne dodaji.", "If the owner asks you to record, schedule or remind them of something (or it is clearly useful), add the sapa block at the end. Otherwise don’t add it.") + "\n" + actionSpec();
