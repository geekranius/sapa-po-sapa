/* „Pokaži veterinaru”: privremena karta psa preko QR koda ili poveznice, 24 sata.
   Vlasnik bira što dijeli; sadržaj se šifrira ovdje, a ključ ide samo u poveznicu iza znaka #. Poslužitelj: functions/api/vetview.js. */
import { $, esc, list, get, dog, local, blobs, dkey, hm, dHR, dShort, num, DAY } from "../core.js";
import { L, t, breedName, isEn, APP_NAME } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, confirmBox } from "../ui.js";
import { sysShare } from "../share.js";
import { qrRows } from "../barcode.js";
import { barsPath } from "../code-draw.js";
import { rxList, signsTxt } from "./foods.js";
import { vets, vetName, vetText, mainVet, byDate } from "../vet-core.js";
import { MOODS } from "./journal.js";
import { rand, seal } from "../vet-crypt.js";

const API = "/api/vetview/", MAX_FILE = 1499900, MAX_FILES = 5;
const all = () => { const o = local.get("vetshare", {}); for (const k in o) if (!(o[k].exp > Date.now())) delete o[k]; return o; };
const put = (id, v) => { const o = all(); if (v) o[id] = v; else delete o[id]; local.set("vetshare", o); };
const own = (s, path = "", o = {}) => fetch(API + s.id + path, Object.assign({}, o, {headers: {authorization: "Bearer " + s.own}}));
const until = e => L("Vrijedi do ", "Works until ") + dShort(e) + L(" u ", " at ") + hm(e);

/* [ključ, naziv, unaprijed označeno] */
const PARTS = () => [["warn", L("Alergije, kronična stanja i terapija", "Allergies, ongoing conditions and medication"), 1], ["prev", L("Cijepljenja i zaštita od nametnika", "Vaccinations and parasite control"), 1], ["med", L("Lijekovi", "Medicines"), 1], ["visits", L("Pregledi, zahvati i nalazi (tekst)", "Check-ups, procedures and results (text)"), 1], ["weight", L("Težina", "Weight"), 1], ["food", L("Podnošenje hrane", "Food tolerance"), 1],
  ["mood", L("Dnevnik stanja, zadnjih 30 dana", "Mood journal, last 30 days"), 0], ["owner", L("Podaci vlasnika i osiguranje", "Owner details and insurance"), 0]];
/* samo odabrano ulazi u kartu; naziv zapisa i oznake na jeziku vlasnika */
export function buildCard(d, on) {
  const recs = list("vet", r => r.dog === d.id).sort(byDate), pick = ks => recs.filter(r => ks.includes(r.kind)).slice(0, 40);
  const base = r => ({kind: r.kind, title: t(r.title || ""), date: r.date || "", due: r.due || "", product: r.product || "", batch: r.batch || "", clinic: vetName(r)});
  const c = {v: 1, lang: isEn ? "en" : "hr", at: Date.now(), dog: {name: d.name, breed: breedName(d.breed || ""), sex: d.sex || "", neut: !!d.neut, birth: d.birth ? dkey(d.birth) : "", color: d.color || "", chip: d.chip || "", passport: d.passport || "", vet: vetText(d)}, on: Object.keys(on).filter(k => on[k])};
  if (on.warn) c.warn = {allergies: d.allergies || "", conditions: d.conditions || ""};
  if (on.prev) c.prev = pick(["vaccine", "flea", "collar", "deworm"]).map(r => Object.assign(base(r), {old: !!r.doneNext}));
  if (on.med) c.med = pick(["med"]).map(r => Object.assign(base(r), {why: r.why || "", advice: r.advice || "", notes: r.notes || ""}));
  if (on.visits) c.visits = pick(["visit", "surgery", "test"]).map(r => Object.assign(base(r), {why: r.why || "", done: r.done || "", dx: r.dx || "", advice: r.advice || "", notes: r.notes || ""}));
  if (on.weight) c.weight = list("weight", r => r.dog === d.id).sort((a, b) => a.at - b.at).slice(-60).map(r => ({date: dkey(r.at), kg: r.kg, bcs: r.bcs || 0}));
  if (on.food) c.food = rxList(d.id).slice(0, 20).map(r => ({date: r.date, food: (get(r.food) || {}).name || "", signs: signsTxt(r), note: r.note || ""}));
  if (on.mood) c.mood = list("mood", r => r.dog === d.id && r.day >= dkey(Date.now() - 30 * DAY)).sort((a, b) => b.day.localeCompare(a.day)).map(r => ({date: r.day, mood: MOODS[r.mood - 1] ? t(MOODS[r.mood - 1][1]) : "", tags: (r.tags || []).map(x => t(x)).join(", "), note: r.note || ""}));
  if (on.owner) c.owner = {contact: d.owner || "", insurance: d.insurance || ""};
  return c;
}
/* fotografije i PDF-ovi nalaza; računi su na kraju i jasno označeni */
const files = d => list("vet", r => r.dog === d.id && !r.pp).sort(byDate).flatMap(r => (r.media || []).map(id => ({m: get(id), r, inv: (r.inv || []).includes(id)}))).filter(x => x.m && (x.m.kind === "img" || (x.m.kind === "file" && /pdf/.test(x.m.mime || "")))).sort((a, b) => a.inv - b.inv).slice(0, 30);

export function openVetShare() {
  const d = dog(), s = all()[d.id]; if (s) return showShare(d, s);
  const fs = files(d), size = m => num(Math.max(.1, (m.size || 0) / 1048576), 1) + " MB";
  openSheet(L("Pokaži veterinaru", "Show to the vet"), `<p>${L("Veterinar skenira kod ili otvori poveznicu i u svom pregledniku vidi kartu psa. Ne treba mu ni aplikacija ni račun. Pristup prestaje nakon 24 sata.", "The vet scans the code or opens the link and sees your dog’s card in their browser. They need no app or account. Access ends after 24 hours.")}</p>
   <h3 style="margin-top:14px">${L("Što dijeliš", "What you share")}</h3><p class="small mute">${L("Ime, pasmina, dob, čip i putovnica psa uvijek su na karti.", "Your dog’s name, breed, age, microchip and passport are always on the card.")}</p>
   ${PARTS().map(p => `<label class="chk"><input type="checkbox" data-vsp="${p[0]}" ${p[2] ? "checked" : ""}><span>${p[1]}</span></label>`).join("")}
   ${fs.length ? `<h3 style="margin-top:14px">${L("Nalazi i slike", "Results and pictures")}</h3><p class="small mute">${L(`Po želji, najviše ${MAX_FILES}, svaki do 1,4 MB.`, `Optional, up to ${MAX_FILES}, each up to 1.4 MB.`)}</p>${fs.map(x => { const big = (x.m.size || 0) > MAX_FILE; return `<label class="chk"><input type="checkbox" data-vsf="${esc(x.m.id)}" ${big ? "disabled" : ""}><span><span translate="no">${esc(t(x.r.title || ""))}</span> · ${x.r.date ? dHR(x.r.date) : ""}<br><span class="small mute">${x.inv ? L("Račun", "Invoice") : /pdf/.test(x.m.mime || "") ? "PDF" : L("Fotografija", "Photo")} · ${size(x.m)}${big ? " · " + L("prevelik", "too large") : ""}</span></span></label>`; }).join("")}` : ""}
   <button class="btn" id="vsGo" style="margin-top:16px">${ic("send")}${L("Napravi kod na 24 sata", "Create a 24-hour code")}</button>
   <p class="small mute" style="margin-top:12px">${L("Podaci se šifriraju na ovom uređaju i brišu s poslužitelja kad pristup istekne ili ga prekineš. Mi ih ne možemo pročitati. Tko ima poveznicu, može otvoriti kartu dok traje, a ono što veterinar ispiše ili spremi ostaje njemu.", "The data is encrypted on this device and deleted from the server when access expires or you end it. We can’t read it. Anyone with the link can open the card while it’s active, and whatever the vet prints or saves stays with them.")}</p>`);
  const fb = [...document.querySelectorAll("[data-vsf]")];
  fb.forEach(b => b.onchange = () => { if (fb.filter(x => x.checked).length > MAX_FILES) { b.checked = false; toast("alert", L(`Najviše ${MAX_FILES} priloga`, `Up to ${MAX_FILES} attachments`)); } });
  $("#vsGo").onclick = async e => {
    const btn = e.currentTarget, on = {}; document.querySelectorAll("[data-vsp]").forEach(x => on[x.dataset.vsp] = x.checked); btn.disabled = true;
    const s = {id: rand(18), own: rand(32), key: rand(32)};
    try {
      const card = buildCard(d, on), parts = []; card.files = [];
      for (const b of fb.filter(x => x.checked)) { const m = get(b.dataset.vsf), blob = m && (await blobs.get(m.id) || (window.SYNC && await window.SYNC.fetchMedia(m.id)));
        if (!blob) throw new Error(L("Jedan prilog nije dostupan na ovom uređaju. Makni ga s popisa.", "One attachment isn’t available on this device. Untick it."));
        if (blob.size > MAX_FILE) throw new Error(L("Jedan prilog je prevelik. Makni ga s popisa.", "One attachment is too large. Untick it."));
        const r = fs.find(x => x.m.id === m.id).r; parts.push(new Uint8Array(await blob.arrayBuffer())); card.files.push({type: m.kind === "img" ? "image/jpeg" : "application/pdf", title: t(r.title || ""), date: r.date || ""}); }
      /* karta (dio 0) ide zadnja: dok nije sve stiglo, poveznica ne radi */
      const send = async (n, bytes) => { const r = await own(s, "/" + n, {method: "PUT", body: await seal(s.key, n, bytes)}); if (!r.ok) throw new Error(r.status === 429 ? L("Previše pokušaja. Pokušaj ponovno za sat vremena.", "Too many attempts. Try again in an hour.") : L("Slanje nije uspjelo. Pokušaj ponovno.", "Sending failed. Try again.")); s.exp = (await r.json()).exp; };
      for (let i = 0; i < parts.length; i++) await send(i + 1, parts[i]);
      await send(0, new TextEncoder().encode(JSON.stringify(card)));
      put(d.id, s); showShare(d, s);
    } catch (err) { own(s, "", {method: "DELETE"}).catch(() => {}); btn.disabled = false; toast("alert", err instanceof TypeError ? L("Nema veze s internetom. Pokaži kartu na mobitelu ili je ispiši.", "No internet connection. Show the card on your phone or print it.") : err.message); }
  };
}
export const shareUrl = s => `${location.origin}/vet#${s.id}.${s.key}`;
async function showShare(d, s) {
  const url = shareUrl(s), main = mainVet(d), vs = vets().filter(v => v.email).sort((a, b) => (main && b.id === main.id) - (main && a.id === main.id));
  const subj = L(`Karta psa: ${d.name}`, `Dog card: ${d.name}`), txt = L(`Karta psa ${d.name} iz aplikacije ${APP_NAME}. Otvara se u pregledniku i vrijedi do ${dShort(s.exp)} u ${hm(s.exp)}:`, `${d.name}’s card from the ${APP_NAME} app. It opens in the browser and works until ${dShort(s.exp)} at ${hm(s.exp)}:`) + "\n" + url;
  openSheet(L("Pokaži veterinaru", "Show to the vet"), `<div class="ccode" id="vsQr"></div><p style="text-align:center;margin-top:12px"><b>${esc(until(s.exp))}</b><br><span class="small mute" id="vsSt" aria-live="polite">${L("Veterinar skenira kod kamerom mobitela ili tableta.", "The vet scans the code with a phone or tablet camera.")}</span></p>
   <h3 style="margin-top:14px">${L("Za računalo u ordinaciji", "For the practice’s computer")}</h3>
   <div class="row wrapr" style="margin-top:8px">${(vs.length ? vs.slice(0, 3) : [null]).map(v => `<a class="btn ghost sm" data-vsmail href="mailto:${v ? encodeURIComponent(v.email).replace("%40", "@") : ""}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(txt)}">${ic("send")}${L("Pošalji e-mailom", "Send by email")}${v ? `: <span translate="no">${esc(v.name)}</span>` : ""}</a>`).join("")}<button class="btn ghost sm" id="vsShare">${ic("share")}${L("Podijeli poveznicu", "Share the link")}</button><button class="btn ghost sm" id="vsCopy">${ic("copy")}${L("Kopiraj", "Copy")}</button></div>
   <p class="small mute" style="margin-top:12px">${L("Karta pokazuje stanje iz trenutka kad je kod napravljen. Za novije podatke prekini pristup i napravi novi kod.", "The card shows the data as it was when the code was created. For newer data, end access and create a new code.")}</p>
   <div class="row wrapr" style="margin-top:14px"><a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${ic("ext")}${L("Što veterinar vidi", "What the vet sees")}</a><button class="btn ghost" id="vsEnd">${ic("x")}${L("Prekini pristup", "End access")}</button></div>`);
  $("#vsShare").onclick = () => sysShare(txt).catch(() => {});
  $("#vsCopy").onclick = () => navigator.clipboard.writeText(url).then(() => toast("check", L("Kopirano", "Copied")), () => toast("alert", L("Kopiranje nije uspjelo", "Copying failed")));
  $("#vsEnd").onclick = async () => { if (!(await confirmBox(L("Prekinuti pristup? Poveznica odmah prestaje raditi.", "End access? The link stops working right away."), L("Prekini pristup", "End access")))) return;
    if (await endShare(d.id)) { toast("check", L("Pristup je prekinut", "Access ended")); closeSheet(); } else toast("alert", L("Nema veze s poslužiteljem, pristup još traje. Pokušaj ponovno.", "Can’t reach the server, access is still active. Try again.")); };
  const el = $("#vsQr"), rows = await qrRows(url), n = rows.length + 8, w = Math.min(el.clientWidth - 24, 340);
  if (el.isConnected) el.innerHTML = `<svg role="img" aria-label="${L("QR kod za veterinara", "QR code for the vet")}" width="${w}" height="${w}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rows.map((r, y) => `<path transform="translate(4 ${y + 4})" d="${barsPath(r)}"/>`).join("")}</g></svg>`;
  /* je li otvoreno (samo vrijeme prvog otvaranja) */
  const st = async () => { const x = $("#vsSt"); if (!x || !x.isConnected) return; try { const r = await own(s);
    if (r.status === 404) { put(d.id, null); if (x.isConnected) { x.textContent = L("Pristup je završio. Napravi novi kod.", "Access has ended. Create a new code."); el.remove(); } return; }
    const j = await r.json(); if (r.ok && j.opened && x.isConnected) { x.textContent = L("Karta je otvorena u ", "The card was opened at ") + hm(j.opened); return; } } catch (e) {} setTimeout(st, 5000); };
  st();
}
/* true kad je poslužitelj potvrdio brisanje (ili pristupa više nema) */
export async function endShare(dogId) { const s = all()[dogId]; if (!s) return true; try { const r = await own(s, "", {method: "DELETE"}); if (!r.ok) return false; put(dogId, null); return true; } catch (e) { return false; } }
export const endAllShares = () => Promise.all(Object.keys(all()).map(endShare));
export const shareActive = d => !!all()[d.id];
