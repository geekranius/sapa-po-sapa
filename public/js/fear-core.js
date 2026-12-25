/* Pravila plana za strahove (čist modul, bez pohrane): razina se računa iz zapisa, pa se slaže na svim uređajima.
   Zapis: {c: "fear", dog, f, at, by, r} gdje je r calm | tense | panic, ili {…, set: n} kad vlasnik sam odabere razinu. */
export const NEED = 3;   // mirnih puta zaredom za sljedeću razinu
export function progress(recs, n) {
  const s = {lv: 0, run: 0, done: false, tries: 0, last: 0, event: ""};
  for (const r of [...recs].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    s.event = "";
    if (Number.isInteger(r.set)) { s.lv = Math.max(0, Math.min(n - 1, r.set)); s.done = r.set >= n; s.run = 0; continue; }
    s.tries++; s.last = r.at;
    if (r.r === "calm") { if (s.done) continue; if (++s.run >= NEED) { s.run = 0; if (s.lv + 1 >= n) { s.done = true; s.event = "done"; } else { s.lv++; s.event = "up"; } } }
    else { s.run = 0; if (r.r === "panic") { if (s.done) { s.done = false; s.event = "down"; } else if (s.lv) { s.lv--; s.event = "down"; } else s.event = "far"; } else s.event = "stay"; }
  }
  return s;
}
