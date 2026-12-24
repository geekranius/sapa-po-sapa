/* Prijelaz na novu hranu: plan koraka, količine i pomicanje (čiste funkcije, test tests/foods.mjs).
   Udio nove hrane: 25 %, 50 %, 75 %, 100 %, raspoređeno na 7 do 14 dana; osjetljivim psima treba dulje. */
export const DAYS = [7, 10, 14], REVIEW_AFTER = 14, HOLD = 2;
export const addDays = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const planSteps = (start, days) => [25, 50, 75, 100].map((pct, i) => ({date: addDays(start, Math.round(i * (days - 1) / 3)), pct}));
/* gdje smo danas: before (još nije počelo), mix (miješa se), full (samo nova hrana), review (vrijeme za pitanje kako je podnosi) */
export function stateOf(sw, today) {
  const cur = sw.steps.filter(s => s.date <= today).pop() || null, next = sw.steps.find(s => s.date > today) || null;
  const review = addDays(sw.steps[sw.steps.length - 1].date, REVIEW_AFTER);
  return {cur, next, review, phase: !cur ? "before" : cur.pct < 100 ? "mix" : today < review ? "full" : "review"};
}
/* dnevna količina stare i nove hrane; ako su kalorije obje hrane upisane, nova se preračuna da pas dobije jednako energije */
export function mix(total, pct, kOld, kNew) {
  const f = pct / 100, k = kOld > 0 && kNew > 0 ? kOld / kNew : 1;
  return {old: Math.round(total * (1 - f)), new: Math.round(total * f * k)};
}
/* pas teže podnosi: trenutni omjer ostaje dulje, a svi sljedeći koraci pomiču se za isto toliko */
export const holdSteps = (steps, today, n = HOLD) => steps.map(s => s.date > today ? Object.assign({}, s, {date: addDays(s.date, n)}) : s);
