/* Jezgra pretrage cijele aplikacije: riječi, padeži, sinonimi (HR i EN), tipfeleri, datumi i bodovanje.
   Čiste funkcije bez DOM-a i bez mreže; upotreba u views/search.js, test tests/search.mjs. */
const fold1 = c => c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
export const fold = s => fold1(String(s ?? ""));
const isWord = c => c !== undefined && /[a-z0-9]/.test(c);

/* riječi koje same ništa ne znače; ako je cijeli upit od njih, koriste se ipak */
const STOP = new Set("i u na se je po za sa s od do ne mi mu ga ti to ta li da kad kada kako sto gdje koji koja koje koliko zasto ima imam moj moja moje mog moju pas psa psu psi pse psom the my a an of is are to it in on at and or how what when where why does do did dog dogs s for with was i zadnja zadnje zadnji zadnju last sljedeci sljedece sljedeca next".split(" "));
/* skupine istoznačnica; svaka riječ je početak riječi (bez kvačica) */
const SYN = ["vet veterinar lijecnik doktor ambulant klinik", "cijepljen cjepiv vakcin vaccin jab besnoc bjesnoc rabies", "buh krpelj flea tick ampul antiparaz", "glist parazit deworm worm", "lijek tablet terapij med medic medicat pill drug", "hran jelo jesti jede klop food feed eat kibble", "obrok meal hranjen", "poslastic treat grickalic", "tezin kilaz kilogram vag weight mrsav debel pretil", "setnj walk hodanj", "gps lokacij location pracenj tracking tracker trag karta map",
  "petard vatromet pucnj pucanj firework firecrack bang grmljavin thunder", "laje laja lajan bark", "vuce vuci vucen povlac pull", "povod lead leash uzic", "grize griz ugriz bite biting nip", "skace skak jump", "strah boji boja plas fear afraid scared anxi", "sam samoc separac alone separation", "opoziv dolaz dodi recall come", "nokt nail kandz pandz", "zub zubi teeth tooth plak kamenac naslag tartar plaque", "kupa kupk pranj oprat bath wash sampon shampoo", "uh usi usn usk ear", "oko oci oka eye suz tear", "cetk ceslj brush comb groom", "linja shed moult poddlak undercoat", "cvor filc mat knot", "higijen njeg cistoc hygien groom", "zlijezd vrecic gland sac", "smrd zadah miris smell odor breath", "sap paw jastuc pad", "klasj cicak cick grass seed burr", "sisanj trim clip podrez", "nuzd wc piski kaka toilet potty pee poop", "auto automobil voznj car travel putovanj", "stene stenad puppy pup", "stari starij senior old", "vrucin heat hot ljet summer",
  "cip microchip chip", "putovnic passport", "alergij allerg", "osiguranj insurance", "rodendan rodenj birthday birth", "pasmin breed rasa", "vlasnik owner", "podsjetnik reminder alarm obavijest notif", "kalendar calendar", "slik fotografij foto photo picture", "video film snimk", "bolest bolestan sick ill illness", "proljev diarr", "povrac vomit", "sepa limp", "racun nalaz invoice result dokument document", "cijen price akcij popust sale", "trgovin ducan shop store", "kartic card loyalty vjernost", "ocjen rating review", "nuspojav podnos toleranc reaction", "napred progress postignuc achiev", "backup izvoz export sigurnosn kopij", "jezik language", "ukucan obitelj household family", "igr game play", "trik trick", "ham harness", "umjetn ai chatgpt claude gemini", "problem bug prijav report", "raspolozenj stanje mood", "sjed sit", "lez legni down", "djec dijet child kid kids", "mack cat cats", "gost posjet visitor guest", "zvon doorbell bell"].map(g => g.split(" "));

/* osnova riječi: bez zadnjeg slova ili dva, zbog padeža */
export const stem = w => /^\d+$/.test(w) ? w : w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w;
const alike = (w, g) => g.length <= 3 ? w === g : w.startsWith(g) || (w.length >= 4 && g.startsWith(w));
export function tokens(q) {
  const all = fold(q).split(/[^a-z0-9]+/).filter(Boolean), ws = all.filter(w => w.length > 1 && !STOP.has(w));
  return [...new Set(ws.length ? ws : all)].map(w => ({w, st: stem(w), syn: [...new Set(SYN.filter(g => g.some(x => alike(w, x))).flat())].filter(x => x !== w), fuzzy: ""}));
}

/* zapis za pretragu: f = [naziv, ključne riječi, podnaslov, tekst]; težine su redom ispod */
const WEIGHT = [10, 7, 4, 1.5];
export function prep(it) { it.n = [it.title, it.tags, it.sub, it.body].map(s => " " + fold(s).replace(/[^a-z0-9]+/g, " ") + " "); return it; }
const at = (hay, w) => hay.includes(" " + w);
/* 1 = cijela riječ, .9 = početak, .8 = osnova, .55 = istoznačnica, .5 = tipfeler */
function hit(hay, t) {
  if (hay.includes(" " + t.w + " ")) return 1;
  if (at(hay, t.w)) return t.w.length > 2 ? .9 : .4;
  if (t.st !== t.w && at(hay, t.st)) return .8;
  if (t.syn.some(x => x.length <= 3 ? hay.includes(" " + x + " ") : at(hay, x))) return .55;
  return t.fuzzy && at(hay, t.fuzzy) ? .5 : 0;
}
export function scoreOf(it, ts) {
  let sc = 0, n = 0, top = 0;
  for (const t of ts) { let b = 0; for (let i = 0; i < 4; i++) { const h = hit(it.n[i], t); if (h) b = Math.max(b, h * WEIGHT[i]); } if (b) { sc += b; n++; top = Math.max(top, b); } }
  if (!n) return null;
  if (n === ts.length) { sc += 6; const q = " " + ts.map(t => t.w).join(" "); if (it.n[0].startsWith(q)) sc += 5; }
  return {sc: sc / ts.length * (it.boost || 1), all: n === ts.length, top};
}

/* razmak uređivanja (zamjena, višak, manjak, zamijenjena susjedna slova), najviše max */
export function dist(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = null, p = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i];
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j-1] + 1, p[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); if (p2 && i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) c[j] = Math.min(c[j], p2[j-2] + 1); }
    p2 = p; p = c; }
  return p[b.length];
}
/* riječ koje nigdje nema: najbliža poznata riječ iz naziva i ključnih riječi */
export function fixTypos(items, ts) {
  let vocab = null; const fixed = [];
  for (const t of ts) {
    if (t.w.length < 4 || /\d/.test(t.w) || items.some(it => it.n.some(h => hit(h, t)))) continue;
    if (!vocab) { vocab = new Map(); items.forEach(it => { for (const i of [0, 1]) it.n[i].split(" ").forEach(w => { if (w.length > 3 && !/\d/.test(w)) vocab.set(w, (vocab.get(w) || 0) + 1); }); }); }
    const max = t.w.length > 7 ? 2 : 1; let best = null;
    for (const [w, c] of vocab) { const d = Math.min(dist(t.w, w, max), w.length > t.w.length ? dist(t.w, w.slice(0, t.w.length), max) + .3 : 9); if (d <= max + .3 && (!best || d < best[1] || (d === best[1] && c > best[2]))) best = [w, d, c]; }
    if (best) { t.fuzzy = stem(best[0]); fixed.push(best[0]); }
  }
  return fixed;
}

/* ---------- datumi: „jučer”, „prošli tjedan”, „12.3.”, „ožujak 2026”, “last week”, “March” ---------- */
const MON = [["sijec", "januar", "january", "jan"], ["veljac", "februar", "february", "feb"], ["ozuj", "march"], ["travanj", "travnj", "april", "apr"], ["svibanj", "svibnj"], ["lipanj", "lipnj", "june", "jun"], ["srpanj", "srpnj", "july", "jul"], ["kolovoz", "august", "aug"], ["rujan", "rujn", "september", "sep"], ["listopad", "october", "oct"], ["studeni", "studenog", "november", "nov"], ["prosinac", "prosinc", "december", "dec"]];
const p2 = n => String(n).padStart(2, "0"), key = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
/* → {from, to, rest}: razdoblje (YYYY-MM-DD, uključivo) i ostatak upita, ili null */
export function parseDates(q, now = new Date()) {
  let s = " " + fold(q).replace(/\s+/g, " ").trim() + " ", r = null;
  const day = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n), set = (a, b) => { r = {from: key(a), to: key(b)}; };
  const take = (re, fn) => { if (r) return; const m = s.match(re); if (m && fn(m) !== false) s = s.replace(m[0], " "); };
  const valid = (y, m, d) => { const x = new Date(y, m - 1, d); return m >= 1 && m <= 12 && x.getMonth() === m - 1 && x.getDate() === d ? x : null; };
  take(/ (\d{4})-(\d\d?)-(\d\d?) /, m => { const x = valid(+m[1], +m[2], +m[3]); if (!x) return false; set(x, x); });
  take(/ (\d\d?)[./] ?(\d\d?)(?:[./] ?(\d{4})?\.?)? /, m => { let y = +m[3] || now.getFullYear(), x = valid(y, +m[2], +m[1]); if (!x) return false; if (!m[3] && x > day(31)) x = valid(y - 1, +m[2], +m[1]); if (!x) return false; set(x, x); });
  take(/ (prekjucer|day before yesterday) /, () => set(day(-2), day(-2)));
  take(/ (jucer\w*|yesterday) /, () => set(day(-1), day(-1)));
  take(/ (danas|today) /, () => set(day(0), day(0)));
  take(/ (sutra|tomorrow) /, () => set(day(1), day(1)));
  const wd = (now.getDay() + 6) % 7;
  take(/ (ovaj tjedan|ovog tjedna|this week) /, () => set(day(-wd), day(6 - wd)));
  take(/ (prosli tjedan|proslog tjedna|last week) /, () => set(day(-wd - 7), day(-wd - 1)));
  take(/ (ovaj mjesec|ovog mjeseca|this month) /, () => set(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  take(/ (prosli mjesec|proslog mjeseca|last month) /, () => set(new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)));
  take(/ (?:zadnjih|last|past) (\d{1,3}) (?:dana?|days?) /, m => set(day(1 - m[1]), day(0)));
  if (!r) { const ws = s.trim().split(" "); for (let i = 0; i < ws.length; i++) { const w = ws[i].replace(/[.,]$/, ""), m = MON.findIndex((g, k) => (k === 4 && (w === "may" || w === "maj")) || g.some(x => x.length <= 3 ? w === x : w.startsWith(x))); if (m < 0) continue;
    const yr = /^(20\d\d)\.?$/.exec(ws[i + 1] || ""), dn = /^(\d\d?)\.?$/.exec(ws[i - 1] || "") || (!yr && /^(\d\d?)\.?$/.exec(ws[i + 1] || "")), dBefore = /^(\d\d?)\.?$/.test(ws[i - 1] || "");
    let y = yr ? +yr[1] : now.getFullYear(); if (!yr && new Date(y, m, 1) > day(31)) y--;
    if (dn) { const x = valid(y, m + 1, +dn[1]); if (!x) break; set(x, x); } else set(new Date(y, m, 1), new Date(y, m + 1, 0));
    ws.splice(i - (dn && dBefore ? 1 : 0), 1 + (yr ? 1 : 0) + (dn ? 1 : 0)); s = ws.join(" "); break; } }
  return r ? Object.assign(r, {rest: s.replace(/\s+/g, " ").trim()}) : null;
}

/* cijela pretraga: {hits: [{it, sc}], date, fixed, ts} */
export function search(items, q, now = new Date()) {
  const date = parseDates(q, now), rest = date ? date.rest : q, ts = tokens(rest);
  let pool = items; if (date) pool = items.filter(it => it.day && it.day >= date.from && it.day <= date.to);
  if (!ts.length) return {hits: date ? pool.map(it => ({it, sc: 1})).sort((a, b) => b.it.day.localeCompare(a.it.day)) : [], date, fixed: [], ts};
  const fixed = fixTypos(items, ts);
  let hits = []; for (const it of pool) { const r = scoreOf(it, ts); if (r) hits.push({it, sc: r.sc, all: r.all, top: r.top}); }
  /* kad nešto odgovara cijelom upitu, djelomični pogoci ostaju samo ako im riječ stoji u nazivu ili ključnim riječima */
  if (hits.some(h => h.all)) hits = hits.filter(h => h.all || (!date && h.top >= 5.5 && ts.length > 1)).map(h => h.all ? h : Object.assign(h, {sc: h.sc * .5}));
  hits.sort((a, b) => b.sc - a.sc || String(b.it.day || "").localeCompare(String(a.it.day || "")));
  return {hits, date, fixed, ts};
}

/* dijelovi teksta za isticanje: [[tekst, istaknuto], …] */
export function marks(text, ts) {
  const src = String(text ?? ""), low = [...src].map(c => fold1(c)[0] || " "), chars = [...src], on = new Array(chars.length).fill(false);
  const pats = ts.flatMap(t => [t.st, t.fuzzy, ...t.syn]).filter(x => x && x.length > 1);
  for (let i = 0; i < low.length; i++) { if (isWord(low[i - 1]) || !isWord(low[i])) continue;
    let e = i; while (isWord(low[e])) e++; const w = low.slice(i, e).join("");
    if (pats.some(p => p.length <= 3 ? w === p : w.startsWith(p))) for (let k = i; k < e; k++) on[k] = true; i = e; }
  const out = []; chars.forEach((c, i) => { const l = out[out.length - 1]; if (l && l[1] === on[i]) l[0] += c; else out.push([c, on[i]]); }); return out;
}
/* odlomak oko prvog pogotka u duljem tekstu */
export function snippet(text, ts, len = 110) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim(); if (!s) return "";
  const m = marks(s, ts), i = m.findIndex(x => x[1]); if (i < 0) return "";
  const pos = m.slice(0, i).reduce((a, x) => a + x[0].length, 0); if (s.length <= len) return s;
  let a = Math.max(0, pos - 35); if (a) { const sp = s.indexOf(" ", a); if (sp > 0 && sp < pos) a = sp + 1; }
  let b = Math.min(s.length, a + len); if (b < s.length) { const sp = s.lastIndexOf(" ", b); if (sp > pos) b = sp; }
  return (a ? "… " : "") + s.slice(a, b) + (b < s.length ? " …" : "");
}
