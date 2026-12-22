/* Datumi iz veterinarskih dokumenata (EU putovnica, potvrde): upute za AI i provjera smislenosti.
   AI često krivo pročita rukom pisane brojeve (npr. „11” koje izgleda kao „U” pročita kao „4”), zato:
   - u uputi traži da datum i prepiše točno kako piše (…_tekst) i objasni raspored putovnice;
   - poslije provjerava: prepisano i upisano se slažu, datum nije u budućnosti ni prije rođenja, cjepivo nije
     dano nakon isteka serije, bjesnoća vrijedi od ~21 dan nakon cijepljenja, rok je poslije datuma;
   - kod sumnje aplikacija traži drugo čitanje i označi zapis da ga vlasnik provjeri. */
import { L, LOCALE } from "./i18n.js";

const pad = n => String(n).padStart(2, "0");
export const isoOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") && !isNaN(Date.parse(v));

const pick = (hr, en, forceHr) => forceHr ? hr : L(hr, en);
export const DATE_HINTS = forceHr => pick(
  "Datumi se pišu DD.MM.GGGG (dan.mjesec.godina); mjesec je od 1 do 12. Rukom pisana „11” često izgleda kao „U”, „ll” ili „n”: to je 11, nikad 4. Pazi i na 1/7, 4/9, 2/7 i 0/6. Stranice mogu biti zarotirane.",
  "Dates in Croatian and EU documents are written DD.MM.YYYY (day.month.year); the month is 1 to 12. A handwritten “11” often looks like “U”, “ll” or “n”: it is 11, never 4. Also watch 1/7, 4/9, 2/7 and 0/6. Pages may be rotated.", forceHr);

/* raspored EU putovnice za kućne ljubimce (jednak u svim državama EU) */
export const PASSPORT_LAYOUT = forceHr => pick(
  `- Na početku kućica s datumom tiskani su brojevi retka (1, 2, 3): oni nisu dio datuma.
- Cijepljenje protiv bjesnoće: redak 1 = datum cijepljenja, 2 = vrijedi od, 3 = vrijedi do.
- Ostala cijepljenja: 1 = datum cijepljenja, 2 = vrijedi do.
- Ehinokok i drugi antiparazitici: 1 = datum, 2 = vrijeme.
- Svaka naljepnica cjepiva ili lijeka u retku je jedan zapis; serija (Lot) i rok serije (Exp, MM/GGGG) su na naljepnici.`,
  `- The printed row numbers (1, 2, 3) at the start of each date box are labels, not part of the date.
- Rabies vaccination: row 1 = vaccination date, 2 = valid from, 3 = valid until.
- Other vaccinations: 1 = vaccination date, 2 = valid until.
- Echinococcus and other parasite treatments: 1 = date, 2 = time.
- Each vaccine or product sticker in a row is one record; the batch (Lot) and batch expiry (Exp, MM/YYYY) are on the sticker.`, forceHr);

/* „10.11.2026”, „10. 11. 2026.”, „10/11/2026” → „2026-11-10” */
export function parseDmy(s) {
  const m = /(\d{1,2})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{4})/.exec(String(s || "")); if (!m) return "";
  const d = +m[1], mo = +m[2], y = +m[3];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : "";
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const addDays = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const fmtD = iso => isoOk(iso) ? new Date(iso + "T12:00:00").toLocaleDateString(LOCALE, {day: "numeric", month: "numeric", year: "numeric"}).replace(/\.$/, "") : "";
const RABIES = /bjesno|rabi|biocan r|nobivac r|rabisin|defensor|rabdomun|versiguard/i;
export const isRabies = x => x.vrsta === "vaccine" && (isoOk(x.vrijedi_od) || RABIES.test(`${x.naziv || ""} ${x.preparat || ""}`));

/* Prepis kućice („1 10.11.2026”, „110.11.2026”) → datum: tiskani broj retka sam otpada jer regex traži DD.MM.GGGG */
export function fromText(x) {
  const y = Object.assign({}, x);
  for (const [k, t] of [["datum", "datum_tekst"], ["vrijedi_do", "vrijedi_do_tekst"], ["vrijedi_od", "vrijedi_od_tekst"]]) { const d = parseDmy(y[t]); if (d) y[k] = d; }
  return y;
}

/* provjera svih zapisa: [[{msg, fix?: {field, value}}], …] (jedan popis po zapisu).
   sure: indeksi zapisa koje je vlasnik ispravio ili potvrdio (njima se vjeruje kod usporedbe „isti posjet”) */
export function checkRecs(recs, {birth = "", today, sure = []}) {
  const out = recs.map(x => {
    const w = [], date = isoOk(x.datum) ? x.datum : "", due = isoOk(x.vrijedi_do) ? x.vrijedi_do : "", from = isoOk(x.vrijedi_od) ? x.vrijedi_od : "";
    if (!date) w.push({msg: L("Datum nije pročitan. Upiši ga prema fotografiji.", "The date wasn’t read. Enter it from the photo.")});
    if (date && date > today) w.push({msg: L("Datum je u budućnosti, pa je vjerojatno krivo pročitan.", "The date is in the future, so it was probably misread.")});
    if (date && birth && date < birth) w.push({msg: L(`Datum je prije rođenja psa (${fmtD(birth)}), pa je vjerojatno krivo pročitan.`, `The date is before the dog’s birth (${fmtD(birth)}), so it was probably misread.`)});
    const exp = /^(\d{1,2})\s*\/\s*(\d{4})$/.exec(String(x.rok_serije || "").trim());
    if (exp && date && date > `${exp[2]}-${pad(+exp[1])}-31`) w.push({msg: L(`Cjepivo s ove naljepnice vrijedilo je do ${x.rok_serije}, a datum je kasniji. Vjerojatno je krivo pročitan.`, `The vaccine on this sticker expired ${x.rok_serije}, but the date is later. It was probably misread.`)});
    if (due && date && due <= date) w.push({msg: L("„Vrijedi do” mora biti poslije datuma cijepljenja.", "“Valid until” must be after the vaccination date.")});
    if (from && date && isRabies(x)) { const n = days(date, from); if (n < 0 || n > 40) { const v = addDays(from, -21);
      w.push({msg: L(`Cjepivo protiv bjesnoće vrijedi od 21. dana nakon cijepljenja. Ovdje vrijedi od ${fmtD(from)}, pa bi datum cijepljenja trebao biti oko ${fmtD(v)}.`, `A rabies vaccination is valid from 21 days after the injection. Here it’s valid from ${fmtD(from)}, so the vaccination date should be around ${fmtD(v)}.`), fix: {field: "datum", value: v}}); } }
    if (from && due && days(from, due) > 3 * 366 + 2) w.push({msg: L("Cijepljenje ne vrijedi dulje od 3 godine. Provjeri „Vrijedi do”.", "A vaccination isn’t valid for more than 3 years. Check “Valid until”.")});
    return w;
  });
  /* isti veterinar, isti dan u mjesecu, drugi mjesec: vjerojatno isti posjet (rukom pisano „11” pročitano kao „4”) */
  const vet = x => String(x.veterinar || "").toLowerCase().replace(/[^a-zčćđšž]/g, "");
  recs.forEach((x, i) => {
    if (!isoOk(x.datum) || !vet(x)) return;
    const mm = (a, b) => { const k = [+a.slice(5, 7), +b.slice(5, 7)].sort((p, q) => p - q).join("/"); return ["4/11", "1/7", "4/9", "6/8"].includes(k); };   // česte zamjene rukom pisanih mjeseci
    /* sidro: datum koji je potvrdio vlasnik ili bjesnoća čiji „vrijedi od” odgovara (~21 dan) */
    const anchor = (y, j) => !out[j].length && (sure.includes(j) || (isRabies(y) && isoOk(y.vrijedi_od) && isoOk(y.datum) && days(y.datum, y.vrijedi_od) >= 14 && days(y.datum, y.vrijedi_od) <= 40));
    if (anchor(x, i)) return;
    const o = recs.findIndex((y, j) => j !== i && vet(y) === vet(x) && isoOk(y.datum) && anchor(y, j) && y.datum.slice(8) === x.datum.slice(8) && y.datum.slice(0, 4) === x.datum.slice(0, 4) && mm(x.datum, y.datum));
    if (o >= 0) out[i].push({msg: L(`Isti veterinar upisao je „${recs[o].naziv || recs[o].preparat}” na ${fmtD(recs[o].datum)}. Ako je to bio isti posjet, i ovaj datum je ${fmtD(recs[o].datum)}.`, `The same vet entered “${recs[o].naziv || recs[o].preparat}” on ${fmtD(recs[o].datum)}. If it was the same visit, this date is ${fmtD(recs[o].datum)} too.`), fix: {field: "datum", value: recs[o].datum}});
  });
  return out;
}
/* stari oblik (samo tekst upozorenja) za odluku o drugom čitanju */
export const dateIssues = (x, o) => checkRecs([fromText(x)], o)[0].map(w => w.msg);
