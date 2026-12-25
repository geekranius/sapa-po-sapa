/* Veterinari kućanstva: zajednička pravila (popis, kojem veterinaru pripada zapis, iznosi, dogovoreni termini).
   Zapisi: vetc {name, people, phone, phone24, email, web, addr, hours, note, alias: [raniji nazivi]} za sve pse;
   posjet je obična stavka zdravlja (c: "vet") s poljima vetId, why, done, dx, advice, cost i inv (prilozi koji su računi);
   matični veterinar je dog.vetId; dogovoreni termin je podsjetnik (c: "rem") s poljem vetc.
   Ostaje na uređaju i u Driveu kućanstva; na poslužitelj aplikacije ne ide. */
import { list, get, norm, dkey, isEn } from "./core.js";
import { money } from "./price-core.js";

const key = s => norm(s).replace(/[^a-z0-9]+/g, " ").trim();
export const vets = () => list("vetc").sort((a, b) => (a.name || "").localeCompare(b.name || ""));
const names = v => [v.name, ...(v.alias || [])].map(key).filter(Boolean);
/* stariji zapisi, putovnica i AI imaju samo naziv ambulante: pripadaju veterinaru istog (ili ranijeg) naziva */
export const vetByName = s => { const k = key(s); return k ? vets().find(v => names(v).includes(k)) || null : null; };
export const vetOf = r => (r.vetId && get(r.vetId)) || vetByName(r.clinic);
export const vetName = r => { const v = vetOf(r); return v ? v.name : r.clinic || ""; };
export const mainVet = d => (d.vetId && get(d.vetId)) || null;
/* matični veterinar kao tekst (karta, AI, pretraga); bez spremljenog kontakta ostaje ranije upisani tekst */
export const vetText = d => { const v = mainVet(d); return v ? [v.name, v.people, v.phone].filter(Boolean).join(", ") : d.vet || ""; };
export const byDate = (a, b) => (b.date || "").localeCompare(a.date || "");
export const vetRecs = (v, dogId) => list("vet", r => (!dogId || r.dog === dogId) && (vetOf(r) || {}).id === v.id).sort(byDate);
export const eur = n => money(n, "EUR", isEn);
export const costOf = rs => rs.reduce((a, r) => a + (+r.cost || 0), 0);
export const telHref = s => "tel:" + String(s || "").replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
export const webHref = s => { try { const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (e) { return ""; } };
export const mapHref = s => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s);
/* nazivi iz zapisa koji još nemaju kontakt: [{raw, name, phone}] */
export function suggestions(dogs) {
  const seen = new Set(), out = [];
  for (const raw of [...dogs.filter(d => !mainVet(d)).map(d => d.vet), ...list("vet").sort(byDate).map(r => vetOf(r) ? "" : r.clinic)]) {
    const k = key(raw); if (!k || seen.has(k) || vetByName(raw)) continue; seen.add(k);
    const ph = String(raw).match(/\+?\d[\d\s/().-]{5,}\d/), name = (ph ? raw.replace(ph[0], " ") : raw).replace(/\b(tel|telefon|mob|phone)\b\.?:?/gi, " ").replace(/\s+/g, " ").replace(/^[\s,;:·-]+|[\s,;:·-]+$/g, "");
    out.push({raw, name: name || raw, phone: ph ? ph[0].trim() : ""});
  }
  return out.slice(0, 8);
}
/* dogovoreni termini; prošli ostaju mjesec dana dok se posjet ne zabilježi */
export const appts = dogId => list("rem", r => r.vetc && r.date && r.dog === dogId && r.active !== false).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
export const upcoming = dogId => appts(dogId).filter(r => r.date >= dkey(Date.now()));
export const unlogged = dogId => { const t = dkey(Date.now()), from = dkey(Date.now() - 30 * 864e5), done = new Set(list("vet").map(r => r.appt).filter(Boolean)); return appts(dogId).filter(r => r.date < t && r.date >= from && !done.has(r.id)); };
