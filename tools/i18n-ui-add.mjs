// Dodaje prijevode sučelja iz TSV-a (hrvatski<TAB>engleski) u public/js/i18n/en-ui.js.
//   node tools/i18n-ui-add.mjs < prijevodi.tsv
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "public/js/i18n/en-ui.js");
let cur = {}; try { cur = (await import(file + "?" + Date.now())).default; } catch (e) {}
const norm = s => s.replace(/\s+/g, " ").trim(); let n = 0; const bad = [];
for (const line of fs.readFileSync(0, "utf8").split("\n")) {
  if (!line.trim() || (line.startsWith("#") && !line.includes("\t"))) continue;
  const i = line.indexOf("\t"); if (i < 0) { bad.push(line.slice(0, 60)); continue; }
  const hr = norm(line.slice(0, i)), en = line.slice(i + 1).trim(); if (!hr || !en) { bad.push(line.slice(0, 60)); continue; }
  cur[hr] = en; n++;
}
const body = Object.entries(cur).map(([k, v]) => "  " + JSON.stringify(k) + ": " + JSON.stringify(v)).join(",\n");
fs.writeFileSync(file, "/* Engleski prijevod sučelja. Ključ = hrvatski tekst (razmaci normalizirani), vrijednost = engleski.\n   Dodavanje: node tools/i18n-ui-add.mjs < prijevodi.tsv · uzorci, pasmine i množina: en-extra.js */\nexport { PATTERNS, BREEDS, PLURALS } from \"./en-extra.js\";\nexport default {\n" + body + "\n};\n");
console.log("dodano", n, "· ukupno", Object.keys(cur).length, bad.length ? "\nGREŠKE: " + bad.join(" | ") : "");
