/* Šetnje iz Android aplikacije (android/): aplikacija prepozna hodanje, snimi šetnju i otvori
   paw-to-paw.com/#setnja&nw=<podaci>. Podaci su JSON (deflate-raw, base64url), više šetnji odvojeno točkom.
   Uvoze se psu koji je odabran; duplikati se prepoznaju po id-u (aid). Sve ostaje na uređaju.
   Isto tako &bang=<podaci>: pucnjava koju je mobitel čuo (vrijeme, broj, područje; bez zvuka), #pucnjava. */
import { list, save, dog, S, local } from "./core.js";
import { L } from "./i18n.js";

async function decode(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")), u = Uint8Array.from(b, c => c.charCodeAt(0));
  const txt = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  return JSON.parse(txt);
}
export function importWalk(w) {
  const d = dog(); if (!d || !w || !w.id || !(w.end > w.start)) return false;
  if (list("walk").some(x => x.aid === w.id)) return false;
  const tr = (w.track || []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [p[0] / 1e5, p[1] / 1e5]);
  save({c: "walk", dog: d.id, start: w.start, end: w.end, dur: Math.round((w.end - w.start) / 1000), dist: Math.max(0, Math.round(w.dist || 0)),
    steps: w.steps || undefined, track: tr.length > 1 ? tr : [], media: [], trainings: [], source: "android", aid: String(w.id).slice(0, 60), by: S.me});
  return true;
}
/* vraća broj uvezenih šetnji; bez psa ih spremi za kasnije */
export async function takeHandoff() {
  const m = location.hash.match(/[#&?]nw=([A-Za-z0-9_.-]+)/), bm = location.hash.match(/[#&?]bang=([A-Za-z0-9_.-]+)/), r = /^#pucnjava\b/.test(location.hash) ? "#pucnjava" : "#setnja";
  let parts = m ? m[1].split(".").filter(Boolean) : [];
  if (m || bm) history.replaceState(null, "", location.pathname + location.search + r);
  const bangs = (bm ? bm[1].split(".").filter(Boolean) : []).concat(local.get("bangPending", []));
  if (bangs.length) {   // pucnjava koju je mobitel čuo u šetnji
    if (!dog()) local.set("bangPending", bangs.slice(-20));
    else { const B = await import("./bangs.js"); for (const p of bangs) { try { B.importHeard(await decode(p)); } catch (e) {} } local.set("bangPending", []); if (r !== "#pucnjava") B.takeOpen(); }
  }
  parts = parts.concat(local.get("nwPending", []));
  if (!parts.length) return 0;
  if (!dog()) { local.set("nwPending", parts.slice(-20)); return 0; }
  let n = 0;
  for (const p of parts) { try { if (importWalk(await decode(p))) n++; } catch (e) {} }
  local.set("nwPending", []);
  if (n) import("./ui.js").then(U => U.toast("check", L(`S mobitela dodano šetnji: ${n}`, `Walks added from the phone: ${n}`)));
  return n;
}
