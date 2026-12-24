/* Moje kartice (#kartice): kartice vjernosti trgovina. Skeniraju se kamerom, sa slike ili upišu, a na blagajni se pokažu kao barkod ili QR.
   Zapis: card {name, code, fmt, note, used}. Broj ostaje na uređaju i, uz sinkronizaciju, u Google Driveu kućanstva; na poslužitelj ne ide ništa.
   Ne čita se stanje bodova. Kartica čiji se kod mijenja u aplikaciji trgovine ovdje ne radi (to piše korisniku). */
import { $, esc, list, get, save } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { canScan, scanBarcode, readBarcodeImage, qrRows, CARD_FORMATS } from "../barcode.js";
import { FORMATS, encode, normCard, barsPath } from "../code-draw.js";

const cards = () => list("card").sort((a, b) => (b.used || 0) - (a.used || 0) || (a.name || "").localeCompare(b.name || ""));
const changing = () => L("Kartice čiji se kod mijenja u aplikaciji trgovine ovdje neće raditi: snimljeni kod vrijedi kratko. Za njih na blagajni otvori aplikaciju trgovine.", "Cards whose code keeps changing in the shop’s app won’t work here: the saved code is only valid briefly. For those, open the shop’s app at the till.");

/* crtež koda; null ako se broj ne može zapisati u toj vrsti koda */
async function draw(c, max) {
  const label = esc(L("Kod kartice", "Card code") + " " + (c.name || "")), dpr = window.devicePixelRatio || 1, svg = (w, h, W, H, d) => `<svg role="img" aria-label="${label}" width="${W}" height="${H}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${d}</g></svg>`;
  if (c.fmt === "qr_code") {
    let rows; try { rows = await qrRows(c.code); } catch (e) { return null; }
    const n = rows.length + 8, k = Math.max(1, Math.floor(Math.min(max, 320) * dpr / n)) / dpr;
    return svg(n, n, n * k, n * k, rows.map((r, y) => `<path transform="translate(4 ${y + 4})" d="${barsPath(r)}"/>`).join(""));
  }
  const b = encode(c.fmt, c.code); if (!b) return null;
  const n = b.length + 20, fit = px => Math.floor(px * dpr / n) / dpr;   // cijeli broj piksela po crti, inače skener teže čita
  /* dug kod na uskom zaslonu crta se uspravno, da crte ne budu pretanke */
  const tall = Math.min(innerHeight * .6, 620), up = fit(max) < 1.4 && fit(tall) > fit(max), k = Math.max(1 / dpr, fit(up ? tall : Math.min(max, 520)));
  return up ? svg(1, n, 130, n * k, `<path transform="translate(1 10) rotate(90)" d="${barsPath(b)}"/>`) : svg(n, 1, n * k, 130, `<path transform="translate(10 0)" d="${barsPath(b)}"/>`);
}

export function vKartice() {
  const cs = cards();
  return `<section class="sec"><div class="wrap" style="max-width:900px"><div class="row wrapr"><h1>${L("Moje kartice", "My cards")}</h1><span class="sp"><button class="btn" id="cdAdd">${ic("plus")}${L("Dodaj karticu", "Add card")}</button></span></div>
   <p class="mute" style="max-width:640px">${L("Kartice vjernosti trgovina na jednom mjestu. Na blagajni dodirni karticu i pokaži kod.", "Your shop loyalty cards in one place. At the till, tap a card and show the code.")}</p>
   ${cs.length ? `<div class="list ccards" style="margin-top:14px">${cs.map(c => `<button data-card="${c.id}">${ic("tag")}<span translate="no">${esc(c.name)}${c.note ? `<br><span class="small mute">${esc(c.note)}</span>` : ""}</span>${ic("next", "sp")}</button>`).join("")}</div>`
    : `<div class="card" style="margin-top:14px"><b>${L("Još nema kartica.", "No cards yet.")}</b><p class="small mute">${L("Skeniraj barkod ili QR s plastične kartice, odaberi sliku kartice ili upiši broj.", "Scan the barcode or QR code on a plastic card, choose a picture of the card or type the number.")}</p></div>`}
   <p class="small mute" style="margin-top:14px">${changing()}</p>
   <p class="small mute">${L("Brojevi kartica spremaju se na tvoj uređaj, a uz sinkronizaciju i u Google Drive kućanstva, pa ih vide i ukućani. Na naš poslužitelj ne idu. Bodove i pogodnosti i dalje vodi trgovina.", "Card numbers are stored on your device and, if you sync, in your household’s Google Drive, so your household sees them too. They never go to our server. Points and benefits stay with the shop.")}</p>
  </div></section>`;
}
export function bindKartice() {
  $("#cdAdd").onclick = () => editCard({});
  document.querySelectorAll("[data-card]").forEach(b => b.onclick = () => openCard(b.dataset.card));
}

export async function openCard(id) {
  const c = get(id); if (!c) return; let lock = null, open = true;
  const free = () => { open = false; if (lock) lock.release().catch(() => {}); lock = null; };
  openSheet(c.name, `<div class="ccode" id="cdCode"></div><p class="ccnum" translate="no">${esc(c.code)}</p>${c.note ? `<p style="text-align:center" translate="no">${esc(c.note)}</p>` : ""}
   <p class="small mute" style="text-align:center">${L("Ako skener ne očita kod, pojačaj svjetlinu zaslona ili pročitaj broj prodavaču.", "If the scanner can’t read the code, turn up the screen brightness or read the number out to the cashier.")}</p>
   <div class="row wrapr" style="justify-content:center;margin-top:14px"><button class="btn ghost" id="cdEdit">${ic("gear")}${L("Uredi", "Edit")}</button><button class="btn ghost" id="cdDel">${ic("trash")}${L("Obriši", "Delete")}</button></div>`, {onClose: free});
  $("#cdEdit").onclick = () => { free(); editCard(c); };
  $("#cdDel").onclick = async () => { if (!(await confirmBox(L("Obrisati ovu karticu?", "Delete this card?"), L("Obriši", "Delete")))) return; save(Object.assign({}, get(id), {x: true})); closeSheet(); };
  save(Object.assign({}, c, {used: Date.now()}), true);   // zadnje korištena je prva na popisu
  const el = $("#cdCode"), html = await draw(c, el.clientWidth - 24);
  if (el.isConnected) el.innerHTML = html || `<p style="color:#16213a">${L("Ovaj kod ne možemo nacrtati. Provjeri vrstu koda pod „Uredi”.", "We can’t draw this code. Check the code type under “Edit”.")}</p>`;
  /* zaslon se ne gasi dok čekaš na blagajni */
  try { if (navigator.wakeLock) { const l = await navigator.wakeLock.request("screen"); if (open) lock = l; else l.release(); } } catch (e) {}
}

export function editCard(c) {
  const isNew = !c.id; let fmt = c.fmt || "", chosen = !!c.fmt, seq = 0;
  const names = [...new Set(list("shop").map(s => s.name).filter(Boolean))];
  openSheet(isNew ? L("Nova kartica", "New card") : L("Uredi karticu", "Edit card"), `<form id="cdF">
   <div class="row wrapr">${canScan() ? `<button class="btn" type="button" id="cdScan">${ic("camera")}${L("Skeniraj karticu", "Scan the card")}</button>` : ""}<label class="btn ghost">${ic("upload")}${L("Odaberi sliku", "Choose a picture")}<input type="file" accept="image/*" id="cdImg" hidden></label></div>
   <video id="cdV" playsinline muted style="width:100%;border-radius:14px;display:none;margin-top:8px"></video>
   <label class="f" for="cdName">${L("Trgovina ili naziv kartice", "Shop or card name")}</label><input type="text" id="cdName" list="cdShops" maxlength="60" value="${esc(c.name || "")}" required><datalist id="cdShops" translate="no">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
   <label class="f" for="cdNum">${L("Broj kartice", "Card number")}</label><input type="text" id="cdNum" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" value="${esc(c.code || "")}" required>
   <label class="f" for="cdFmt">${L("Vrsta koda", "Code type")}</label><select id="cdFmt" translate="no">${Object.entries(FORMATS).map(([k, n]) => `<option value="${k}" ${k === (fmt || "code_128") ? "selected" : ""}>${n}</option>`).join("")}</select>
   <label class="f" for="cdNote">${L("Bilješka (npr. na čije je ime)", "Note (e.g. whose name it’s in)")}</label><input type="text" id="cdNote" maxlength="120" value="${esc(c.note || "")}">
   <div class="ccode" id="cdPrev" hidden></div><p class="small mute" id="cdMsg" aria-live="polite"></p>
   <button class="btn" type="submit" style="margin-top:8px">${ic("check")}${L("Spremi karticu", "Save card")}</button>
   <p class="small mute" style="margin-top:12px">${changing()}</p></form>`);
  const num = $("#cdNum"), sel = $("#cdFmt"), prev = $("#cdPrev"), msg = $("#cdMsg");
  const read = () => { const n = normCard(num.value, chosen ? sel.value : ""); if (!chosen && n.code) sel.value = n.fmt; return n; };
  const show = async () => {
    const n = read(), my = ++seq; if (!n.code) { prev.hidden = true; msg.textContent = ""; return; }
    prev.hidden = false; const html = await draw(Object.assign({name: ""}, n), prev.clientWidth - 24); if (my !== seq || !prev.isConnected) return;
    prev.hidden = !html; prev.innerHTML = html || "";
    msg.textContent = html ? L("Usporedi s karticom: crte i broj trebaju izgledati isto.", "Compare it with the card: the bars and the number should look the same.") : L("Ovaj broj ne odgovara odabranoj vrsti koda. Provjeri broj ili odaberi drugu vrstu.", "This number doesn’t fit the chosen code type. Check the number or pick another type.");
  };
  const got = (code, f) => { const n = normCard(code, f); num.value = n.code; sel.value = n.fmt; chosen = true; show(); toast("check", L("Kod je očitan", "Code read")); if (!$("#cdName").value) $("#cdName").focus(); };
  if ($("#cdScan")) $("#cdScan").onclick = () => scanBarcode($("#cdV"), got, CARD_FORMATS);
  $("#cdImg").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const r = await readBarcodeImage(f).catch(() => null); if (!num.isConnected) return;
    if (r) got(r.code, r.fmt); else toast("alert", L("Na slici nema koda koji možemo pročitati. Izreži samo kod ili upiši broj.", "We can’t read a code in this picture. Crop it to just the code or type the number.")); };
  num.oninput = () => { if (isNew) chosen = false; show(); }; sel.onchange = () => { chosen = true; show(); }; show();
  $("#cdF").onsubmit = async e => {
    e.preventDefault(); const n = read(), name = $("#cdName").value.trim(), note = $("#cdNote").value.trim(); if (!n.code || !name) return;
    if (!(await draw(n, 300))) { toast("alert", L("Ovaj broj ne odgovara odabranoj vrsti koda", "This number doesn’t fit the chosen code type")); return; }
    if (isNew && list("card", x => x.code === n.code && x.name === name).length) { toast("alert", L("Ta kartica je već spremljena", "That card is already saved")); return; }
    save(Object.assign({c: "card"}, c.id ? get(c.id) || c : {}, {name, note, code: n.code, fmt: n.fmt})); toast("check", L("Kartica je spremljena", "Card saved")); closeSheet();
  };
}
