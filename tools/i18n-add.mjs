// Dodaje/ažurira engleske prijevode baze znanja iz TSV-a (putanja<TAB>engleski) u public/js/i18n/en-data.js.
//   node tools/i18n-add.mjs < prijevodi.tsv
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { hash } from "../public/js/i18n-core.js";
import { dataStrings } from "./i18n-extract.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "public/js/i18n/en-data.js");
let cur = {}; try { cur = (await import(file + "?" + Date.now())).default; } catch (e) {}
const hr = dataStrings(); const input = fs.readFileSync(0, "utf8"); let added = 0, bad = [];
for (const line of input.split("\n")) {
  if (!line.trim() || (line.startsWith("#") && !line.includes("\t"))) continue;
  const i = line.indexOf("\t"); if (i < 0) { bad.push(line.slice(0, 60)); continue; }
  const p = line.slice(0, i).trim(), en = line.slice(i + 1).trim();
  if (p.startsWith("=")) {   // „=hrvatski tekst<TAB>engleski”: za sva mjesta s tim tekstom
    const src = p.slice(1); let n = 0; for (const [k, v] of hr) if (v === src) { cur[k] = [en, hash(v)]; n++; }
    if (!n) bad.push("nema teksta " + src.slice(0, 50)); added += n; continue;
  }
  if (!hr.has(p)) { bad.push("nepoznata putanja " + p); continue; }
  cur[p] = [en, hash(hr.get(p))]; added++;
}
const keys = [...hr.keys()].filter(k => cur[k]);   // redoslijed kao u bazi; izbaci nepostojeće putanje
const body = keys.map(k => "  " + JSON.stringify(k) + ": " + JSON.stringify(cur[k])).join(",\n");
fs.writeFileSync(file, "/* Engleski prijevod baze znanja (window.D). Ključ = putanja, vrijednost = [engleski, sažetak hrvatskog izvornika].\n   Uređuje se alatom: node tools/i18n-add.mjs < prijevodi.tsv  (provjera: node tests/i18n.mjs) */\nexport default {\n" + body + "\n};\n");
console.log("dodano/ažurirano", added, "· ukupno", keys.length, "/", hr.size, bad.length ? "\nGREŠKE:\n" + bad.join("\n") : "");
