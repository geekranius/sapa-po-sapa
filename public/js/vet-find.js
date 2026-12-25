/* Pretraga službenog upisnika veterinarskih službi (public/data/vets-hr.json, izrađuje tools/vets-data.py).
   Popis se preuzme jednom, a traži se na uređaju: upisani tekst ne ide nikamo. */
import { prep, tokens, scoreOf, fixTypos } from "./search-core.js";

let data = null;
export function loadVets() {
  return data || (data = fetch("/data/vets-hr.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => ({date: j.date, items: j.list.map(([name, addr, place, phone, email, web, phone2]) => prep({title: name, tags: place, sub: addr, body: "", v: {name, addr: [addr, place].filter(Boolean).join(", "), phone, email, web, phone2}}))}))
    .catch(e => { data = null; throw e; }));
}
export function findVets(items, q, max = 7) {
  if (q.trim().length < 2) return [];
  const ts = tokens(q); if (!ts.length) return [];
  const run = () => items.map(it => ({it, s: scoreOf(it, ts)})).filter(x => x.s && x.s.all);
  let rs = run(); if (!rs.length) { fixTypos(items, ts); rs = run(); }
  return rs.sort((a, b) => b.s.sc - a.s.sc || a.it.title.localeCompare(b.it.title, "hr")).slice(0, max).map(x => x.it.v);
}
