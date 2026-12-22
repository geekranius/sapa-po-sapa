/* Google kalendar: podsjetnici na mobitelu.
   Jedan kalendar po Google računu: njegov ID je u zapisu „gcal_<račun>” koji se sinkronizira kroz kućanstvo, pa svi uređaji,
   preglednici i adrese aplikacije pišu u isti kalendar. (Prije je ID bio samo na uređaju, pa je svaki uređaj radio novi.)
   Dozvola calendar.app.created ne dopušta popis kalendara, zato se postojeći ne može naći po nazivu.
   - ID događaja izvodi se iz podsjetnika: dva uređaja ne mogu upisati isti podsjetnik dvaput.
   - Kalendar se stvara samo kad korisnik to zatraži. Obriše li ga u Googleu, ne vraća se sam. */
import { S, local, list, get, save, bus, dkey, pad } from "./core.js";
import { t, APP_NAME, L } from "./i18n.js";
import { api, SC, status, connected, hasScope, ensureScope, household, syncNow } from "./sync.js";

const CAL = "https://www.googleapis.com/calendar/v3/calendars";
const BYDAY = ["MO","TU","WE","TH","FR","SA","SU"];
const VER = "1";   // promijeni kad se promijeni oblik događaja (svi se tada ponovno upišu)
const q = encodeURIComponent;
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Zagreb";
const hash = s => { let h = 0xcbf29ce484222325n; for (const b of new TextEncoder().encode(s)) h = BigInt.asUintN(64, (h ^ BigInt(b)) * 0x100000001b3n); return h.toString(32); };
const recId = () => "gcal_" + hash(String(status.email || "").trim().toLowerCase());
const gone = e => e.status === 404 || e.status === 410;
const json = (method, body) => ({method, headers: {"content-type": "application/json"}, body: JSON.stringify(body)});
/* Google dopušta znakove 0–9 i a–v (base32hex) */
export const eventId = remId => "p2p" + hash(remId) + hash("2" + remId);

/* „on”: kalendar postoji · „off”: isključen ili obrisan u Googleu · „none”: još nije napravljen */
export function calendarState() { const r = get(recId()); return r && r.cal && !r.off ? "on" : r && r.off ? "off" : "none"; }

export function eventFor(r, dogName) {
  const [h, m] = (r.time || "09:00").split(":").map(Number), days = r.days && r.days.length ? r.days : [0,1,2,3,4,5,6];
  /* početak ponavljanja je stalan (dan zadnje izmjene ili „od”), da se događaj ne prepisuje svaki dan */
  const base = new Date((r.date || (r.from && r.from > dkey(r.u || Date.now()) ? r.from : dkey(r.u || Date.now()))) + "T00:00:00");
  if (!r.date) while (!days.includes((base.getDay() + 6) % 7)) base.setDate(base.getDate() + 1);
  const s = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m), e = new Date(s.getTime() + 15 * 60000);
  const iso = d => `${dkey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  const ev = {summary: `${dogName ? dogName + ": " : ""}${t(r.title)}`, description: [r.grams ? r.grams + " g" : "", r.note ? t(r.note) : "", APP_NAME].filter(Boolean).join("\n\n"),
    start: {dateTime: iso(s), timeZone: tz()}, end: {dateTime: iso(e), timeZone: tz()}, status: "confirmed",
    reminders: {useDefault: false, overrides: (r.pre ? [{method: "popup", minutes: r.pre}] : []).concat([{method: "popup", minutes: 0}])},
    extendedProperties: {private: {p2p: "1", rem: r.id, sig: sigOf(r, dogName)}}};
  if (!r.date) ev.recurrence = [(days.length === 7 ? "RRULE:FREQ=DAILY" : "RRULE:FREQ=WEEKLY;BYDAY=" + days.map(i => BYDAY[i]).join(",")) + (r.until ? ";UNTIL=" + r.until.replace(/-/g, "") + "T225959Z" : "")];
  return ev;
}
const sigOf = (r, dogName) => hash([VER, r.u, dogName || ""].join("|"));
const dogName = r => (get(r.dog) || {}).name;

async function events(cal, extra = "") {
  const out = []; let page = "";
  do {
    const j = await (await api(`${CAL}/${q(cal)}/events?maxResults=2500${extra}${page ? "&pageToken=" + q(page) : ""}`)).json();
    out.push(...(j.items || [])); page = j.nextPageToken || "";
  } while (page);
  return out;
}
async function alive(cal) { try { await api(`${CAL}/${q(cal)}`); return true; } catch (e) { if (gone(e)) return false; throw e; } }
async function drop(url) { try { await api(url, {method: "DELETE"}); } catch (e) { if (!gone(e)) throw e; } }

/* kalendar iz ranijih inačica (samo ovog uređaja), kad račun već ima zajednički: makni svoje događaje, a kalendar obriši samo ako je ostao prazan */
async function retireOld(keep) {
  const old = local.get("calId", ""); if (!old || old === keep) return;
  if (await alive(old)) {
    for (const m of Object.values(local.get("calMap", {}))) await drop(`${CAL}/${q(old)}/events/${q(m.ev)}`);
    if (!(await events(old)).length) await drop(`${CAL}/${q(old)}`);
  }
  local.set("calId", ""); local.set("calMap", {});
}

async function pickCalendar(interactive) {
  const id = recId(), rec = get(id), old = local.get("calId", "");
  const put = v => save(Object.assign({c: "gcal", ppl: []}, get(id) || {}, v, {id}), true);
  if (rec && rec.cal && !rec.off) {
    if (await alive(rec.cal)) return rec.cal;
    if (!interactive) { put({cal: "", off: true}); return ""; }
  } else if (rec && rec.off && !interactive) { await retireOld(""); return ""; }
  else if (!rec && old) {
    if (await alive(old)) { put({cal: old, off: false}); return old; }
    local.set("calId", ""); local.set("calMap", {});
  }
  if (!interactive) return "";
  const cal = (await (await api(CAL, json("POST", {summary: APP_NAME, timeZone: tz()}), true)).json()).id;
  put({cal, off: false}); return cal;
}

const inUse = (r, ppl) => r && !r.x && r.active !== false && (!r.who || !r.who.length || r.who.some(w => ppl.includes(w)));
const localSig = () => hash(recId() + S.me + list("rem").map(r => r.id + r.u + (dogName(r) || "")).sort().join());
let running = null, doneSig = "";

/* vraća broj upisanih, promijenjenih i uklonjenih događaja */
export async function calendarSync(interactive) {
  if (interactive) { await ensureScope(SC.cal); if (household()) await syncNow(); }   // prvo povuci zapise: možda je kalendar već napravio drugi uređaj
  else if (!connected() || !hasScope(SC.cal)) return 0;
  while (running) await running.catch(() => {});
  running = run(interactive); try { return await running; } finally { running = null; }
}
async function run(interactive) {
  const sig = localSig(), cal = await pickCalendar(interactive);
  if (!cal) { doneSig = sig; return 0; }
  let rec = get(recId()), n = 0; const today = dkey(Date.now());
  /* isti Google račun mogu koristiti dvije osobe: u kalendaru su podsjetnici obiju */
  if (S.me && !(rec.ppl || []).includes(S.me)) rec = save(Object.assign({}, rec, {ppl: (rec.ppl || []).concat(S.me)}), true);
  const have = new Map((await events(cal, "&showDeleted=true")).map(e => [e.id, e]));
  /* prijelaz sa stare inačice: događaji s nasumičnim ID-jem zamjenjuju se novima */
  if (local.get("calId", "") === cal) {
    for (const m of Object.values(local.get("calMap", {}))) if (have.has(m.ev) && have.get(m.ev).status !== "cancelled") await drop(`${CAL}/${q(cal)}/events/${q(m.ev)}`);
    local.set("calId", ""); local.set("calMap", {});
  }
  for (const r of list("rem", r => inUse(r, rec.ppl) && (!r.date || r.date >= today) && (!r.until || r.until >= today))) {
    const id = eventId(r.id), cur = have.get(id), name = dogName(r);
    const same = cur && ((cur.extendedProperties || {}).private || {}).sig === sigOf(r, name);
    if (same && (cur.status !== "cancelled" || !interactive)) continue;   // događaj koji je korisnik sam obrisao u Googleu ne vraćaj bez pitanja
    const ev = eventFor(r, name), upd = () => api(`${CAL}/${q(cal)}/events/${id}`, json("PUT", ev));
    if (cur) await upd();
    else try { await api(`${CAL}/${q(cal)}/events`, json("POST", Object.assign({id}, ev))); } catch (e) { if (e.status !== 409) throw e; await upd(); }
    n++;
  }
  /* ukloni samo ono za što znamo da više ne vrijedi (obrisan ili isključen podsjetnik); nepoznato i prošlo ostaje */
  for (const e of have.values()) {
    const p = (e.extendedProperties || {}).private || {}; if (p.p2p !== "1" || e.status === "cancelled") continue;
    const r = S.recs.get(p.rem); if (r && !inUse(r, rec.ppl)) { await drop(`${CAL}/${q(cal)}/events/${q(e.id)}`); n++; }
  }
  await retireOld(cal);
  doneSig = sig; return n;
}

/* isključi: briše kalendar koji je aplikacija napravila (sa svim podsjetnicima u njemu), na svim uređajima ostaje isključen */
export async function calendarOff() {
  await ensureScope(SC.cal);
  while (running) await running.catch(() => {});
  const id = recId(), rec = get(id);
  if (rec && rec.cal) await drop(`${CAL}/${q(rec.cal)}`);
  save(Object.assign({c: "gcal", ppl: []}, rec || {}, {id, cal: "", off: true}), true);
  await retireOld("");
}

/* promjene podsjetnika (i one s drugih uređaja) same idu u kalendar */
export function startCalendar() {
  let tm = null;
  const later = ms => { clearTimeout(tm); tm = setTimeout(() => { if (localSig() !== doneSig) calendarSync(false).catch(() => {}); }, ms); };
  bus.addEventListener("change", () => later(6000));
  later(8000);
}
export const calendarText = n => n ? L(`Google kalendar ažuriran (${n})`, `Google Calendar updated (${n})`) : L("Google kalendar je već ažuran", "Google Calendar is already up to date");
