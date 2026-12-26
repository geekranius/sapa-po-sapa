// Popis mjesta za pse (public/data/places-hr.json). Osvježavanje (npr. dvaput godišnje):
//   python3 -I tools/places-osm.py croatia-latest.osm.pbf osm.json && node tools/places-data.mjs osm.json zagreb.csv
// Izvori: OpenStreetMap (izvadak Geofabrika, ODbL), CSV „Javne površine za pse” Grada Zagreba (Otvorena dozvola,
// https://data.gov.hr/ckan/en/dataset/geoportal-javne-povrsine-za-pse) i ručno odabrane šetnje iz tools/places-walks.tsv.
// Podaci Google Mapsa se ne koriste: uvjeti zabranjuju spremanje i prikaz na karti koja nije Googleova. Ni popisi drugih aplikacija.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { meters, BIZ } from "../public/js/places-core.js";
const dir = path.dirname(fileURLToPath(import.meta.url)), OSM = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).elements, ZG = process.argv[3];
const pt = e => e.center ? [e.center.lat, e.center.lon] : [e.lat, e.lon], r5 = x => Math.round(x * 1e5) / 1e5;
const walks = fs.readFileSync(path.join(dir, "places-walks.tsv"), "utf8").split("\n").filter(l => l && l[0] !== "#").map(l => { const c = l.split("\t"); return {id: c[0], city: c[1], re: c[2], at: c[3].split(",").map(Number), km: +c[4], name: c[5], url: c[6], hr: c[7], en: c[8]}; });

const parks = OSM.filter(e => e.k === "mjesto"), places = OSM.filter(e => e.k === "naselje"), cand = OSM.filter(e => e.k !== "naselje" && e.tags.name);

const SIZE = {city: 9000, town: 5000, village: 1800}, towns = places.filter(p => SIZE[p.tags.place]), subs = places.filter(p => !SIZE[p.tags.place]);
const cityOf = ([a, b]) => towns.map(t => [meters(a, b, t.lat, t.lon) / SIZE[t.tags.place], t.tags.name]).sort((x, y) => x[0] - y[0])[0][1];
const areaOf = ([a, b]) => { const s = subs.map(t => [meters(a, b, t.lat, t.lon), t.tags.name]).sort((x, y) => x[0] - y[0])[0]; return s && s[0] < 1200 ? s[1] : ""; };
const fence = t => t.barrier === "fence" || t.fenced === "yes" || t.fence_type || t.barrier === "wall" ? 1 : t.fenced === "no" ? 0 : null;
const out = [], ZGU = "https://data.gov.hr/ckan/en/dataset/geoportal-javne-povrsine-za-pse";
const typeOf = t => t.leisure === "dog_park" ? (/beach|strand|plaža/i.test(t.name || "") ? "beach" : "park") : t.leisure === "park" && t.name ? "walk" : t.amenity === "veterinary" ? "vet" : t.shop === "pet" ? "shop" : t.shop === "pet_grooming" ? "groom" : t.amenity === "animal_shelter" ? "shelter" : /^animal_/.test(t.amenity || "") ? "school" : t.natural === "beach" || t.leisure === "beach_resort" ? "beach" : /^(cafe|bar|restaurant|pub|ice_cream)$/.test(t.amenity || "") ? "cafe"
  : /^(hotel|hostel|guest_house|apartment|chalet|motel|camp_site|caravan_site|alpine_hut)$/.test(t.tourism || "") ? "stay" : "";
const FALL = {park: "Park za pse", beach: "Plaža za pse", vet: "Veterinar", shop: "Trgovina za ljubimce", shelter: "Sklonište", groom: "Salon za njegu", school: "Čuvanje pasa"};
for (const e of parks) {
  const t = e.tags, p = pt(e), type = typeOf(t); if (!type || /^(private|no)$/.test(t.access || "") || t.disused || t.abandoned || (type === "school" && /\bcat\b|mač|\bmace\b/i.test(t.name || "")) || (type === "vet" && /farm|livestock/.test(t["veterinary:speciality"] || ""))) continue;
  const biz = BIZ.includes(type), city = t["addr:city"] || cityOf(p), ar = areaOf(p), own = t["name:hr"] || t.name; if (!own && !FALL[type]) continue;
  const name = (own || (ar && ar !== city ? FALL[type] + " " + ar : FALL[type])).slice(0, 80), lead = t.dog === "leashed";
  const addr = biz && t["addr:street"] ? t["addr:street"] + (t["addr:housenumber"] ? " " + t["addr:housenumber"] : "") : "", web = biz ? (t.website || t["contact:website"] || "").split(";")[0].trim() : "", phone = biz ? (t.phone || t["contact:phone"] || "").split(";")[0].trim() : "";
  const r = [e.type[0] + e.id, type, name, city, r5(p[0]), r5(p[1]), type === "park" ? fence(t) : null, "osm", "", lead ? "Pas na povodcu." : "", lead ? "Dogs on a lead." : "", addr, phone, web && !/^https?:/.test(web) ? "https://" + web : web];
  if (out.some(o => o[1] === type && o[2] === name && meters(o[4], o[5], r[4], r[5]) < 60)) continue; out.push(r);
}
/* Zagreb: točke kojih nema u OSM-u. „park za pse” je uređen park, a „prostor za pse” zelena površina na kojoj pas po odluci Grada smije bez povodca. */
if (ZG) {
  const rows = csv(fs.readFileSync(ZG, "utf8").replace(/^\uFEFF/, "")), h = rows[0], c = k => h.indexOf(k); let n = 0;
  for (const r of rows.slice(1)) { const lat = +r[c("Y")], lon = +r[c("X")]; if (!(lat > 45 && lat < 46.5 && lon > 15 && lon < 17)) continue;
    const old = out.find(o => o[1] === "park" && meters(o[4], o[5], lat, lon) < 120); if (old) { if (!old[9]) old[8] = ZGU; continue; }
    const park = r[c("Vrsta")] === "park za pse", ar = areaOf([lat, lon]), loc = r[c("Lokacija")].trim(), hr = (park ? "Park za pse prema popisu Grada: " : "Prostor na kojem pas smije bez povodca uz nadzor, prema popisu Grada iz 2022.: ") + loc + ".";
    out.push(["zg" + r[c("OBJECTID")], "park", (park ? "Park za pse" : "Prostor za pse") + (ar ? " " + ar : ""), "Zagreb", r5(lat), r5(lon), null, "zg", ZGU, hr, (park ? "Dog park on the City’s list." : "Area where dogs may be off the lead under supervision, according to the City’s 2022 list.") + " Location (in Croatian): " + loc + "."]); n++; }
  console.log("Zagreb: dodano", n, "od", rows.length - 1);
}
/* šetnje: samo one koje OSM potvrdi po nazivu; najveći objekt (relacija, put, točka) najbliži okvirnom središtu */
const rank = {relation: 0, way: 1, node: 2}, miss = [];
for (const w of walks) {
  const re = new RegExp(w.re), hit = cand.filter(e => re.test(e.tags.name) && e.tags.boundary !== "administrative" && (e.tags.leisure || e.tags.boundary || e.tags.natural || e.tags.landuse || e.tags.highway || e.tags.water || e.tags.tourism || e.tags.place)).map(e => ({e, p: pt(e), d: meters(...w.at, ...pt(e))})).filter(x => x.d <= w.km * 1000)
    .sort((a, b) => (b.e.tags.boundary || b.e.tags.leisure ? 1 : 0) - (a.e.tags.boundary || a.e.tags.leisure ? 1 : 0) || rank[a.e.type] - rank[b.e.type] || a.d - b.d)[0];
  if (!hit) { miss.push(w.name); continue; }
  console.log("šetnja", w.name, "→", hit.e.type, hit.e.id, hit.e.tags.name, Math.round(hit.d) + " m"); out.push([w.id, "walk", w.name, w.city, r5(hit.p[0]), r5(hit.p[1]), null, "osm", w.url, w.hr, w.en]);
}
function csv(s) { const R = []; let r = [], f = "", Q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (Q) { if (c === '"') { if (s[i + 1] === '"') { f += c; i++; } else Q = false; } else f += c; } else if (c === '"') Q = true; else if (c === ",") { r.push(f); f = ""; } else if (c === "\n") { r.push(f.replace(/\r$/, "")); R.push(r); r = []; f = ""; } else f += c; } if (f || r.length) { r.push(f); R.push(r); } return R; }
for (const r of out) while (r.length > 9 && !r[r.length - 1]) r.pop();
out.sort((a, b) => a[3].localeCompare(b[3], "hr") || a[2].localeCompare(b[2], "hr"));
fs.writeFileSync(path.join(dir, "../public/data/places-hr.json"), `{"cc":"hr","date":"${new Date().toISOString().slice(0, 10)}","license":"© OpenStreetMap contributors, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/); Grad Zagreb, Otvorena dozvola","list":[\n${out.map(r => JSON.stringify(r)).join(",\n")}\n]}\n`);
const n = {}; for (const r of out) n[r[1]] = (n[r[1]] || 0) + 1; console.log(out.length, n, "ograđeno:", out.filter(r => r[6] === 1).length, "gradova:", new Set(out.map(r => r[3])).size); if (miss.length) console.log("nije nađeno u OSM-u:", miss.join(", "));
