// Izvlači tekst baze znanja (window.D) koji treba prijevod: putanja → hrvatski tekst.
//   node tools/i18n-extract.mjs --stats          broj nizova
//   node tools/i18n-extract.mjs --missing        samo oni bez (ili sa zastarjelim) engleskim prijevodom
//   node tools/i18n-extract.mjs --prefix .skills  filtriraj po putanji
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { walkData, DATA_SKIP, isText, hash } from "../public/js/i18n-core.js";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA_FILES = ["public/js/data.js", "public/js/data-play.js", "public/js/data-more.js", "public/js/data-click.js", "public/js/data-care.js", "public/js/data-fear.js", "public/js/data-breeds.js"];
export function loadD() {
  const ctx = vm.createContext({console}); ctx.window = ctx;
  for (const f of DATA_FILES) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, {filename: f});
  return ctx.D;
}
export function dataStrings(D = loadD()) {
  const out = new Map();
  walkData(D, (s, p) => { if (DATA_SKIP.some(r => r.test(p)) || !isText(s)) return; out.set(p, s); });
  return out;
}
export async function enData() { return (await import("../public/js/i18n/en-data.js")).default; }
if (process.argv[1] && process.argv[1].endsWith("i18n-extract.mjs")) {
  const m = dataStrings(); const a = process.argv, pre = a.includes("--prefix") ? a[a.indexOf("--prefix") + 1] : "";
  let en = {}; try { en = await enData(); } catch (e) {}
  let rows = [...m].filter(([p]) => p.startsWith(pre));
  if (a.includes("--missing")) rows = rows.filter(([p, s]) => !en[p] || en[p][1] !== hash(s));
  if (a.includes("--stats")) { let c = 0; for (const [, s] of rows) c += s.length; console.log(rows.length, "nizova,", c, "znakova"); }
  else for (const [p, s] of rows) console.log(p + "\t" + s);
}
