/* Veterinari (#veterinari): kontakti svih veterinara kućanstva, matični po psu, dogovoreni termini, posjeti s računima i nalazima.
   Posjeti su isti zapisi kao u Zdravlju i Dnevniku (vetSheet u care.js); pravila su u ../vet-core.js. */
import { $, esc, list, get, save, dog, dogs, dkey, dHR, dShort, DAY, plural } from "../core.js";
import { t, L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { VK, vetSheet } from "./care.js";
import { vets, vetOf, vetName, mainVet, vetRecs, byDate, eur, costOf, telHref, webHref, mapHref, suggestions, upcoming, unlogged, vetByName } from "../vet-core.js";
import { loadVets, findVets } from "../vet-find.js";

const no = s => `<span translate="no">${esc(s)}</span>`;
const visits = n => n + " " + plural(n, "zapis", "zapisa", "zapisa");
const call = (v, cls = "btn sm") => (v.phone ? `<a class="${cls}" href="${esc(telHref(v.phone))}">${ic("phone")}${L("Nazovi", "Call")}</a>` : "") + (v.phone24 ? `<a class="btn sm vurg" href="${esc(telHref(v.phone24))}">${ic("phone")}${L("Hitno", "Emergency")}</a>` : "");
const recRow = (r, withVet) => { const n = (r.media || []).filter(id => get(id)).length, vn = withVet ? vetName(r) : "";
  return `<button data-vet="${r.id}"><span class="small mute vdate">${r.date ? dHR(r.date) : ""}</span><span><span translate="no">${esc(t(r.title))}</span><br><span class="small mute">${[esc(t(VK[r.kind] || "")), vn && no(vn), r.why && no(r.why.length > 70 ? r.why.slice(0, 69) + "…" : r.why), r.cost ? eur(r.cost) : "", n ? n + " " + plural(n, "prilog", "priloga", "priloga") : ""].filter(Boolean).join(" · ")}</span></span>${ic("next", "sp")}</button>`; };
const apptRow = r => { const v = get(r.vetc); return `<button data-appt="${r.id}"><span class="tag b">${dShort(r.date)}</span><span>${esc(r.time || "")} · ${v ? no(v.name) : L("Veterinar", "Vet")}${r.note ? `<br><span class="small mute" translate="no">${esc(r.note)}</span>` : ""}</span>${ic("next", "sp")}</button>`; };

export function vVeterinari() {
  const d = dog(), vs = vets(), mv = mainVet(d), sug = suggestions(dogs()), up = upcoming(d.id), miss = unlogged(d.id);
  const all = list("vet", r => r.dog === d.id && (vetOf(r) || r.why || r.done || r.cost || /^(visit|surgery|test)$/.test(r.kind))).sort(byDate), yr = String(new Date().getFullYear()), spent = costOf(list("vet", r => r.dog === d.id && (r.date || "").startsWith(yr)));
  vs.sort((a, b) => (mv && b.id === mv.id) - (mv && a.id === mv.id));
  const card = v => { const rs = vetRecs(v, d.id), sum = costOf(rs);
    return `<div class="card vcard"><button class="vhead" data-vetc="${v.id}"><span><b translate="no">${esc(v.name)}</b>${mv && mv.id === v.id ? ` <span class="tag b">${L("Matični", "Regular")}</span>` : ""}${v.people ? `<br><span class="small" translate="no">${esc(v.people)}</span>` : ""}<br><span class="small mute">${rs.length ? `${visits(rs.length)} · ${L("zadnji", "last")} ${rs[0].date ? dHR(rs[0].date) : "?"}${sum ? " · " + eur(sum) : ""}` : L("Još nema posjeta", "No visits yet")}</span></span>${ic("next", "sp")}</button>
     <div class="row wrapr">${call(v)}<button class="btn ghost sm" data-vet-for="${v.id}">${ic("plus")}${L("Zabilježi posjet", "Log a visit")}</button><button class="btn ghost sm" data-appt-for="${v.id}">${ic("cal")}${L("Termin", "Appointment")}</button></div></div>`; };
  return `<section class="sec"><div class="wrap"><div class="row wrapr"><h1>${L("Veterinari", "Vets")}</h1><span class="sp"><button class="btn" id="vcAdd">${ic("plus")}${L("Dodaj veterinara", "Add a vet")}</button></span></div>
  <p class="mute" style="max-width:680px">${L("Kontakti, termini i svaki posjet na jednom mjestu: što je bilo, što je rađeno, nalazi i računi. Sve se vidi i u Zdravlju i u Dnevniku.", "Contacts, appointments and every visit in one place: what was wrong, what was done, results and invoices. It all shows up in Health and in the Journal too.")}</p>
  ${miss.map(r => { const v = get(r.vetc); return `<div class="card row wrapr vmiss">${ic("cal")}<span class="grow"><b>${L("Kako je prošlo kod veterinara?", "How did the vet visit go?")}</b><br><span class="small mute">${dHR(r.date)}${v ? " · " + no(v.name) : ""}</span></span><button class="btn sm" data-appt-log="${r.id}">${L("Zabilježi posjet", "Log a visit")}</button><button class="btn ghost sm" data-appt-skip="${r.id}">${L("Nije ga bilo", "It didn’t happen")}</button></div>`; }).join("")}
  <div class="grid2" style="margin-top:16px"><div>
   ${vs.map(card).join("") || `<div class="card"><b>${L("Još nema veterinara.", "No vets yet.")}</b><p class="small mute">${L("Dodaj ambulantu kojoj ideš, dežurnu kliniku i specijaliste. Može ih biti koliko želiš.", "Add your regular clinic, the emergency clinic and any specialists. You can add as many as you like.")}</p></div>`}
   ${sug.length ? `<h3 style="margin-top:18px">${L("Iz tvojih zapisa", "From your entries")}</h3><p class="small mute">${L("Dodirni za spremanje kontakta; postojeći zapisi povezat će se sami.", "Tap to save the contact; existing entries link up on their own.")}</p><div class="chips">${sug.map((s, i) => `<button class="chip" data-vsug="${i}">${ic("plus")}${no(s.name)}</button>`).join("")}</div>` : ""}
  </div><div>
   ${up.length ? `<h2>${L("Dogovoreni termini", "Upcoming appointments")}</h2><div class="list" style="margin-bottom:20px">${up.map(apptRow).join("")}</div>` : ""}
   <h2>${L("Posjeti i zapisi", "Visits and entries")} · ${no(d.name)}</h2>${spent ? `<p class="small mute" id="vSpent">${L("Troškovi ove godine", "Spent this year")}: <b>${eur(spent)}</b></p>` : ""}
   <div class="list">${all.slice(0, 15).map(r => recRow(r, true)).join("") || `<p class="mute">${L("Još nema zapisa.", "No entries yet.")}</p>`}</div>
   <div class="row wrapr" style="margin-top:12px"><a class="btn ghost sm" href="#zdravlje">${ic("heart")}${L("Sve u Zdravlju", "Everything in Health")}</a><a class="btn ghost sm" href="#karta">${ic("doc")}${L("Karta za veterinara", "Vet card")}</a><button class="btn ghost sm" id="vcShare">${ic("qr")}${L("Pokaži veterinaru", "Show to the vet")}</button></div>
  </div></div>
  <p class="small mute" style="margin-top:20px">${L("Kontakti i posjeti spremaju se na tvoj uređaj, a uz sinkronizaciju i u Google Drive kućanstva. Veterinar ih ne vidi dok mu ih sam ne pokažeš ili pošalješ.", "Contacts and visits are stored on your device and, if you sync, in your household’s Google Drive. The vet doesn’t see them unless you show or send them.")}</p>
  </div></section>`;
}
export function bindVeterinari() {
  $("#vcShare").onclick = () => import("./vetshare.js").then(m => m.openVetShare());
  $("#vcAdd").onclick = () => editVet({}); const sug = suggestions(dogs());
  document.querySelectorAll("[data-vsug]").forEach(b => b.onclick = () => { const s = sug[+b.dataset.vsug]; editVet({name: s.name, phone: s.phone, alias: [s.raw]}); });
}
/* klikovi iz bilo kojeg dijela aplikacije (main.js → careEvents) */
export function vetEvents(ds) {
  if (ds.vetc) openVet(ds.vetc);
  else if (ds.vetFor) vetSheet({kind: "visit", vetId: ds.vetFor});
  else if (ds.appt) apptSheet(get(ds.appt));
  else if (ds.apptFor) apptSheet({vetc: ds.apptFor});
  else if (ds.apptLog) logAppt(get(ds.apptLog));
  else if (ds.apptSkip) { const r = get(ds.apptSkip); if (r) save(Object.assign({}, r, {x: true})); }
  else return false;
  return true;
}

export function openVet(id) {
  const v = get(id); if (!v) return; const d = dog(), many = dogs().length > 1, rs = vetRecs(v, d.id), sum = costOf(rs), isMain = (mainVet(d) || {}).id === id, web = v.web && webHref(v.web), up = upcoming(d.id).filter(r => r.vetc === id);
  const docs = rs.flatMap(r => (r.media || []).filter(x => get(x)));
  const row = (icon, l, html) => html ? `<div class="li">${ic(icon)}<span><span class="small mute">${l}</span><br>${html}</span></div>` : "";
  openSheet(v.name, `<div class="row wrapr"><h2 translate="no">${esc(v.name)}</h2>${isMain ? `<span class="tag b">${L("Matični", "Regular")}</span>` : ""}</div>
   <div class="row wrapr" style="margin-top:10px">${call(v, "btn")}${v.addr ? `<a class="btn ghost sm" href="${esc(mapHref(v.addr))}" target="_blank" rel="noopener">${ic("pin")}${L("Upute do adrese", "Directions")}</a>` : ""}${v.email ? `<a class="btn ghost sm" href="mailto:${esc(encodeURIComponent(v.email).replace("%40", "@"))}">${ic("send")}${L("E-mail", "Email")}</a>` : ""}${web ? `<a class="btn ghost sm" href="${esc(web)}" target="_blank" rel="noopener">${ic("ext")}Web</a>` : ""}</div>
   <div class="list" style="margin-top:12px">${row("user", L("Veterinar", "Vet"), v.people && no(v.people))}${row("phone", L("Telefon", "Phone"), v.phone && no(v.phone))}${row("alert", L("Hitni telefon", "Emergency phone"), v.phone24 && no(v.phone24))}${row("pin", L("Adresa", "Address"), v.addr && no(v.addr))}${row("timer", L("Radno vrijeme", "Opening hours"), v.hours && `<span translate="no" class="pre">${esc(v.hours)}</span>`)}${row("doc", L("Bilješka", "Note"), v.note && `<span translate="no" class="pre">${esc(v.note)}</span>`)}</div>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" data-vet-for="${id}">${ic("plus")}${L("Zabilježi posjet", "Log a visit")}</button><button class="btn ghost" data-appt-for="${id}">${ic("cal")}${L("Dogovori termin", "Add an appointment")}</button></div>
   ${up.length ? `<h3 style="margin-top:18px">${L("Dogovoreni termini", "Upcoming appointments")}</h3><div class="list">${up.map(apptRow).join("")}</div>` : ""}
   <h3 style="margin-top:18px">${L("Posjeti", "Visits")}${many ? " · " + no(d.name) : ""} (${rs.length})</h3>${sum ? `<p class="small mute">${L("Ukupno računi", "Invoices in total")}: <b>${eur(sum)}</b>${docs.length ? ` · ${docs.length} ${plural(docs.length, "prilog", "priloga", "priloga")}` : ""}</p>` : ""}
   <div class="list">${rs.map(r => recRow(r)).join("") || `<p class="mute">${L("Još nema posjeta", "No visits yet")}</p>`}</div>
   <div class="row wrapr" style="margin-top:18px">${isMain ? "" : `<button class="btn ghost sm" id="vcMain">${ic("star")}${L("Postavi kao matičnog za psa", "Make this the regular vet for")} ${no(d.name)}</button>`}<button class="btn ghost sm" id="vcEdit">${ic("gear")}${L("Uredi", "Edit")}</button><button class="btn ghost sm" id="vcDel">${ic("trash")}${L("Obriši", "Delete")}</button></div>`);
  $("#vcEdit").onclick = () => editVet(get(id));
  if ($("#vcMain")) $("#vcMain").onclick = () => { save(Object.assign({}, get(d.id), {vetId: id})); toast("check", L("Spremljeno", "Saved")); openVet(id); };
  $("#vcDel").onclick = async () => { if (!(await confirmBox(L("Obrisati kontakt? Posjeti, nalazi i računi ostaju u Zdravlju.", "Delete this contact? Visits, results and invoices stay in Health."), L("Obriši", "Delete")))) return;
    /* zapisi zadržavaju naziv ambulante */
    vetRecs(v).forEach(r => save(Object.assign({}, r, {vetId: "", clinic: v.name}), true)); dogs().filter(x => x.vetId === id).forEach(x => save(Object.assign({}, x, {vetId: ""}), true));
    save(Object.assign({}, get(id), {x: true})); closeSheet(); };
}

/* traženje pri dodavanju: prijedlozi iz službenog upisnika tijekom tipkanja; Google Maps se otvara tek na dodir */
const finder = q => `<div class="card vfind"><label class="f" for="vcQ">${L("Pronađi veterinara", "Find a vet")}</label>
   <input type="search" id="vcQ" role="combobox" aria-expanded="false" aria-controls="vcR" aria-autocomplete="list" autocomplete="off" maxlength="80" placeholder="${L("Naziv, mjesto ili ulica", "Name, town or street")}" value="${esc(q)}">
   <div id="vcR" class="list" role="listbox" aria-label="${L("Prijedlozi", "Suggestions")}"></div><p class="small mute" id="vcS" role="status"></p>
   <a class="btn ghost sm" id="vcG" target="_blank" rel="noopener">${ic("pin")}${L("Traži u Google Mapsu", "Search in Google Maps")}</a></div>`;
function bindFinder() {
  const q = $("#vcQ"), box = $("#vcR"), st = $("#vcS"), g = $("#vcG"); let reg = null, hits = [];
  const src = () => reg ? L("Izvor: Upisnik veterinarskih službi, Ministarstvo poljoprivrede (samo Hrvatska), stanje ", "Source: Croatian register of veterinary services, Ministry of Agriculture (Croatia only), as of ") + dHR(reg.date) : "";
  const added = h => { const v = vetByName(h.name); return v && (!v.addr || v.addr === h.addr) ? v : null; };   // više ambulanti ima isti naziv
  const draw = () => { if (!q.isConnected) return; const s = q.value.trim(); g.href = mapHref(s ? s + " " + L("veterinar", "vet") : L("veterinar u blizini", "vet near me")); hits = reg ? findVets(reg.items, s) : [];
    box.innerHTML = hits.map((h, i) => `<button type="button" role="option" aria-selected="false" data-vhit="${i}"><span translate="no"><b>${esc(h.name)}</b><br><span class="small mute">${esc([h.addr, h.phone].filter(Boolean).join(" · "))}</span></span>${added(h) ? `<span class="tag b sp">${L("Već dodan", "Already added")}</span>` : ic("plus", "sp")}</button>`).join("");
    q.setAttribute("aria-expanded", String(!!hits.length)); if (reg) st.textContent = s.length > 1 && !hits.length ? L("Nema ga u upisniku. Potraži ga u Google Mapsu pa podatke upiši niže.", "Not in the register. Look it up in Google Maps, then fill in the details below.") : src(); };
  const pick = i => { const h = hits[i], old = added(h); if (old) return openVet(old.id);
    ["name", "addr", "phone", "email", "web"].forEach(k => { $("#vc_" + k).value = h[k] || ""; });
    if (h.phone2) $("#vc_note").value = L("Drugi telefon: ", "Other phone: ") + h.phone2;
    q.value = ""; draw(); st.textContent = L("Podaci su upisani niže. Provjeri ih i spremi.", "The details are filled in below. Check them and save."); $("#vc_name").scrollIntoView({block: "center"}); $("#vc_phone").focus({preventScroll: true}); };
  q.oninput = draw; box.onclick = e => { const b = e.target.closest("[data-vhit]"); if (b) pick(+b.dataset.vhit); };
  /* strelice kroz prijedloge, Enter u polju bira prvi */
  const move = (e, d) => { const bs = [...box.children], n = bs.indexOf(document.activeElement) + d; e.preventDefault(); (n < 0 ? q : bs[Math.min(n, bs.length - 1)] || q).focus(); };
  q.parentElement.onkeydown = e => { if (e.key === "ArrowDown") move(e, 1); else if (e.key === "ArrowUp") move(e, document.activeElement === q ? 0 : -1); else if (e.key === "Enter" && e.target === q) { e.preventDefault(); if (hits.length) pick(0); } };
  draw(); st.textContent = L("Učitavam popis…", "Loading the list…");
  loadVets().then(r => { reg = r; draw(); }, () => { if (st.isConnected) st.textContent = L("Popis se nije učitao (nema interneta?). Podatke možeš upisati sam.", "The list didn’t load (no internet?). You can fill in the details yourself."); });
}

export function editVet(v) {
  const d = dog(), isNew = !v.id, isMain = isNew ? !mainVet(d) : d.vetId === v.id;
  const f = (k, l, type, ph, max = 120) => `<label class="f" for="vc_${k}">${l}</label><input type="${type}" id="vc_${k}" maxlength="${max}" autocomplete="off" placeholder="${esc(ph || "")}" value="${esc(v[k] || "")}"${k === "name" ? " required" : ""}>`;
  openSheet(isNew ? L("Novi veterinar", "New vet") : L("Uredi veterinara", "Edit vet"), `${isNew ? finder(v.name || "") : ""}<form id="vcF">
   ${f("name", L("Ambulanta ili klinika", "Practice or clinic"), "text")}${f("people", L("Ime veterinara (može i više njih)", "Vet’s name (one or more)"), "text")}
   <div class="two"><div>${f("phone", L("Telefon", "Phone"), "tel", "", 40)}</div><div>${f("phone24", L("Hitni ili dežurni telefon", "Emergency phone"), "tel", "", 40)}</div></div>
   <div class="two"><div>${f("email", L("E-mail", "Email"), "email")}</div><div>${f("web", L("Web-stranica", "Website"), "text", "", 200)}</div></div>
   ${f("addr", L("Adresa", "Address"), "text", "", 200)}
   <label class="f" for="vc_hours">${L("Radno vrijeme", "Opening hours")}</label><textarea id="vc_hours" rows="2" maxlength="300">${esc(v.hours || "")}</textarea>
   <label class="f" for="vc_note">${L("Bilješka (parkiranje, naručivanje, koga tražiti…)", "Note (parking, booking, who to ask for…)")}</label><textarea id="vc_note" rows="2" maxlength="1000">${esc(v.note || "")}</textarea>
   <label class="chk" style="margin-top:12px"><input type="checkbox" id="vcM" ${isMain ? "checked" : ""}><span>${L("Matični veterinar za psa", "Regular vet for")} ${no(d.name)}</span></label>
   <button class="btn" type="submit" style="margin-top:14px">${ic("check")}${L("Spremi", "Save")}</button></form>`);
  if (isNew) bindFinder();
  $("#vcF").onsubmit = e => { e.preventDefault(); const up = {}; ["name", "people", "phone", "phone24", "email", "web", "addr", "hours", "note"].forEach(k => up[k] = $("#vc_" + k).value.trim()); if (!up.name) return;
    const cur = v.id ? get(v.id) || v : v, alias = [...new Set([...(cur.alias || []), v.id && cur.name !== up.name ? cur.name : ""].filter(Boolean))];   // raniji naziv i dalje povezuje stare zapise
    const r = save(Object.assign({c: "vetc"}, cur, up, {alias})), on = $("#vcM").checked, dg = get(d.id);
    if (on && dg.vetId !== r.id) save(Object.assign({}, dg, {vetId: r.id})); else if (!on && dg.vetId === r.id) save(Object.assign({}, dg, {vetId: ""}));
    toast("check", L("Veterinar je spremljen", "Vet saved")); closeSheet(); };
}

/* dogovoreni termin: podsjetnik koji ide i u Google kalendar */
const APPT = "Termin kod veterinara";
export function apptSheet(r) {
  if (!r) return; const d = dog(), isNew = !r.id, vs = vets(), v = get(r.vetc), past = !isNew && r.date <= dkey(Date.now());
  openSheet(isNew ? L("Novi termin", "New appointment") : L("Termin kod veterinara", "Vet appointment"), `${!isNew && v ? `<div class="row wrapr"><h2 translate="no">${esc(v.name)}</h2>${call(v)}${v.addr ? `<a class="btn ghost sm" href="${esc(mapHref(v.addr))}" target="_blank" rel="noopener">${ic("pin")}${L("Upute do adrese", "Directions")}</a>` : ""}</div>` : ""}
   ${past ? `<button class="btn" style="margin-top:12px" data-appt-log="${r.id}">${ic("check")}${L("Zabilježi posjet", "Log a visit")}</button>` : ""}<form id="apF">
   <label class="f" for="apV">${L("Veterinar", "Vet")}</label><select id="apV" translate="no">${vs.map(x => `<option value="${x.id}" ${x.id === r.vetc ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
   <div class="two"><div><label class="f" for="apD">${L("Datum", "Date")}</label><input type="date" id="apD" value="${esc(r.date || dkey(Date.now() + DAY))}" required></div><div><label class="f" for="apT">${L("Vrijeme", "Time")}</label><input type="time" id="apT" value="${esc(r.time || "09:00")}" required></div></div>
   <label class="f" for="apN">${L("Razlog i pitanja za veterinara", "Reason and questions for the vet")}</label><textarea id="apN" rows="3" maxlength="600">${esc(r.note || "")}</textarea>
   <label class="f" for="apP">${L("Podsjeti me", "Remind me")}</label><select id="apP">${[[60, L("Sat prije", "1 hour before")], [120, L("2 sata prije", "2 hours before")], [1440, L("Dan prije", "The day before")], [0, L("U vrijeme termina", "At the time")]].map(o => `<option value="${o[0]}" ${o[0] === (r.pre ?? 120) ? "selected" : ""}>${o[1]}</option>`).join("")}</select>
   <div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">${ic("check")}${L("Spremi", "Save")}</button>${isNew ? "" : `<button class="btn ghost" type="button" id="apDel">${ic("trash")}${L("Obriši", "Delete")}</button>`}</div></form>`);
  if ($("#apDel")) $("#apDel").onclick = () => { save(Object.assign({}, r, {x: true})); closeSheet(); };
  $("#apF").onsubmit = e => { e.preventDefault(); save(Object.assign({c: "rem", dog: d.id, kind: "vet", title: APPT, days: [], active: true}, r, {vetc: $("#apV").value, date: $("#apD").value, time: $("#apT").value, note: $("#apN").value.trim(), pre: +$("#apP").value})); toast("check", L("Termin je spremljen", "Appointment saved")); closeSheet(); };
}
const logAppt = r => r && vetSheet({kind: "visit", vetId: r.vetc, date: r.date, why: r.note || "", appt: r.id});
