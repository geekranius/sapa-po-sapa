/* Veza psa s igrom Brodske šape (bez sučelja): povezivanje kodom, slanje aktivnosti (knjiga bodova), napredak iz igre.
   Koriste je stranica Brodske Šape u aplikaciji i most.html (igra na istom uređaju poveže psa bez otvaranja aplikacije). */
import { save, dog, dogs, local, xpOf, list, D, SK } from "./core.js";
import { L } from "./i18n.js";

export const GAME_URL = "https://brodske-sape.paw-to-paw.com";
const XP_EVERY = 10 * 60 * 1000;

/* ---------- veza s igrom (token ostaje samo na ovom uređaju, ne ide u sinkronizaciju) ---------- */
export const gameLink = d => local.get("gameLink_" + (d || dog() || {}).id, null);
const setLink = (d, v) => local.set("gameLink_" + d.id, v);

/* što igra dobije o psu: ime, spol, pasmina, veličina i avatar (za lika „Moj pas” u igri) */
export function dogForGame(d) {
  let look = {};
  try { look = D.lookFor ? D.lookFor(d) || {} : {}; } catch (e) {}
  const keep = ["build", "head", "muzzle", "ears", "tail", "coat", "pattern", "c1", "c2", "c3", "c4", "eye", "nose"];
  return {ime: String(d.name || "").slice(0, 16), spol: d.sex === "f" ? "f" : "m", pasmina: String(d.breed || "").slice(0, 30), velicina: d.size || "", look: Object.fromEntries(keep.filter(k => look[k] != null).map(k => [k, look[k]]))};
}

/* sažetak napretka s poslužitelja igre (/api/progress) → zapis kao kod uvoza iz JSON-a */
function fromServer(s, gameDogId) {
  if (!s || !s.started) return null;
  const num = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));
  const skills = s.skills && typeof s.skills === "object" && !Array.isArray(s.skills) ? Object.keys(s.skills).filter(k => s.skills[k]).slice(0, 30) : [];
  return {gameDog: gameDogId, owner: typeof s.player === "string" ? s.player.slice(0, 40) : "", xp: num(s.xp, 1e7), bones: num(s.bones, 1e7), quests: num(s.questsDone, 999), questsTotal: num(s.questsTotal, 999),
    achievements: Array.isArray(s.achievements) ? s.achievements.filter(x => typeof x === "string").slice(0, 120) : [], skills, at: Date.now()};
}

async function api(link, path, method = "GET", body) {
  const r = await fetch(link.base + path, {method, cache: "no-store", headers: Object.assign({authorization: "Bearer " + link.token}, body ? {"content-type": "application/json"} : {}), body: body ? JSON.stringify(body) : undefined});
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { const e = new Error("unlinked"); e.unlinked = true; throw e; }
  if (!r.ok) { const e = new Error(j.error || "HTTP " + r.status); e.status = r.status; throw e; }
  return j;
}

/* poveži psa kodom iz igre: igra dobije psa i XP, aplikacija token */
export async function linkGame(d, code, baseUrl) {
  const b = String(baseUrl || GAME_URL).trim().replace(/\/+$/, "");
  const r = await fetch(b + "/api/link", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({code, label: "Paw to Paw", xp: xpOf(d.id), pas: dogForGame(d)})});
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.token) throw new Error(j.error || L("Povezivanje nije uspjelo.", "Linking failed."));
  /* dosadašnji trud igra dobije jednokratnim uvozom XP-a, pa se postojeće aktivnosti ne šalju ponovno */
  const link = {base: b, token: j.token, gameDog: j.dogId, at: Date.now(), xpAt: 0, imported: j.imported || null, mojPas: !!j.mojPas, sent: activitiesFor(d).map(a => a.id)};
  setLink(d, link);
  const sum = fromServer(j.summary, j.dogId);
  if (sum) save(Object.assign({id: "game_" + d.id, c: "game", dog: d.id}, sum), true);
  return link;
}

/* Knjiga bodova (faza 3): igri se ne šalje ukupni XP nego pojedinačne aktivnosti s dokazom,
   a nagrade računa i provjerava poslužitelj igre (vrijeme, trajanje, brzina, preklapanja, dnevne granice).
   Šalje se samo sažetak: za šetnju vrijeme, trajanje, km i broj GPS točaka (bez trase), za trening
   vrijeme, trajanje, broj ponavljanja i naziv vježbe, za savladanu vještinu naziv. Poslužitelj priznaje
   samo zadnjih 7 dana. */
const WEEK = 7 * 24 * 3600 * 1000;
const NO_GPS = new Set(["manual", "garmin-steps"]);
const skillName = id => { const s = SK[id]; return String((s && s.name) || id || "").slice(0, 40); };
export function activitiesFor(d, since = Date.now() - WEEK) {
  const out = [];
  list("walk", r => r.dog === d.id && (r.start || 0) >= since && r.end > r.start).forEach(r => {
    const pts = Array.isArray(r.track) ? r.track.length : 0;
    out.push({id: "w-" + r.id, kind: "walk", start: r.start, end: r.end, dur: Math.round(r.dur || (r.end - r.start) / 1000), km: Math.round((r.dist || 0) / 10) / 100, gps: !NO_GPS.has(r.source) && pts >= 10, pts});
  });
  list("ses", r => r.dog === d.id && (r.at || 0) >= since && (r.n || 0) >= 3).forEach(r => {
    const dur = Math.round(r.dur || 0);
    out.push({id: "s-" + r.id, kind: "training", at: r.at - dur * 1000, dur, reps: r.n, skill: skillName(r.sk)});
  });
  list("sk", r => r.dog === d.id && r.done && (r.last || r.u || 0) >= since).forEach(r => {
    out.push({id: "k-" + r.skill, kind: "skill", at: Math.min(Date.now(), r.last || r.u), skill: String(r.skill || "").slice(0, 40), title: skillName(r.skill)});
  });
  return out.sort((a, b) => (a.at || a.start) - (b.at || b.start));
}

/* pošalji nove aktivnosti; vraća {rewards:[…], ledger} ili null ako poslužitelj nema knjigu (Node server igre) */
async function sendActivities(d, link) {
  /* veza iz vremena prije knjige: ono što je već stiglo kao ukupni XP ne šalje se ponovno */
  const sent = new Set(link.sent || activitiesFor(d).filter(a => (a.at || a.start) < (link.xpAt || link.at || 0)).map(a => a.id));
  const items = activitiesFor(d).filter(a => !sent.has(a.id));
  const rewards = []; let ledger = null;
  for (let i = 0; i < items.length || (!ledger && i === 0); i += 50) {
    const part = items.slice(i, i + 50);
    let j;
    if (part.length) {
      try { j = await api(link, "/api/aktivnosti", "POST", {v: 1, items: part}); }
      catch (e) { if (e.status === 404) return null; throw e; }
      part.forEach(a => sent.add(a.id));
      (j.results || []).forEach(r => { if (r && r.reward) rewards.push(r.reward); });
      (j.nizovi || []).forEach(r => rewards.push(r));
    } else {
      try { j = await api(link, "/api/knjiga"); } catch (e) { if (e.status === 404) return null; throw e; }
    }
    ledger = {ukupno: j.ukupno, danas: j.danas, strop: j.strop, niz: j.niz, at: Date.now()};
  }
  const cur = gameLink(d) || link;
  setLink(d, Object.assign({}, cur, {sent: [...sent].slice(-600), ledger, xpAt: Date.now()}));
  return {rewards, ledger};
}

/* zadnji zapisi knjige (za prikaz u aplikaciji) */
export async function gameLedger(d) {
  const link = gameLink(d); if (!link) return null;
  try { return await api(link, "/api/knjiga"); } catch (e) { if (e.unlinked) setLink(d, null); return null; }
}

/* osvježi napredak iz igre i pošalji nove aktivnosti (najviše svakih 10 min po psu) */
export async function gameSync(d, force) {
  const link = gameLink(d); if (!link) return null;
  try {
    let reward = null, rewards = [], ledger = null;
    if (force || Date.now() - (link.xpAt || 0) > XP_EVERY) {
      const r = await sendActivities(d, link);
      if (r) ({rewards, ledger} = r);
      else {
        /* poslužitelj igre bez knjige bodova (vlastiti Node server): kao prije, ukupni XP */
        reward = (await api(link, "/api/xp", "POST", {xp: xpOf(d.id)})).reward || null;
        setLink(d, Object.assign({}, gameLink(d) || link, {xpAt: Date.now()}));
      }
    }
    if (rewards.length) reward = {xp: rewards.reduce((s, x) => s + (x.xp || 0), 0), bones: rewards.reduce((s, x) => s + (x.bones || 0), 0), n: rewards.length};
    const sum = fromServer(await api(link, "/api/progress/" + encodeURIComponent(link.gameDog)), link.gameDog);
    const cur = gameLink(d); if (cur) setLink(d, Object.assign({}, cur, {syncAt: Date.now()}));
    if (sum) save(Object.assign({id: "game_" + d.id, c: "game", dog: d.id}, sum), true);
    return {reward, sum, ledger};
  } catch (e) {
    if (e.unlinked) setLink(d, null);
    return null;
  }
}
export function gameSyncAll() { dogs().forEach(d => { if (gameLink(d)) gameSync(d).catch(() => {}); }); }

/* igra otvori aplikaciju s kodom: paw-to-paw.com/#igra&kod=123456&igra=<adresa igre> */
export function takeGameCode() {
  const m = location.hash.match(/[#&?]kod=(\d{6})/); if (!m) return false;
  const g = location.hash.match(/[#&?]igra=([^&]+)/);
  let b = GAME_URL; try { const u = g ? decodeURIComponent(g[1]) : ""; if (/^(https:\/\/[a-z0-9.-]+|http:\/\/localhost)(:\d+)?$/i.test(u.replace(/\/+$/, ""))) b = u.replace(/\/+$/, ""); } catch (e) {}
  local.set("gamePending", {code: m[1], base: b, at: Date.now()});
  history.replaceState(null, "", location.pathname + location.search + "#igra");
  return true;
}
export const pending = () => { const p = local.get("gamePending", null); return p && Date.now() - p.at < 10 * 60 * 1000 ? p : null; };

export async function unlinkGame(d) {
  const link = gameLink(d); if (!link) return;
  try { await api(link, "/api/link", "DELETE"); } catch (e) {}
  setLink(d, null);
}

