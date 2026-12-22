/* AI i MCP: tajni link za Claude, ChatGPT i druge AI-jeve koji podržavaju MCP (i u mobilnim aplikacijama),
   prijedlozi upisa koje je AI poslao, izvoz za AI bez ključa. */
import { $, esc, get, local, dHR, dog } from "../core.js";
import { L, APP_NAME } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import * as M from "../mcp-client.js";

const ago = t => !t ? L("još nikad", "never yet") : new Date(t).toLocaleString(undefined, {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
export function mcpCardToday() {
  const n = M.cfg() ? local.get("mcpPending", 0) : 0; if (!n) return "";
  return `<a class="card w" href="#mcp" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;margin-top:12px;border:2px solid var(--ball)">${ic("sparkle")}<span class="grow"><b>${L("AI predlaže upise", "Your AI suggests entries")}</b><br><span class="small mute">${L(`${n} ${n === 1 ? "prijedlog čeka" : "prijedloga čeka"} tvoju potvrdu`, `${n} ${n === 1 ? "proposal is" : "proposals are"} waiting for your confirmation`)}</span></span>${ic("next")}</a>`;
}
export function vMcp() {
  const c = M.cfg();
  return `<section class="sec"><div class="wrap" style="max-width:860px"><h1>${L("AI i MCP", "AI and MCP")}</h1>
  <p class="mute">${L(`Spoji aplikaciju ${APP_NAME} sa svojim AI-em (Claude, ChatGPT i drugi koji podržavaju MCP). AI tada sam čita podatke o psu i predlaže upise: bilješke, podsjetnike, cijepljenja, terapije, kalendar. Ništa se ne upisuje bez tvoje potvrde. Ne treba API ključ.`, `Connect ${APP_NAME} to your own AI (Claude, ChatGPT and others that support MCP). The AI then reads your dog’s data itself and suggests entries: notes, reminders, vaccinations, medication, calendar. Nothing is recorded without your confirmation. No API key needed.`)}</p>
  ${c ? `<div class="card w" style="margin-top:14px"><h3>${ic("plug")} ${L("Tvoj MCP link", "Your MCP link")}</h3>
    <p class="small mute">${L("Link je kao lozinka: tko ga ima, može čitati podatke o psu. Ne objavljuj ga.", "The link works like a password: anyone who has it can read your dog’s data. Don’t post it publicly.")}</p>
    <div class="row" style="gap:8px;margin-top:8px"><input type="text" id="mcpUrl" readonly value="${esc(M.mcpUrl(c))}" style="flex:1;min-width:0;font-family:monospace;font-size:.8rem" aria-label="MCP URL"><button class="btn" id="mcpCopy">${ic("copy")}${L("Kopiraj", "Copy")}</button></div>
    <p class="small mute" id="mcpStat" style="margin-top:8px">${L("Podaci osvježeni", "Data refreshed")}: ${esc(ago(local.get("mcpUp", 0)))}</p>
    <div class="row wrapr" style="margin-top:8px"><button class="btn ghost sm" id="mcpUp">${ic("sync")}${L("Osvježi podatke sada", "Refresh data now")}</button><button class="btn ghost sm" id="mcpRot">${ic("key")}${L("Novi link", "New link")}</button><button class="btn ghost sm" id="mcpOff">${ic("trash")}${L("Isključi i obriši s poslužitelja", "Turn off and delete from server")}</button></div></div>
   <h2 style="margin-top:22px">${L("Prijedlozi od AI-a", "Proposals from your AI")}</h2><div id="mcpProps"><p class="mute">${L("Provjeravam…", "Checking…")}</p></div>`
  : `<div class="card w" style="margin-top:14px"><h3>${L("Uključi MCP", "Turn on MCP")}</h3>
    <p class="small">${L("Aplikacija napravi tajni link i pošalje šifrirani sažetak podataka o psu (profil, trening, zdravlje, hrana, šetnje, dnevnik, podsjetnici) na poslužitelj aplikacije. Podatke možeš obrisati jednim dodirom.", "The app creates a secret link and sends an encrypted summary of your dog’s data (profile, training, health, food, walks, journal, reminders) to the app’s server. You can delete the data with one tap.")}</p>
    <button class="btn" id="mcpOn" style="margin-top:8px">${ic("plug")}${L("Napravi MCP link", "Create an MCP link")}</button></div>`}
  <h2 style="margin-top:22px">${L("Kako spojiti", "How to connect")}</h2>
  <div class="card w" style="margin-top:10px"><h3>Claude</h3><ol class="small">
   <li>${L("Na claude.ai ili u aplikaciji Claude za računalo otvori <b>Customize → Connectors</b> (ili Postavke → Konektori).", "On claude.ai or in the Claude desktop app open <b>Customize → Connectors</b> (or Settings → Connectors).")}</li>
   <li>${L(`Odaberi <b>Add custom connector</b>, upiši naziv „${esc(APP_NAME)}” i zalijepi MCP link. Autentikacija nije potrebna.`, `Choose <b>Add custom connector</b>, enter the name “${esc(APP_NAME)}” and paste the MCP link. No authentication is needed.`)}</li>
   <li>${L("Konektor zatim radi i u mobilnoj aplikaciji Claude (iOS i Android). Na besplatnom planu možeš dodati jedan vlastiti konektor.", "The connector then also works in the Claude mobile app (iOS and Android). On the free plan you can add one custom connector.")}</li></ol></div>
  <div class="card w" style="margin-top:10px"><h3>ChatGPT</h3><ol class="small">
   <li>${L("Na chatgpt.com u postavkama aplikacija (Apps / Connectors → Advanced) uključi <b>Developer mode</b>. Dostupnost ovisi o planu.", "On chatgpt.com, in the apps settings (Apps / Connectors → Advanced) turn on <b>Developer mode</b>. Availability depends on your plan.")}</li>
   <li>${L("Dodaj novu aplikaciju ili vlastiti MCP poslužitelj, zalijepi MCP link i odaberi <b>No authentication</b>.", "Add a new app or custom MCP server, paste the MCP link and choose <b>No authentication</b>.")}</li>
   <li>${L("U razgovoru uključi tu aplikaciju (+ → Developer mode) i pitaj nešto o psu.", "In a chat, enable that app (+ → Developer mode) and ask something about your dog.")}</li></ol></div>
  <div class="card w" style="margin-top:10px"><h3>${L("Drugi AI-jevi i bez MCP-a", "Other AIs and without MCP")}</h3>
   <p class="small">${L("Svaki MCP klijent koji podržava Streamable HTTP može koristiti isti link. Ako tvoj AI ne podržava MCP, koristi izvoz u Markdown:", "Any MCP client that supports Streamable HTTP can use the same link. If your AI doesn’t support MCP, use the Markdown export:")}</p>
   <button class="btn ghost sm" id="mcpMd" style="margin-top:6px">${ic("send")}${L("Pitaj svoj AI (Markdown)", "Ask your own AI (Markdown)")}</button></div>
  <div class="card w" style="margin-top:10px"><h3>${L("Primjeri pitanja", "Example questions")}</h3><ul class="small">
   <li>${L(`„Kako je ${esc(dog().name)} napredovao ovaj mjesec? Predloži fokus treninga za sljedeći tjedan.”`, `“How has ${esc(dog().name)} progressed this month? Suggest a training focus for next week.”`)}</li>
   <li>${L("„Veterinar je propisao antibiotik 2× dnevno 7 dana od danas, dodaj podsjetnike.”", "“The vet prescribed an antibiotic twice a day for 7 days from today, add reminders.”")}</li>
   <li>${L("„Kad mu ističe cjepivo protiv bjesnoće i ampula protiv buha?”", "“When are his rabies vaccine and flea spot-on due?”")}</li></ul></div>
  <p class="small mute" style="margin-top:14px">${L("Privatnost: podaci se šifriraju na uređaju ključem iz linka; poslužitelj sprema samo šifrirani zapis i ne sprema ključ. Otključavaju se samo kad AI pozove link. Brišu se kad isključiš MCP ili nakon 120 dana bez osvježavanja; neprihvaćeni prijedlozi nakon 30 dana.", "Privacy: the data is encrypted on your device with the key from the link; the server stores only the encrypted record and never stores the key. It is unlocked only when your AI calls the link. It is deleted when you turn MCP off or after 120 days without a refresh; unreviewed proposals after 30 days.")} <a href="${L("/privatnost", "/privacy")}">${L("Pravila privatnosti", "Privacy policy")}</a></p>
  </div></section>`;
}
async function loadProps() {
  const box = $("#mcpProps"); if (!box) return;
  try {
    const ps = await M.proposals();
    box.innerHTML = ps.length ? `<div class="list">${ps.map(p => `<button data-mcpprop="${esc(p.id)}">${ic("sparkle")}<span>${esc(p.summary || L("Prijedlozi AI-a", "AI proposals"))}<br><span class="small mute">${esc(p.dogName || "")} · ${p.actions.length} ${L("upisa", "entries")} · ${esc(dHR(p.at))}</span></span>${ic("next", "sp")}</button>`).join("")}</div>`
      : `<p class="mute">${L("Nema prijedloga. Kad AI predloži upise, pojavit će se ovdje i na početnom zaslonu.", "No proposals. When your AI suggests entries, they appear here and on the Today screen.")}</p>`;
    box.querySelectorAll("[data-mcpprop]").forEach(b => b.onclick = () => review(ps.find(p => p.id === b.dataset.mcpprop)));
  } catch (e) { box.innerHTML = `<p class="mute">${L("Prijedlozi se ne mogu učitati", "Proposals can’t be loaded")}: ${esc(e.message)}</p>`; }
}
async function review(p) {
  const [{ parseActions }, { reviewActions }] = await Promise.all([import("../actions.js"), import("../aiflow.js")]);
  const parsed = parseActions(JSON.stringify({actions: p.actions}));
  openSheet(p.summary || L("Prijedlozi AI-a", "AI proposals"), `<p class="small mute">${esc(p.dogName || "")} · ${esc(dHR(p.at))}</p><div id="mcpRv"></div>`);
  reviewActions($("#mcpRv"), {actions: parsed.actions, answer: ""}, {dogId: get(p.dog) ? p.dog : undefined, source: "mcp", onDone: async () => { await M.drop(p.id).catch(() => {}); closeSheet(); window.APP.render(); }});
}
export function bindMcp() {
  if ($("#mcpOn")) $("#mcpOn").onclick = async e => { e.target.disabled = true; try { await M.enable(); toast("check", L("MCP link je spreman", "Your MCP link is ready")); window.APP.render(); } catch (err) { e.target.disabled = false; toast("alert", L("Nije uspjelo", "It didn’t work") + ": " + err.message); } };
  if ($("#mcpCopy")) $("#mcpCopy").onclick = async () => { try { await navigator.clipboard.writeText($("#mcpUrl").value); toast("check", L("Link kopiran", "Link copied")); } catch (e) { $("#mcpUrl").select(); } };
  if ($("#mcpUp")) $("#mcpUp").onclick = async () => { try { await M.upload(); toast("check", L("Podaci osvježeni", "Data refreshed")); $("#mcpStat").textContent = L("Podaci osvježeni", "Data refreshed") + ": " + ago(local.get("mcpUp", 0)); } catch (e) { toast("alert", e.message); } };
  if ($("#mcpRot")) $("#mcpRot").onclick = async () => { if (!await confirmBox(L("Stari link prestaje raditi. U svom AI-u ćeš morati zalijepiti novi. Nastaviti?", "The old link stops working. You’ll need to paste the new one into your AI. Continue?"), L("Novi link", "New link"))) return; await M.rotate(); window.APP.render(); };
  if ($("#mcpOff")) $("#mcpOff").onclick = async () => { if (!await confirmBox(L("Isključiti MCP i obrisati podatke i prijedloge s poslužitelja?", "Turn off MCP and delete the data and proposals from the server?"), L("Isključi", "Turn off"))) return; await M.disable(); toast("check", L("MCP isključen, podaci obrisani", "MCP turned off, data deleted")); window.APP.render(); };
  $("#mcpMd").onclick = () => import("../aiflow.js").then(m => m.extAiSheet({}));
  loadProps();
}
