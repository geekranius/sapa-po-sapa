/* Mjesta za pse: pravila zajednička aplikaciji i poslužitelju (functions/api/places.js). Bez pristupa stranici i mreži.
   Nova zemlja: zapis u COUNTRIES, popis public/data/places-<oznaka>.json (tools/places-data.mjs). */
export const COUNTRIES = {hr: {hr: "Hrvatska", en: "Croatia", box: [42.3, 13.3, 46.6, 19.5], center: [44.6, 16.3], zoom: 7}};
/* vrsta: [množina HR, jednina HR, množina EN, jednina EN, ikona]; biz = djelatnost (smije imati telefon i web) */
export const TYPE = {park: ["Parkovi za pse", "Park za pse", "Dog parks", "Dog park", "paw"], walk: ["Šetnje", "Šetnja", "Walks", "Walk", "walk"], beach: ["Plaže", "Plaža za pse", "Beaches", "Dog beach", "drop"],
  vet: ["Veterinari", "Veterinar", "Vets", "Vet", "steth"], shop: ["Trgovine", "Trgovina za ljubimce", "Pet shops", "Pet shop", "cart"], groom: ["Njega", "Salon za njegu", "Grooming", "Groomer", "sparkle"], cafe: ["Kafići i restorani", "Kafić ili restoran", "Cafés and restaurants", "Café or restaurant", "food"],
  stay: ["Smještaj", "Smještaj", "Places to stay", "Place to stay", "home"], school: ["Škole i čuvanje", "Škola ili čuvanje pasa", "Training and boarding", "Training or boarding", "train"], shelter: ["Skloništa", "Sklonište", "Shelters", "Shelter", "heart"], other: ["Ostalo", "Ostalo", "Other", "Other", "pin"]};
export const TYPES = Object.keys(TYPE), BIZ = ["vet", "shop", "groom", "cafe", "stay", "school", "shelter"];
export const typeName = (k, en, many) => TYPE[k][(en ? 2 : 0) + (many ? 0 : 1)];
export const SLOTS = ["m", "d", "e"];                       // jutro (do 11), dan (11–17), večer (od 17)
export const slotOf = h => h < 11 && h >= 4 ? "m" : h < 17 && h >= 11 ? "d" : "e";
export const ID = /^[a-z][a-z0-9-]{1,31}$/;
/* prosjek ocjena (1–5) → razina s toliko crtica; bez ocjena 0 („još nije ocijenjeno”) */
export const levelOf = s => s && s.n ? Math.min(5, Math.max(1, Math.round(s.a))) : 0;
export const BARS = ["g", "g", "o", "o", "r"];              // boja pojedine crtice: 2 zelene, 2 narančaste, crvena
export const toneOf = l => l ? BARS[l - 1] : "";

export function countryAt(lat, lon) { for (const [k, c] of Object.entries(COUNTRIES)) { const [a, b, x, y] = c.box; if (lat >= a && lat <= x && lon >= b && lon <= y) return k; } return ""; }
const R = Math.PI / 180;
export function meters(a, b, c, d) { const x = Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)); }

/* red iz popisa → zapis; ograđeno: 1 da, 0 ne, null nepoznato; src: osm, zg (Grad Zagreb), web, user */
export const fromRow = ([id, type, name, city, lat, lon, fenced, src, url, hr, en, addr, phone, web]) => ({id, type, name, city, lat, lon, fenced: fenced ?? null, src, url: url || "", hr: hr || "", en: en || "", addr: addr || "", phone: phone || "", web: web || ""});
/* dva zapisa istog mjesta (npr. korisnik je dodao park koji već postoji) */
export const near = (list, p, m = BIZ.includes(p.type) ? 20 : 60) => list.find(x => x.type === p.type && meters(x.lat, x.lon, p.lat, p.lon) <= m) || null;

export const slug = s => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
/* f = {type, q, lv: Set razina (0 = bez ocjene), fenced} ; prazno = sve */
export function filter(list, f, stat = {}) {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  return list.filter(p => (!f.type || p.type === f.type) && (!f.fenced || isFenced(p, stat[p.id]) === 1) && (!f.lv || !f.lv.size || f.lv.has(levelOf(stat[p.id])))
    && (!words.length || words.every(w => fold(p.city + " " + p.name).includes(w))));
}
/* ograđenost: izvor, a kad ga nema ili se bar dvoje korisnika ne slaže, vrijedi većina korisnika */
export function isFenced(p, s) { const [y, n] = (s && s.f) || [0, 0]; if (p.fenced === null || p.fenced === undefined) return y > n ? 1 : n > y ? 0 : null; return p.fenced ? (n - y >= 2 ? 0 : 1) : (y - n >= 2 ? 1 : 0); }

/* provjera novog mjesta: {ok, place} ili {error} */
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const PRIV = /https?:|www\.|@|\+?\d[\d\s/().-]{6,}\d/i;     // poveznice, e-adrese i telefonski brojevi ne idu na javnu kartu
export function checkNew(b) {
  const p = {type: b && b.type, name: clean(b && b.name, 60), city: clean(b && b.city, 40), note: clean(b && b.note, 500), lat: Math.round(+(b && b.lat) * 1e5) / 1e5, lon: Math.round(+(b && b.lon) * 1e5) / 1e5, fenced: b && (b.fenced === 1 || b.fenced === 0) ? b.fenced : null};
  if (!TYPES.includes(p.type)) return {error: "type"};
  if (p.name.length < 3) return {error: "name"}; if (p.city.length < 2) return {error: "city"};
  const biz = BIZ.includes(p.type); p.phone = biz ? clean(b.phone, 30) : ""; p.web = biz ? clean(b.web, 120) : ""; if (p.web && !/^https?:\/\//i.test(p.web)) p.web = "https://" + p.web;
  if (p.phone && !/^\+?[\d\s/().-]{5,30}$/.test(p.phone)) return {error: "phone"}; if (p.web && !/^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]\S*)?$/i.test(p.web)) return {error: "web"};
  if (PRIV.test(p.name + " | " + p.city + " | " + p.note)) return {error: "private"};
  p.cc = b.lat == null || b.lon == null ? "" : countryAt(p.lat, p.lon); if (!p.cc) return {error: "where"};
  return {ok: true, place: p};
}
