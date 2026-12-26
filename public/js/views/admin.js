/* Administracija: popis korisnika (uz njihov pristanak) i anonimna statistika korištenja; zatvorena beta: način (otvoreno /
   samo s pozivnicom), najveći broj novih korisnika, pozivnice (link: tko se prvi prijavi Googleom, dobiva mjesto), ručno
   dodavanje pristupa; prijave iz aplikacije. Zahtijeva ADMIN_TOKEN (Cloudflare Secret). */
import { $, esc, local } from "../core.js";
import { L, APP_NAME, LOCALE } from "../i18n.js";
import { ic, toast, confirmBox } from "../ui.js";

const TOK = () => local.get("admintok", "");
async function api(path, opt = {}) {
  const r = await fetch("/api/beta/" + path, Object.assign({}, opt, {headers: {"content-type": "application/json", authorization: "Bearer " + TOK()}}));
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), {status: r.status}); return j;
}
const HOSTS = [["paw-to-paw.com", "paw-to-paw.com"], ["paw-to-paw.geekranius.stream", "EN"], ["sapa-po-sapa.geekranius.stream", "HR"]];
if (/\./.test(location.hostname) && !HOSTS.some(h => h[0] === location.host)) HOSTS.unshift([location.host, location.host]);
const link = (code, host) => `https://${host || location.host}/?invite=${encodeURIComponent(code)}`;

export function vAdmin() {
  return `<section class="sec"><div class="wrap" style="max-width:860px"><h1>${L("Administracija", "Admin")}</h1>
   <p class="mute">${L(`Umjesto Googleovog popisa testnih korisnika: pošalji pozivnicu koliko god ljudi želiš, a mjesto dobiva tko se prvi prijavi Google računom. Ostali vide da su mjesta trenutno popunjena. Ukućani koje korisnik pozove u kućanstvo ne troše mjesto.`, `Instead of Google’s test user list: send an invitation to as many people as you like, and a place goes to whoever signs in with Google first. Everyone else sees that places are currently full. Household members invited by a user don’t use up a place.`)}</p>
   <div id="admBody">${TOK() ? `<p class="mute">${L("Učitavam…", "Loading…")}</p>` : tokenForm()}</div></div></section>`;
}
const tokenForm = () => `<form class="card w" id="admTokF" style="margin-top:14px"><label class="f" for="admTok">ADMIN_TOKEN</label><input type="password" id="admTok" autocomplete="off" required>
  <p class="small mute">${L("Token je Cloudflare Secret Workera. Sprema se samo na ovom uređaju.", "The token is the Worker’s Cloudflare Secret. It’s stored only on this device.")}</p><button class="btn" type="submit" style="margin-top:8px">${ic("key")}${L("Prijava", "Sign in")}</button></form>`;

async function load() {
  const box = $("#admBody"); if (!box) return;
  let d; try { d = await api("admin"); }
  catch (e) { if (e.status === 401) { local.set("admintok", ""); box.innerHTML = tokenForm() + `<p class="small" style="color:var(--coral)">${L("Token nije ispravan.", "The token isn’t valid.")}</p>`; bindToken(); return; } box.innerHTML = `<p class="mute">${esc(e.message)}</p>`; return; }
  const c = d.config, u = d.usage, al = Object.fromEntries((d.allow || []).map(x => [x.kind, x.n]));
  box.innerHTML = `
   <h2 style="margin-top:18px">${L("Korisnici", "Users")}</h2><div id="admUsers"><p class="mute small">${L("Učitavam…", "Loading…")}</p></div>
   <h2 style="margin-top:22px">${L("Korištenje (anonimno, 30 dana)", "Usage (anonymous, 30 days)")}</h2><div id="admUse"></div>
   <h2 style="margin-top:22px">${L("Zatvorena beta", "Closed beta")}</h2>
   <div class="card w" style="margin-top:14px"><h3>${L("Pristup", "Access")}</h3>
    <label class="chk"><input type="radio" name="admMode" value="invite" ${c.mode === "invite" ? "checked" : ""}><span><b>${L("Samo s pozivnicom", "Invitation only")}</b><br><span class="small mute">${L("Novi korisnici se moraju prijaviti Googleom; mjesto dobiva tko ima pozivnicu i stigne prvi.", "New users must sign in with Google; a place goes to whoever has an invitation and arrives first.")}</span></span></label>
    <label class="chk"><input type="radio" name="admMode" value="open" ${c.mode !== "invite" ? "checked" : ""}><span><b>${L("Otvoreno svima", "Open to everyone")}</b><br><span class="small mute">${L("Bez ograničenja; prijava Googleom nije obavezna.", "No limit; Google sign-in isn’t required.")}</span></span></label>
    <label class="f" for="admCap">${L("Najviše novih korisnika s pozivnicom", "Maximum new users with an invitation")}</label><input type="number" id="admCap" min="0" value="${esc(c.cap)}" style="max-width:140px">
    <p class="small" style="margin-top:8px"><b>${L("Zauzeto", "Taken")}: ${u.invite} / ${esc(c.cap)}</b> · ${L("ukućani", "household members")} ${u.household} · ${L("od prije", "existing users")} ${u.legacy} · ${L("dodani ručno", "added manually")} ${u.admin}${al.household ? ` · ${L("pozvanih ukućana koji se još nisu prijavili", "invited household members not signed in yet")} ${Math.max(0, al.household - u.household)}` : ""}</p>
    <button class="btn" id="admSave" style="margin-top:8px">${ic("check")}${L("Spremi", "Save")}</button></div>
   <div class="card w" style="margin-top:14px"><h3>${L("Nova pozivnica", "New invitation")}</h3>
    <div class="two"><div><label class="f" for="admSeats">${L("Broj mjesta", "Places")}</label><input type="number" id="admSeats" min="1" value="${Math.max(1, c.cap - u.invite) || 50}"></div><div><label class="f" for="admNote">${L("Bilješka (samo za tebe)", "Note (only for you)")}</label><input type="text" id="admNote" placeholder="${esc(L("npr. Facebook grupa", "e.g. Facebook group"))}"></div></div>
    <button class="btn" id="admNew" style="margin-top:10px">${ic("plus")}${L("Napravi pozivnicu", "Create invitation")}</button></div>
   <h2 style="margin-top:22px">${L("Pozivnice", "Invitations")}</h2>
   <div class="list">${(d.invites || []).map(i => `<div class="li" style="display:block"><div class="row wrapr"><b>${esc(i.note || i.code)}</b><span class="tag ${i.active ? "b" : ""}">${i.active ? L("aktivna", "active") : L("ugašena", "off")}</span><span class="sp small">${i.used} / ${i.seats} ${L("mjesta", "places")}</span></div>
     <div class="row wrapr" style="margin-top:6px">${HOSTS.map(([h, lg]) => `<button class="btn ghost sm" data-admcopy="${esc(link(i.code, h))}">${ic("copy")}${L("Kopiraj link", "Copy link")} ${lg}</button>`).join("")}${navigator.share ? `<button class="btn ghost sm" data-admshare="${esc(link(i.code))}">${ic("send")}${L("Podijeli", "Share")}</button>` : ""}
     <button class="btn ghost sm" data-admtoggle="${esc(i.code)}" data-on="${i.active ? 0 : 1}">${i.active ? L("Ugasi", "Turn off") : L("Uključi", "Turn on")}</button><button class="btn ghost sm" data-admdel="${esc(i.code)}">${ic("trash")}</button></div></div>`).join("") || `<p class="mute">${L("Još nema pozivnica.", "No invitations yet.")}</p>`}</div>
   <div class="card w" style="margin-top:18px"><h3>${L("Dodaj pristup ručno", "Grant access manually")}</h3><p class="small mute">${L("Za nekoga tko se treba prijaviti bez pozivnice (ne troši mjesto). Sprema se samo hash e-adrese.", "For someone who should sign in without an invitation (doesn’t use a place). Only a hash of the email address is stored.")}</p>
    <div class="row" style="gap:8px"><input type="email" id="admEmail" placeholder="ime@gmail.com" style="flex:1"><button class="btn" id="admAllow">${ic("plus")}${L("Dodaj", "Add")}</button></div></div>
   <h2 style="margin-top:22px">${L("Prijave iz aplikacije", "Reports from the app")}</h2><div id="admFb"><p class="mute small">${L("Učitavam…", "Loading…")}</p></div>
   <h2 style="margin-top:22px">${L("Mjesta za pse od korisnika", "Dog places from users")}</h2><div id="admPl"><p class="mute small">${L("Učitavam…", "Loading…")}</p></div>
   <button class="btn ghost sm" id="admOut" style="margin-top:14px">${L("Odjavi administraciju na ovom uređaju", "Sign out of admin on this device")}</button>`;
  $("#admSave").onclick = async () => { try { await api("admin/config", {method: "PUT", body: JSON.stringify({mode: document.querySelector("[name=admMode]:checked").value, cap: $("#admCap").value})}); toast("check", L("Spremljeno", "Saved")); load(); } catch (e) { toast("alert", e.message); } };
  $("#admNew").onclick = async () => { try { const r = await api("admin/invite", {method: "POST", body: JSON.stringify({seats: $("#admSeats").value, note: $("#admNote").value.trim()})}); await copy(link(r.code)); toast("check", L("Pozivnica napravljena, link kopiran", "Invitation created, link copied")); load(); } catch (e) { toast("alert", e.message); } };
  box.querySelectorAll("[data-admcopy]").forEach(b => b.onclick = async () => { await copy(b.dataset.admcopy); toast("check", L("Link kopiran", "Link copied")); });
  box.querySelectorAll("[data-admshare]").forEach(b => b.onclick = () => navigator.share({title: APP_NAME, text: L(`Pozivam te u zatvorenu betu aplikacije ${APP_NAME}. Broj mjesta je ograničen: tko se prvi prijavi, ulazi.`, `You’re invited to the closed beta of ${APP_NAME}. Places are limited: first come, first served.`), url: b.dataset.admshare}).catch(() => {}));
  box.querySelectorAll("[data-admtoggle]").forEach(b => b.onclick = async () => { await api("admin/invite/" + b.dataset.admtoggle, {method: "PUT", body: JSON.stringify({active: b.dataset.on === "1"})}).catch(e => toast("alert", e.message)); load(); });
  box.querySelectorAll("[data-admdel]").forEach(b => b.onclick = async () => { if (!await confirmBox(L("Obrisati pozivnicu? Tko je već ušao, ostaje.", "Delete the invitation? People who already joined keep access."), L("Obriši", "Delete"))) return; await api("admin/invite/" + b.dataset.admdel, {method: "DELETE"}).catch(e => toast("alert", e.message)); load(); });
  $("#admAllow").onclick = async () => { try { await api("admin/allow", {method: "POST", body: JSON.stringify({email: $("#admEmail").value.trim()})}); $("#admEmail").value = ""; toast("check", L("Dodano", "Added")); load(); } catch (e) { toast("alert", e.message); } };
  $("#admOut").onclick = () => { local.set("admintok", ""); window.APP.render(); };
  loadFb(); loadUsers(); loadPlaces();
}
/* korisnici koji su pristali na popis + anonimni zbrojevi korištenja */
const day = t => new Date(t).toLocaleDateString(LOCALE, {day: "numeric", month: "numeric", year: "2-digit"});
async function loadUsers() {
  const box = $("#admUsers"), ub = $("#admUse"); if (!box) return;
  try {
    const r = await fetch("/api/users/admin", {headers: {authorization: "Bearer " + TOK()}}), j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    box.innerHTML = `<p class="small"><b>${j.total}</b> ${L("u popisu", "on the list")} · ${L("s e-adresom", "with email")} ${j.withEmail} · ${L("aktivni u 7 dana", "active in 7 days")} ${j.active7} · E-mail: ${j.mail ? "✓" : "✗"}</p>` +
      ((j.users || []).length ? `<div class="list">${j.users.map(u => `<div class="li" style="display:block"><div class="row wrapr"><b translate="no">${esc(u.name || u.gname || "—")}</b>${u.email ? `<a class="small" href="mailto:${esc(u.email)}" translate="no">${esc(u.email)}</a>` : ""}<span class="sp tag">${esc(u.lang || "")}${u.country ? " · " + esc(u.country) : ""}</span></div>
        <p class="small mute" style="margin:4px 0 0">${ic("paw")} <span translate="no">${u.dogs.length ? u.dogs.map(d => esc(d.name) + (d.breed ? ` (${esc(d.breed)})` : "")).join(", ") : "—"}</span> · ${L("od", "since")} ${day(u.first)} · ${L("zadnje", "last")} ${day(u.last)}${u.signins ? ` · Google ${u.signins}×` : ""}${u.pwa ? ` · ${L("instalirano", "installed")}` : ""} · <span translate="no">${esc(u.device || "")} · ${esc(u.host || "")}</span>
        <button class="btn ghost sm" data-admudel="${esc(u.uid)}" style="margin-left:6px" aria-label="${L("Obriši zapis", "Delete entry")}">${ic("trash")}</button></p></div>`).join("")}</div>` : `<p class="mute">${L("Još nitko nije u popisu.", "Nobody is on the list yet.")}</p>`);
    box.querySelectorAll("[data-admudel]").forEach(b => b.onclick = async () => { if (!await confirmBox(L("Obrisati zapis korisnika s poslužitelja?", "Delete this user’s entry from the server?"), L("Obriši", "Delete"))) return;
      await fetch("/api/users/admin/" + b.dataset.admudel, {method: "DELETE", headers: {authorization: "Bearer " + TOK()}}).catch(() => {}); loadUsers(); });
    const u = j.usage || {days: [], sums: []}, max = Math.max(1, ...u.days.map(x => x.n)), grp = pre => u.sums.filter(x => x.k.startsWith(pre)).slice(0, 14);
    const pills = (pre, title) => { const a = grp(pre); return a.length ? `<p class="small" style="margin:10px 0 4px"><b>${title}</b></p><div class="row wrapr" style="gap:6px">${a.map(x => `<span class="tag" translate="no">${esc(x.k.slice(pre.length))} ${x.n}</span>`).join("")}</div>` : ""; };
    ub.innerHTML = u.days.length || u.sums.length ? `<div class="card w">${u.days.length ? `<p class="small mute" style="margin:0 0 6px">${L("Aktivni uređaji po danu", "Active devices per day")}</p><div class="usebars" role="img" aria-label="${L("Aktivni uređaji po danu", "Active devices per day")}">${u.days.map(x => `<i style="height:${Math.max(4, Math.round(x.n / max * 60))}px" title="${esc(x.day)}: ${x.n}"></i>`).join("")}</div>` : ""}
      ${pills("r:", L("Dijelovi aplikacije (uređaj-dani)", "App sections (device-days)"))}${pills("f:", L("Radnje", "Actions"))}${pills("lang:", L("Jezik", "Language"))}${pills("plat:", L("Platforma", "Platform"))}${pills("pwa:", L("Instalirano (1) / u pregledniku (0)", "Installed (1) / in the browser (0)"))}</div>`
      : `<p class="mute small">${L("Još nema anonimnih podataka o korištenju.", "No anonymous usage data yet.")}</p>`;
  } catch (e) { box.innerHTML = `<p class="mute small">${esc(e.message)}</p>`; }
}
/* prijave (rezerva ako GitHub ili e-mail ne rade): s kontaktom, vidi samo administrator */
async function loadFb() {
  const box = $("#admFb"); if (!box) return;
  try {
    const r = await fetch("/api/feedback/admin", {headers: {authorization: "Bearer " + TOK()}}), j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    const kind = {bug: L("Problem", "Problem"), idea: L("Prijedlog", "Idea"), partner: L("Suradnja", "Partnership")};
    box.innerHTML = `<p class="small mute">GitHub: ${j.github ? "✓" : "✗"} · E-mail: ${j.mail ? "✓" : "✗"}</p>` + ((j.items || []).length ? `<div class="list">${j.items.map(x => `<div class="li" style="display:block"><div class="row wrapr"><b>${esc(x.title)}</b><span class="tag ${x.state === "closed" ? "b" : ""}">${esc(kind[x.kind] || x.kind)}</span></div>
      <p class="small mute" style="margin:4px 0 0">${new Date(x.at).toLocaleString(LOCALE)}${x.org ? " · " + esc(x.org) : ""}${x.contact ? ` · <a href="mailto:${esc(x.contact)}">${esc(x.contact)}</a>` : ""}${x.issue ? ` · <a href="https://github.com/geekranius/sapa-po-sapa-arhiva/issues/${x.issue}" target="_blank" rel="noopener">#${x.issue}</a>` : ` · ${L("bez GitHub issuea", "no GitHub issue")}`}${x.mailed ? "" : ` · ${L("e-mail nije poslan", "email not sent")}`}</p></div>`).join("")}</div>` : `<p class="mute">${L("Još nema prijava.", "No reports yet.")}</p>`);
  } catch (e) { box.innerHTML = `<p class="mute small">${esc(e.message)}</p>`; }
}
/* mjesta koja su dodali korisnici: potvrda ili brisanje */
async function loadPlaces() {
  const box = $("#admPl"); if (!box) return; const call = (p = "", method = "GET") => fetch("/api/places/admin" + p, {method, headers: {authorization: "Bearer " + TOK()}});
  try {
    const r = await call(), j = await r.json(); if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
    const ph = (j.photos || []).map(x => `<div class="card w" style="margin-bottom:10px"><img data-admimg="${esc(x.id)}" alt="" style="max-width:100%;max-height:260px;border-radius:12px"><p class="small" style="margin:6px 0"><span translate="no">${esc(x.name ? x.name + ", " + x.city : x.pid)}</span> · <a href="/mjesta/m/${esc(x.pid)}" target="_blank" rel="noopener">${L("Mjesto", "Place")}</a> · ${day(x.at)} · ${x.ok ? L("javna", "public") : L("čeka odobrenje", "waiting for approval")}</p>
      <div class="row wrapr">${x.ok ? "" : `<button class="btn sm" data-admplok="photo/${esc(x.id)}">${ic("check")}${L("Odobri sliku", "Approve photo")}</button>`}<button class="btn ghost sm" data-admpldel="photo/${esc(x.id)}">${ic("trash")}${L("Obriši", "Delete")}</button></div></div>`).join("");
    box.innerHTML = ph + ((j.items || []).length ? `<div class="list">${j.items.map(x => `<div class="li" style="display:block"><div class="row wrapr"><b translate="no">${esc(x.name)}, ${esc(x.city)}</b><span class="tag ${x.ok ? "b" : ""}">${x.ok ? L("provjereno", "checked") : L("nije provjereno", "not checked")}</span>${x.gone ? `<span class="tag">${L("prijave", "reports")}: ${x.gone}</span>` : ""}</div>
      <p class="small mute" style="margin:4px 0"><span translate="no">${esc(x.note || "")}</span> ${day(x.at)} · <a href="https://www.openstreetmap.org/?mlat=${+x.lat}&mlon=${+x.lon}#map=18/${+x.lat}/${+x.lon}" target="_blank" rel="noopener">${L("Karta", "Map")}</a></p>
      <div class="row wrapr">${x.ok ? "" : `<button class="btn ghost sm" data-admplok="${esc(x.id)}">${ic("check")}${L("Potvrdi", "Confirm")}</button>`}<button class="btn ghost sm" data-admpldel="${esc(x.id)}">${ic("trash")}${L("Obriši", "Delete")}</button></div></div>`).join("")}</div>` : `<p class="mute">${L("Još nema dodanih mjesta.", "No places added yet.")}</p>`);
    box.querySelectorAll("[data-admimg]").forEach(async i => { const q = await call("/../photo/" + i.dataset.admimg).catch(() => null); if (q && q.ok) i.src = URL.createObjectURL(await q.blob()); });
    const act = async (id, method) => { const q = await call("/" + id, method).catch(() => null); if (!q || !q.ok) toast("alert", L("Nije uspjelo", "That didn’t work")); loadPlaces(); };
    box.querySelectorAll("[data-admplok]").forEach(b => b.onclick = () => act(b.dataset.admplok, "PUT"));
    box.querySelectorAll("[data-admpldel]").forEach(b => b.onclick = async () => { if (await confirmBox(b.dataset.admpldel.startsWith("photo") ? L("Obrisati sliku?", "Delete this photo?") : L("Obrisati mjesto s karte za sve korisnike?", "Delete this place from the map for all users?"), L("Obriši", "Delete"))) act(b.dataset.admpldel, "DELETE"); });
  } catch (e) { box.innerHTML = `<p class="mute small">${esc(e.message)}</p>`; }
}
async function copy(txt) { try { await navigator.clipboard.writeText(txt); } catch (e) { toast("alert", txt); } }
function bindToken() { const f = $("#admTokF"); if (f) f.onsubmit = e => { e.preventDefault(); local.set("admintok", $("#admTok").value.trim()); $("#admBody").innerHTML = `<p class="mute">${L("Učitavam…", "Loading…")}</p>`; load(); }; }
export function bindAdmin() { if (TOK()) load(); else bindToken(); }
