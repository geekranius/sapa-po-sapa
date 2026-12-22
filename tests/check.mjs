// Provjera sintakse svih skripti (bez pokretanja aplikacije)
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import vm from "node:vm";
const files = [];
const walk = d => readdirSync(d).forEach(f => { const p = join(d, f); statSync(p).isDirectory() ? (f !== "vendor" && walk(p)) : p.endsWith(".js") && files.push(p); });
walk("public/js"); walk("public/mesh"); walk("functions"); files.push("public/sw.js", "worker.js");
let bad = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const isModule = /^\s*(import|export)\s/m.test(src);
  try { isModule ? new vm.SourceTextModule(src, { identifier: f }) : new vm.Script(src, { filename: f }); }
  catch (e) { bad++; console.error("✗", f, e.message); }
}
JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
JSON.parse(readFileSync("public/news.json", "utf8"));
/* sve što aplikacija uvozi mora biti u SHELL-u service workera, inače nakon nadogradnje ne radi bez interneta */
const sw = readFileSync("public/sw.js", "utf8"), seen = new Set();
const follow = f => { if (seen.has(f)) return; seen.add(f); if (!sw.includes(`"${f}"`)) { bad++; console.error("✗ nije u SHELL-u (public/sw.js):", f); }
  for (const m of readFileSync("public" + f, "utf8").matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+\.js)["']/g)) follow(posix.join(posix.dirname(f), m[1])); };
follow("/js/main.js");
console.log(bad ? `${bad} datoteka s greškom` : `OK: ${files.length} datoteka`);
process.exit(bad ? 1 : 0);
