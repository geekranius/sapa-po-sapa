/* Praćenje cijena: pravila obavijesti (isto na poslužitelju i u aplikaciji, test tests/prices.mjs).
   Promjena (ev): {old, price, wasSale, sale, wasAvail, avail, anchor, reg}
   Pravilo (rule): {drop: % ili null, below: € ili null, sale: bool, back: bool, anchor: bool, cheapest: bool}
   ev.cheapest: ovaj proizvod je upravo postao najjeftiniji među trgovinama iste skupine (računa poslužitelj)
   Vraća razlog obavijesti ili null. Redoslijed je važan: jedan razlog po promjeni. */
export const DEFAULT_RULE = {drop: 5, below: null, sale: true, back: true, anchor: true, cheapest: true};
export function normRule(r) {
  r = Object.assign({}, DEFAULT_RULE, r || {});
  const n = v => v === "" || v == null || !isFinite(+v) || +v <= 0 ? null : Math.round(+v * 100) / 100;
  return {drop: n(r.drop) == null ? null : Math.min(90, n(r.drop)), below: n(r.below), sale: !!r.sale, back: !!r.back, anchor: !!r.anchor, cheapest: !!r.cheapest};
}
export function priceReason(ev, rule) {
  rule = normRule(rule);
  if (!ev || ev.price == null) return null;
  if (rule.back && ev.wasAvail === false && ev.avail !== false) return "back";
  if (ev.avail === false) return null;
  if (rule.sale && ev.sale && !ev.wasSale) return "sale";
  if (rule.below != null && ev.price <= rule.below && !(ev.old != null && ev.old <= rule.below)) return "below";
  if (rule.anchor && ev.anchor && ev.price < ev.anchor && !(ev.old != null && ev.old < ev.anchor)) return "anchor";
  if (rule.drop != null && ev.old != null && ev.price < ev.old && (ev.old - ev.price) / ev.old * 100 >= rule.drop - 1e-9) return "drop";
  if (rule.cheapest && ev.cheapest) return "cheapest";
  return null;
}
/* akcija: precrtana (redovna) cijena veća od trenutne, ili oznaka posebne prodaje u službenom cjeniku koji redovnu cijenu ne navodi */
export const isSale = p => !!(p && p.price != null && (p.sale || (p.reg != null && p.reg > p.price)));
export const pct = (a, b) => a && b ? Math.round((a - b) / a * 100) : 0;
export const money = (v, cur, en) => v == null ? "" : (en ? v.toFixed(2) : v.toFixed(2).replace(".", ",")) + " " + (!cur || cur === "EUR" ? "€" : cur);
/* adresa koju korisnik upiše → https URL (bez praznina) ili null */
export function cleanUrl(s, local) {
  s = String(s || "").trim(); if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try { const u = new URL(s); if (!/^https?:$/.test(u.protocol) || !(/\./.test(u.hostname) || (local && u.hostname === "localhost")) || u.username || u.password) return null; u.hash = ""; return u.toString(); } catch (e) { return null; }
}
export const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return ""; } };   /* kao na poslužitelju (s portom, bez www) */
