/* Google Find Hub: čitanje poveznica i poruka koje korisnik podijeli ili zalijepi (bez DOM-a; test: tests/track-unit.mjs).
   Google nema javni API za lokacije oznaka, pa aplikacija radi samo s poveznicama koje Find Hub sam napravi:
   „Podijeli lokaciju predmeta” (karta, 7 dana) i „Podijeli vlasništvo” (pozivnica, 24 h, jedna osoba). */
export const fhOkUrl = u => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)(google\.com|g\.co|goo\.gl|share\.google|app\.google)$/i.test(x.hostname); } catch (e) { return false; } };
/* sigurno iz Find Huba (za dijeljenje iz drugih aplikacija: ostale Googleove poveznice nisu za ovo) */
export const fhIsHub = u => { try { const x = new URL(u); return x.protocol === "https:" && (/^findhub\.app\.google$/i.test(x.hostname) || (/^(www\.)?google\.com$/i.test(x.hostname) && /^\/android\/find(\/|$)/.test(x.pathname))); } catch (e) { return false; } };
/* kind: "own" (suvlasništvo), "loc" (lokacija) ili "" kad se iz teksta ne vidi (npr. sama poveznica) */
export function fhParse(text) {
  const s = String(text || ""), urls = (s.match(/https:\/\/[^\s"'<>]+/g) || []).map(u => u.replace(/[).,;!?]+$/, ""));
  const url = urls.find(fhIsHub) || urls[0] || "", words = s.replace(/https?:\/\/\S+/g, " ");
  const own = /share\b.*\bwith you|dijeli.*s tobom|ownership|vlasni/i.test(words);
  return {url, own, kind: own ? "own" : /locat|lokacij|track|\blost\b|izgublj/i.test(words) ? "loc" : "", words};
}
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const wordsOf = s => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/* pas (ili oznaka) čije se ime pojavljuje u tekstu: „Rex ogrlica”, „Rexova oznaka”; null ako nijedan ili više njih */
export function fhMatch(text, items) {
  const W = wordsOf(text), hit = items.filter(d => { const n = wordsOf(d.name); return n.length && n.every(p => W.some(w => w === p || (p.length >= 3 && w.startsWith(p) && w.length - p.length <= 4))); });
  if (hit.length < 2) return hit[0] || null;
  const exact = hit.filter(d => wordsOf(d.name).every(p => W.includes(p)));
  return exact.length === 1 ? exact[0] : null;
}
