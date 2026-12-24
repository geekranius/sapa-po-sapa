// Zvukovi klikera za Android aplikaciju: iz public/js/click-sounds.js u android/app/src/main/res/raw/click_<id>.wav
//   node tools/clicker-sounds.mjs          zapiši
//   node tools/clicker-sounds.mjs --check  provjeri jesu li isti kao u kodu (tests/clicker.mjs)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { SOUND_IDS, synth, wav } from "../public/js/click-sounds.js";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../android/app/src/main/res/raw");
let bad = 0; if (!process.argv.includes("--check")) fs.mkdirSync(dir, {recursive: true});
for (const id of SOUND_IDS) {
  const f = path.join(dir, `click_${id}.wav`), b = Buffer.from(wav(synth(id)));
  if (!process.argv.includes("--check")) { fs.writeFileSync(f, b); continue; }
  /* Math.sin se među verzijama Nodea smije razlikovati za najmanji bit */
  const o = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0); let d = o.length === b.length ? 0 : 1e9; for (let i = 44; d < 1e9 && i < b.length; i += 2) d = Math.max(d, Math.abs(o.readInt16LE(i) - b.readInt16LE(i)));
  if (d > 2) { bad++; console.error("zastario zvuk: " + id); }
}
if (bad) process.exit(1); console.log("zvukovi klikera:", SOUND_IDS.length);
