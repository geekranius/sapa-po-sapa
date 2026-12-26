/* AI pratitelj: čista pravila bez DOM-a i mreže (test tests/companion.mjs).
   - postavke i izgled, hitni znakovi (uvijek prije svakog odgovora), jednostavne namjere, poruka za Nomi (najviše 400 znakova). */
import { fold } from "./search-core.js";

/* tko: „dog” = avatar trenutnog psa, „photo” = njegova fotografija, „custom” = vlastiti 3D pas, ostalo su likovi iz companion-art.js */
export const CHARS = ["pup", "fox", "cat", "owl", "bear", "bot"];
export const LOOKS = ["dog", "photo", "custom", ...CHARS];
export const HATS = ["", "cap", "party", "bow", "glasses", "scarf"];
export const MIN = 48, MAX = 112;
export const DEF = {on: true, x: 1, y: 1, size: 64, name: "", who: "pup", c1: "#c98b4e", c2: "#ff6a47", hat: "scarf", look: null, thumb: "", engine: "", cfOk: false, nomi: null};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : d;
export function normCfg(o) {
  const c = Object.assign({}, DEF, o || {});
  if (!LOOKS.includes(c.who) || (c.who === "custom" && !c.look)) c.who = DEF.who;
  if (!HATS.includes(c.hat)) c.hat = "";
  c.c1 = hex(c.c1, DEF.c1); c.c2 = hex(c.c2, DEF.c2); c.size = clamp(+c.size || DEF.size, MIN, MAX);
  for (const k of ["x", "y"]) c[k] = Number.isFinite(+c[k]) ? clamp(+c[k], 0, 1) : DEF[k];
  c.name = String(c.name || "").trim().slice(0, 24); if (!["", "app", "cf", "ai", "nomi"].includes(c.engine)) c.engine = ""; c.cfOk = c.cfOk === true;
  return c;
}
/* tko odgovara: izbor korisnika ako je spreman, inače prvo njegov AI, pa znanje aplikacije; besplatni AI (cf) nikad bez pristanka (cfOk) */
export const engineOf = (c, aiReady) => c.engine === "app" ? "app" : c.engine === "cf" && c.cfOk ? "cf" : c.engine === "nomi" && c.nomi && c.nomi.key && c.nomi.id ? "nomi" : aiReady ? "ai" : "app";

/* hitno: „poison” ili „vet”, a „sick” znači pratiti i javiti se veterinaru ako ne prolazi; bolje jednom previše nego premalo. Panika je strah, a ne hitan slučaj. */
const URGENT = [
  ["poison", /\b(otrov\w*|cokolad\w*|ksilitol\w*|xylitol|chocolate|grozd\w*|grapes?|raisins?|poison\w*|toxic|antifriz\w*|antifreeze|ibuprofen\w*|paracetamol\w*|rat bait|mamac\w*|meka za stakore|makadamij\w*|macadamia)\b/],
  ["vet", /\b(ne (moze )?dis(e|ati)|(tesko|otezano) dis\w*|gusi se|ugusio|ugusila|can ?t breathe|cannot breathe|not breathing|trouble breathing|chok(ing|es)|kolaps\w*|collaps\w*|onesvij\w*|bez svijesti|unconscious|passed out|epilep\w*|seizures?|convuls\w*|konvulz\w*|napuhan\w* trbuh|naduven\w*|nadut\w*|bloat\w*|swollen (belly|stomach)|jako krvari|ne prestaje krvar\w*|bleeding (a lot|heavily)|won ?t stop bleeding|pregazi\w*|udari\w* (ga |ju |je )?aut\w*|hit by a? ?car|toplinski udar|heat ?stroke|poskok\w*|zmij\w*|snake ?bite|blijede desni|pale gums)\b/],
  ["sick", /\b(povrac\w*|proljev\w*|ne (zeli |hoce )?(jesti|jede)|ne pije|sepa|krv u|krvav\w*|jako tuzan|vomit\w*|throwing up|diarrh?o?ea|(won ?t|not|doesn ?t|refuses to) (eat|eating|drink|drinking)|limping|blood in)\b/]
];
export function urgentOf(q) { const s = fold(q).replace(/[^a-z0-9]+/g, " ").trim(); for (const [k, re] of URGENT) if (re.test(s)) return k; return ""; }

export function intentOf(q) {
  const s = fold(q).replace(/[^a-z0-9]+/g, " ").trim();
  if (/^(bok|hej|cao|pozdrav|dobar dan|dobro jutro|dobra vecer|zdravo|hi|hello|hey|good morning)( \w+)?$/.test(s)) return "hello";
  if (/^(hvala\w*|super|odlicno|thanks|thank you|great)( \w+){0,2}$/.test(s)) return "thanks";
  if (/\b(sto|sta) (imamo |cemo |da |treba |radimo |je )*(danas|sad|sada)\b|^plan( za danas)?$|\b(danasnji|today s) plan\b|\bwhat (s|is|should|do|can).*\b(today|now)\b/.test(s)) return "today";
  if (/\b(tko|ko) si\b|\b(sto|sta) (sve )?(znas|mozes)\b|\bwho are you\b|\bwhat can you do\b/.test(s)) return "who";
  return "";
}
/* što pitanje traži: „gdje je…” dio aplikacije, „kad je bio…” zapis o psu */
export function wants(q) { const s = fold(q).trim(); return /^(gdje|di |otvori|where|open )|koliko .*\b(jesti|jede|hrane|dati)\b|how much .*\b(eat|feed|food)\b/.test(s) ? "app" : /^(kad|kada) (je|sam|smo|ima)\b|^(when|what) (was|did|is|were)\b.*\b(last|next|vaccin|due)|\b(zadnj|posljednj)\w*|\blast (time|walk|vaccin|weigh)/.test(s) ? "mine" : ""; }
/* redoslijed za odgovor: naziv i ključne riječi važniji su od teksta, a cijeli plan za problem od pojedine vježbe */
const KIND = {prob: 1.3, fear: 1.15, care: 1.15, skill: 1, art: 1}, TOPMIN = 3;
export function rank(hits, want = "") {
  const w = h => h.sc * (h.top < TOPMIN ? .3 : 1) * (h.all ? 1 : .6) * (h.it.ref ? KIND[h.it.ref[0]] || 1 : want === "app" && h.it.cat === "app" ? 3 : want === "mine" && !["app", "znanje", "novosti"].includes(h.it.cat) ? 3 : want === "mine" && h.it.cat === "app" ? 1.6 : .75);
  return hits.map(h => Object.assign({}, h, {w: w(h)})).sort((a, b) => b.w - a.w);
}
/* riječi pitanja koje pretrazi ne pomažu; ostatak ide u pretragu */
const FILL = new Set("mogu mozes moze mozemo trebam treba trebao trebala zelim hocu hoce prestane prestati nauciti naucim nauci pomozi pomoc reci objasni molim te mene meni njega nju njegov njezin njegove cesto stalno uvijek jako puno ako dok netko nesto radi raditi napraviti promijeniti mijenja mijenjam ukljuciti iskljuciti namjestiti nalazi change turn find can could should would i me he she his her him you please tell explain help stop make get teach always often too much keeps keep if about do dont doesnt".split(" "));
export function keyQuery(q) { const ws = String(q).split(/\s+/), out = ws.filter(w => { const f = fold(w).replace(/[^a-z0-9]+/g, ""); return f && !FILL.has(f); }); return out.length ? out.join(" ") : String(q); }

/* Nomi prima najviše 400 znakova na besplatnom računu, pa ide samo kratak opis psa i pitanje */
export const NOMI_MAX = 400;
export function nomiText(q, about, rule, max = NOMI_MAX) {
  q = String(q).replace(/\s+/g, " ").trim(); const pre = `[${about}. ${rule}] `;
  if (pre.length + q.length <= max) return pre + q;
  return q.length + rule.length + 3 <= max ? `[${rule}] ${q}` : q.slice(0, max);
}
export const nomiHide = k => k ? "•••• " + String(k).slice(-4) : "";
