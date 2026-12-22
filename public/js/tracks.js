/* Trase sa sata: GPX, TCX, FIT i ZIP (Garmin „izvorna datoteka” je ZIP s jednom .fit datotekom).
   Vlastiti mali dekoder FIT formata (samo zapisi s položajem i sesija), bez biblioteka trećih strana.
   parseTrack(ime, ArrayBuffer) → {pts: [[lat, lon, ms]], start, end, dist, sport} */
const enc = new TextDecoder();
export const hav = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export function thin(pts, max = 400) { if (pts.length <= max) return pts; const k = Math.ceil(pts.length / max); return pts.filter((p, i) => i % k === 0 || i === pts.length - 1); }

/* ---------- ZIP (središnji direktorij; metoda 0 ili deflate preko DecompressionStream) ---------- */
export async function unzip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("ZIP");
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = [];
  for (let k = 0; k < n && v.getUint32(p, true) === 0x02014b50; k++) {
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lh = v.getUint32(p + 42, true);
    const name = enc.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    const data = u8.subarray(lh + 30 + v.getUint16(lh + 26, true) + v.getUint16(lh + 28, true)).subarray(0, csize);
    out.push({name, data: method === 0 ? data.slice().buffer : method === 8 ? await inflate(data) : null});
  }
  return out.filter(f => f.data);
}
async function inflate(data) {
  const s = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(s).arrayBuffer();
}

/* ---------- FIT ---------- */
const FIT_EPOCH = 631065600, SEMI = 180 / 2 ** 31;
const BASE = {0x00: [1, "u8"], 0x01: [1, "i8"], 0x02: [1, "u8"], 0x83: [2, "i16"], 0x84: [2, "u16"], 0x85: [4, "i32"], 0x86: [4, "u32"], 0x88: [4, "f32"], 0x89: [8, "f64"], 0x0A: [1, "u8"], 0x8B: [2, "u16"], 0x8C: [4, "u32"], 0x0D: [1, "u8"]};
const INVALID = {u8: 0xFF, i8: 0x7F, u16: 0xFFFF, i16: 0x7FFF, u32: 0xFFFFFFFF, i32: 0x7FFFFFFF};
function readVal(v, o, bt, size, le) {
  const b = BASE[bt]; if (!b || b[0] !== size) return null;   // nizovi, tekst i 64-bitni brojevi nam ne trebaju
  const t = b[1], x = t === "u8" ? v.getUint8(o) : t === "i8" ? v.getInt8(o) : t === "u16" ? v.getUint16(o, le) : t === "i16" ? v.getInt16(o, le) : t === "u32" ? v.getUint32(o, le) : t === "i32" ? v.getInt32(o, le) : t === "f32" ? v.getFloat32(o, le) : v.getFloat64(o, le);
  if (INVALID[t] === x || (bt === 0x0A || bt === 0x8B || bt === 0x8C) && x === 0) return null;
  return x;
}
export function parseFit(buf) {
  const v = new DataView(buf), pts = [], sess = []; let off = 0;
  while (off + 12 <= buf.byteLength) {
    const hs = v.getUint8(off); if (hs < 12 || enc.decode(new Uint8Array(buf, off + 8, 4)) !== ".FIT") break;
    const end = off + hs + v.getUint32(off + 4, true); let p = off + hs; const defs = {}; let last = 0;
    while (p < end) {
      const h = v.getUint8(p++); let lt, def, ts = null;
      if (h & 0x80) { lt = (h >> 5) & 3; const o5 = h & 0x1F; ts = (last & ~0x1F) + o5 + (o5 >= (last & 0x1F) ? 0 : 0x20); last = ts; def = defs[lt]; }
      else if (h & 0x40) {
        const le = v.getUint8(p + 1) === 0, gm = v.getUint16(p + 2, le), nf = v.getUint8(p + 4); p += 5; const f = [];
        for (let i = 0; i < nf; i++, p += 3) f.push([v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2)]);
        let dev = 0; if (h & 0x20) { const nd = v.getUint8(p++); for (let i = 0; i < nd; i++, p += 3) dev += v.getUint8(p + 1); }
        defs[h & 0x0F] = {le, gm, f, dev}; continue;
      } else { lt = h & 0x0F; def = defs[lt]; }
      if (!def) throw new Error("FIT");
      const m = {}; for (const [num, size, bt] of def.f) { m[num] = readVal(v, p, bt, size, def.le); p += size; }
      p += def.dev;
      if (m[253] != null) last = m[253]; else if (ts != null) m[253] = ts;
      if (def.gm === 20 && m[0] != null && m[1] != null && m[253] != null) pts.push([m[0] * SEMI, m[1] * SEMI, (m[253] + FIT_EPOCH) * 1000]);
      if (def.gm === 18) sess.push({start: m[2] != null ? (m[2] + FIT_EPOCH) * 1000 : null, dur: m[7] != null ? m[7] / 1000 : null, dist: m[9] != null ? m[9] / 100 : null, sport: m[5]});
    }
    off = end + 2;   // CRC; može slijediti još jedna povezana FIT datoteka
  }
  return {pts: pts.filter(q => Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180 && !(q[0] === 0 && q[1] === 0)), sess};
}

/* ---------- GPX / TCX ---------- */
function parseXml(text) {
  const x = new DOMParser().parseFromString(text, "application/xml");
  let pts = [...x.getElementsByTagName("trkpt")].map(p => [+p.getAttribute("lat"), +p.getAttribute("lon"), Date.parse((p.getElementsByTagName("time")[0] || {}).textContent || "") || 0]);
  if (!pts.length) pts = [...x.getElementsByTagName("Trackpoint")].map(p => { const la = p.getElementsByTagName("LatitudeDegrees")[0], lo = p.getElementsByTagName("LongitudeDegrees")[0], t = p.getElementsByTagName("Time")[0]; return la && lo ? [+la.textContent, +lo.textContent, Date.parse(t ? t.textContent : "") || 0] : null; }).filter(Boolean);
  return pts;
}

/* jedna datoteka (ili ZIP) → trasa */
export async function parseTrack(name, buf) {
  const low = String(name || "").toLowerCase(), u8 = new Uint8Array(buf.slice(0, 4));
  if (low.endsWith(".zip") || (u8[0] === 0x50 && u8[1] === 0x4b)) {
    const files = await unzip(buf), f = files.find(x => /\.(fit|gpx|tcx)$/i.test(x.name)); if (!f) throw new Error("ZIP bez FIT/GPX/TCX datoteke");
    return parseTrack(f.name, f.data);
  }
  let pts, sess = [];
  if (low.endsWith(".fit") || enc.decode(new Uint8Array(buf, 8, 4)) === ".FIT") ({pts, sess} = parseFit(buf));
  else pts = parseXml(enc.decode(buf));
  pts = pts.filter(p => isFinite(p[0]) && isFinite(p[1]));
  let dist = 0; for (let i = 1; i < pts.length; i++) dist += hav(pts[i - 1], pts[i]);
  const s = sess[0] || {};
  const start = s.start || (pts[0] && pts[0][2]) || 0, end = pts.length && pts[pts.length - 1][2] ? pts[pts.length - 1][2] : s.dur ? start + s.dur * 1000 : start;
  return {pts, start, end, dist: s.dist != null && s.dist > 0 ? s.dist : dist, dur: s.dur || Math.round((end - start) / 1000), kind: low.endsWith(".tcx") ? "tcx" : low.endsWith(".gpx") ? "gpx" : "fit"};
}
