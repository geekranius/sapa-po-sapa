/* Pas kao ilustracija s kosturom: organski obrisi (glatke krivulje), anatomske noge
   (prednja: rame–lakat–zapešće–šapa, stražnja: kuk–koljeno–skočni zglob–šapa), rep koji se savija u valu,
   sekundarni pokreti (glava i rep kasne, uši na opruzi), disanje, treptanje, nakretanje glave.
   window.dogSVG(o) → statična slika · window.DogRig → živa animacija · window.DOG → pomoćno za uređivač */
(() => {
const G = 142, D2R = Math.PI / 180, R2D = 180 / Math.PI;
const hex = h => { h = String(h || "#b07a45").replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => { const c = hex(a), d = hex(b); return "#" + c.map((v, i) => Math.round(v + (d[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const lum = h => { const [r, g, b] = hex(h); return (r * 299 + g * 587 + b * 114) / 1000; };
const shade = (c, k) => lum(c) > 200 ? mix(c, "#7d776c", k * 1.15) : mix(c, "#000", k);
const light = (c, k) => mix(c, "#fff", k);
const line = c => lum(c) < 60 ? mix(c, "#000", .55) : shade(c, .32);
const f1 = n => (Math.round(n * 10) / 10);
const P = (x, y) => f1(x) + " " + f1(y);
const V = {add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, k) => [a[0] * k, a[1] * k], len: a => Math.hypot(a[0], a[1]) || 1e-6,
  rot: (a, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return [a[0] * c - a[1] * s, a[0] * s + a[1] * c]; }, lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]};
V.norm = a => V.mul(a, 1 / V.len(a)); V.perp = a => [-a[1], a[0]];
let UID = 0;

/* Catmull-Rom → Bezier */
function cr(pts, closed, k = 1) {
  const n = pts.length; if (n < 2) return "";
  const g = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${P(pts[0][0], pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6 * k, p1[1] + (p2[1] - p0[1]) / 6 * k], c2 = [p2[0] - (p3[0] - p1[0]) / 6 * k, p2[1] - (p3[1] - p1[1]) / 6 * k];
    d += ` C${P(c1[0], c1[1])} ${P(c2[0], c2[1])} ${P(p2[0], p2[1])}`;
  }
  return d + (closed ? " Z" : "");
}
/* ud (noga, rep): niz točaka i širina → zatvoren organski oblik + lijevi i desni rub */
function limb(pts, ws, capEnd = true) {
  const n = pts.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = V.norm(V.sub(b, a)), nn = V.perp(t);
    Lp.push(V.add(pts[i], V.mul(nn, ws[i] / 2))); Rp.push(V.sub(pts[i], V.mul(nn, ws[i] / 2)));
  }
  const tEnd = V.norm(V.sub(pts[n - 1], pts[n - 2])), cap = V.add(pts[n - 1], V.mul(tEnd, ws[n - 1] * .45));
  const tSt = V.norm(V.sub(pts[0], pts[1])), cap0 = V.add(pts[0], V.mul(tSt, ws[0] * .4));
  const ring = [cap0, ...Lp, ...(capEnd ? [cap] : []), ...Rp.slice().reverse()];
  return {d: cr(ring, true), L: Lp, R: Rp};
}

/* ---------- izgled ---------- */
const BUILD = {   // BL tijelo, BH visina prsa, LL noge, W debljina noge, HR glava, NK vrat, tuck struk
  toy:     {BL: 72,  BH: 36, LL: 30, W: 9,  HR: 23, NK: 10, tuck: .38},
  slim:    {BL: 104, BH: 40, LL: 56, W: 9.5, HR: 18, NK: 26, tuck: .05},
  medium:  {BL: 100, BH: 47, LL: 44, W: 12.5, HR: 21, NK: 18, tuck: .3},
  athletic:{BL: 100, BH: 45, LL: 50, W: 12, HR: 20, NK: 22, tuck: .2},
  stocky:  {BL: 90,  BH: 54, LL: 30, W: 16, HR: 25, NK: 8,  tuck: .45},
  long:    {BL: 122, BH: 41, LL: 19, W: 12.5, HR: 20, NK: 14, tuck: .38},
  giant:   {BL: 116, BH: 61, LL: 50, W: 18, HR: 27, NK: 16, tuck: .35},
  fluffy:  {BL: 92,  BH: 52, LL: 36, W: 14, HR: 24, NK: 10, tuck: .5}
};
const DEF = {build: "medium", head: "round", muzzle: .5, ears: "drop", tail: "saber", coat: "short", pattern: "solid",
  c1: "#b07a45", c2: "#2b2522", c3: "#f5f1e8", c4: "#c47a35", eye: "#5a3a1e", nose: "#1b1b22",
  acc: {collar: "#ff6b4a", tag: true, bandana: "", harness: "", sweater: "", hat: "", glasses: false, bow: ""}};
const LEGACY_EARS = {prick: "prick", flop: "drop", half: "half", fold: "button", long: "long"};
const LEGACY_TAIL = {low: "saber", curl: "curl", up: "sickle"};
function normLook(o) {
  o = o || {};
  const L = Object.assign({}, DEF, o.look || {});
  L.acc = Object.assign({}, DEF.acc, (o.look && o.look.acc) || {});
  if (!o.look) { if (o.coat) L.c1 = o.coat; if (o.ears) L.ears = LEGACY_EARS[o.ears] || o.ears; if (o.tail) L.tail = LEGACY_TAIL[o.tail] || o.tail; }
  L.pat = new Set(String(L.pattern || "solid").split("+"));
  L.B = Object.assign({}, BUILD[L.build] || BUILD.medium);
  L.mz = Math.max(0, Math.min(1, +L.muzzle));
  L.B.HR *= 1.15; L.B.R = L.B.LL + L.B.BH * .36;
  L.fit = {giant: .8, slim: .9, athletic: .93, fluffy: .97}[L.build] || 1;
  return L;
}
const JS = B => [B.BL * .29, B.BH * .14], JH = B => [-B.BL * .31, B.BH * .06];

/* ---------- inverzna kinematika ---------- */
function ik(J, T, a, b, bend) {
  const dx = T[0] - J[0], dy = T[1] - J[1], d = Math.hypot(dx, dy) || .001;
  const dd = Math.max(Math.abs(a - b) + .5, Math.min(a + b - .05, d));
  const base = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (a * a + dd * dd - b * b) / (2 * a * dd))));
  const ka = base + bend * A;
  return {K: [J[0] + a * Math.cos(ka), J[1] + a * Math.sin(ka)], P: [J[0] + dd * Math.cos(base), J[1] + dd * Math.sin(base)]};
}

/* ---------- položaji ---------- */
function poseState(L, pose, ph = 0) {
  const B = L.B, R = B.R, s = {bx: 112, by: 0, br: 0, nk: -60, ht: 0, tl: 0, ear: 0, pant: .35, ff: 0, hf: 0, rest: 0, wag: 1, liftF: 0, paws: {}};
  const W = (p, st) => V.add([st.bx, st.by], V.rot(p, st.br * D2R));
  const standY = G - R * .99 - B.BH * .12;
  const gait = (stride, lift, offs) => { const o = {};
    for (const k in offs) { const t = ((ph + offs[k]) % 1 + 1) % 1, stance = .6; let x, y = G, l = 0;
      if (t < stance) x = stride / 2 - stride * (t / stance);
      else { const u = (t - stance) / (1 - stance); x = -stride / 2 + stride * (.5 - Math.cos(u * Math.PI) / 2); l = Math.sin(u * Math.PI); y = G - lift * l; }
      o[k] = [x, y, l]; } return o; };
  if (pose === "sit" || pose === "paw") {
    /* sjedi: stražnjica na podu (kuk nisko), prsa uspravna, prednje noge okomite, stražnje šape tik ispred bedra */
    const h = B.BH * .34, sinA = Math.max(.3, Math.min(.86, (R * .97 - h) / (B.BL * .6)));
    s.br = -Math.asin(sinA) * R2D;
    const hw = [112 - B.BL * .22, G - h], hp = V.rot(JH(B), s.br * D2R);
    s.bx = hw[0] - hp[0]; s.by = hw[1] - hp[1];
    const S = W(JS(B), s), H = W(JH(B), s);
    s.paws = {fn: [S[0] + 1, G], ff: [S[0] + 7, G], hn: [H[0] + B.BL * .17, G], hf: [H[0] + B.BL * .22, G]};
    s.nk = -46; s.ht = 12; s.tl = 0; s.rest = 1; s.pant = .7; s.hf = 1;
    if (pose === "paw") { s.paws.fn = [S[0] + R * .62, G - R * .4]; s.liftF = 1; s.ht = 4; s.pant = .9; s.nk = -40; }
  } else if (pose === "down") {
    s.by = G - B.BH * .5; s.br = -3;
    const S = W(JS(B), s), H = W(JH(B), s);
    s.paws = {fn: [S[0] + R * .78, G - 1], ff: [S[0] + R * .88, G - 1], hn: [H[0] + B.BL * .34, G - 1], hf: [H[0] + B.BL * .4, G - 1]};
    s.nk = -40; s.ht = 6; s.rest = 1; s.pant = .25; s.ff = 1; s.hf = 1;
  } else if (pose === "bow") {
    s.by = standY + B.BH * .12; s.br = 15;
    const S = W(JS(B), s), H = W(JH(B), s);
    s.paws = {fn: [S[0] + R * .7, G - 1], ff: [S[0] + R * .8, G - 1], hn: [H[0] + 1, G], hf: [H[0] + 7, G]};
    s.nk = -24; s.ht = -10; s.tl = -15; s.pant = 1; s.wag = 1.7; s.ff = 1;
  } else {
    s.by = standY;
    const walk = pose === "walk", run = pose === "run";
    const S = W(JS(B), s), H = W(JH(B), s);
    if (walk || run) {
      const g = gait(run ? B.BL * .62 : B.BL * .32, run ? B.LL * .55 : B.LL * .26, run ? {hn: 0, hf: .08, fn: .5, ff: .58} : {hn: 0, fn: .25, hf: .5, ff: .75});
      s.paws = {fn: [S[0] + 2 + g.fn[0], g.fn[1]], ff: [S[0] + 8 + g.ff[0], g.ff[1]], hn: [H[0] - 1 + g.hn[0], g.hn[1]], hf: [H[0] + 6 + g.hf[0], g.hf[1]]};
      s.lift = {fn: g.fn[2], ff: g.ff[2], hn: g.hn[2], hf: g.hf[2]};
      const bob = Math.sin(ph * Math.PI * (run ? 2 : 4));
      s.by += bob * (run ? 4.5 : 1.3); s.br = run ? Math.sin(ph * Math.PI * 2) * 6 : Math.sin(ph * Math.PI * 4) * .8;
      s.ear = run ? -.9 : -.15; s.nk = run ? -36 : -52; s.ht = run ? 10 : 2 + Math.sin(ph * Math.PI * 4 + 1) * 2.5; s.pant = run ? 1 : .75; s.tl = run ? -12 : 0;
    } else {
      s.paws = {fn: [S[0] + 3, G], ff: [S[0] + 10, G], hn: [H[0] - 2, G], hf: [H[0] + 6, G]};
      if (pose === "sniff") { s.br = 8; s.nk = 30; s.ht = 26; s.pant = 0; s.tl = -6; s.by = standY + 2; }
    }
  }
  return s;
}
const LK = ["bx", "by", "br", "nk", "ht", "tl", "ear", "pant", "ff", "hf", "rest", "wag", "liftF"];
function lerpState(a, b, t, th = t) {
  const o = Object.assign({}, b);
  LK.forEach(k => { const x = a[k] ?? 0, y = b[k] ?? 0, tt = (k === "nk" || k === "ht" || k === "tl") ? th : t; o[k] = x + (y - x) * tt; });
  o.paws = {}; for (const k in b.paws) { const p = (a.paws && a.paws[k]) || b.paws[k]; const q = b.paws[k];
    const arc = Math.sin(Math.PI * t) * (Math.abs(q[0] - p[0]) > 6 || Math.abs(q[1] - p[1]) > 6 ? 7 : 0);
    o.paws[k] = [p[0] + (q[0] - p[0]) * t, Math.min(G, p[1] + (q[1] - p[1]) * t - arc)]; }
  o.lift = {}; for (const k in b.paws) o.lift[k] = Math.max((b.lift || {})[k] || 0, G - o.paws[k][1] > 2 ? Math.min(1, (G - o.paws[k][1]) / 14) : 0);
  return o;
}

/* ---------- dijelovi ---------- */
function rng(seed) { let x = seed || 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
function seedOf(L) { let h = 7; String(L.c1 + L.c2 + L.pattern + L.build).split("").forEach(c => h = (h * 31 + c.charCodeAt(0)) % 2147483647); return h; }

function bodyPts(B, throat, nape, fluff) {
  const {BL, BH, tuck} = B, f = fluff ? 1.06 : 1;
  return [
    [BL * .2, -BH * .5 * f], [-BL * .08, -BH * .47 * f], [-BL * .36, -BH * .49 * f], [-BL * .53, -BH * .24 * f],
    [-BL * .56, BH * .04], [-BL * .46, BH * .34],
    [-BL * .24, BH * (.26 + tuck * .02) - BH * tuck * .35],
    [BL * .04, BH * (.38 + (.1 - tuck * .25))],
    [BL * .27, BH * .52 * f], [BL * .46, BH * .3 * f], [BL * .53, BH * .02],
    V.lerp([BL * .53, BH * .02], throat, .5).map((v, i) => v + (i ? 0 : BL * .02 * f)),
    throat, nape,
    V.lerp(nape, [BL * .2, -BH * .5], .55).map((v, i) => v - (i ? BH * .03 : 0))
  ];
}
function patternBody(L, B, r, thr) {
  const {BL, BH} = B, p = L.pat, out = [];
  if (p.has("sable")) out.push(`<ellipse cx="0" cy="${f1(-BH * .6)}" rx="${f1(BL * .62)}" ry="${f1(BH * .45)}" fill="${L.c2}" opacity=".45"/>`);
  if (p.has("saddle")) out.push(`<path d="${cr([[-BL * .56, -BH * .08], [-BL * .35, -BH * .6], [BL * .05, -BH * .62], [BL * .3, -BH * .5], [BL * .32, -BH * .15], [BL * .05, BH * .08], [-BL * .3, BH * .05]], true)}" fill="${L.c2}"/>`);
  if (p.has("pied")) out.push(`<path d="${cr([[-BL * .55, -BH * .3], [-BL * .35, -BH * .65], [-BL * .1, -BH * .5], [-BL * .12, BH * .1], [-BL * .4, BH * .25]], true)}" fill="${L.c2}"/><ellipse cx="${f1(BL * .08)}" cy="${f1(-BH * .42)}" rx="${f1(BL * .12)}" ry="${f1(BH * .18)}" fill="${L.c2}"/>`);
  if (p.has("merle")) for (let i = 0; i < 10; i++) { const cx = (r() - .5) * BL, cy = (r() - .6) * BH; out.push(`<path d="${cr([[0, 0], [5 + r() * 7, -2 - r() * 4], [8 + r() * 6, 3 + r() * 3], [2, 4 + r() * 4]].map(q => [q[0] + cx, q[1] + cy]), true)}" fill="${L.c2}" opacity=".85"/>`); }
  if (p.has("spots")) for (let i = 0; i < 28; i++) out.push(`<circle cx="${f1((r() - .5) * BL * 1.1)}" cy="${f1((r() - .5) * BH)}" r="${f1(1.5 + r() * 2.6)}" fill="${L.c2}"/>`);
  if (p.has("ticked")) for (let i = 0; i < 50; i++) out.push(`<circle cx="${f1((r() - .5) * BL * 1.1)}" cy="${f1((r() - .5) * BH)}" r="${f1(.7 + r() * 1.2)}" fill="${L.c2}" opacity=".8"/>`);
  if (p.has("brindle")) for (let i = -7; i < 8; i++) out.push(`<path d="M${P(i * BL * .08, -BH * .65)} q${P(BL * .04, BH * .55)} ${P(-BL * .02, BH * 1.3)}" stroke="${L.c2}" stroke-width="${f1(1.4 + r() * 1.6)}" fill="none" opacity=".5" stroke-linecap="round"/>`);
  const white = p.has("tux") || p.has("husky") ? L.c3 : null;
  if (p.has("husky")) out.push(`<path d="${cr([[-BL * .62, BH * .15], [-BL * .2, BH * .02], [BL * .3, -BH * .05], [BL * .62, BH * .1], [BL * .62, BH * .8], [-BL * .62, BH * .8]], true)}" fill="${L.c3}"/>`);
  if (p.has("tux") || p.has("chest")) out.push(`<path d="${cr([[BL * .34, -BH * .05], [BL * .56, BH * .0], [BL * .5, BH * .45], [BL * .3, BH * .6], [BL * .26, BH * .25]], true)}" fill="${L.c3}"/>` + (p.has("tux") ? `<ellipse cx="${f1(BL * .05)}" cy="${f1(BH * .5)}" rx="${f1(BL * .3)}" ry="${f1(BH * .12)}" fill="${L.c3}"/>` : ""));
  if (white) out.push(`<path d="M${P(BL * .46, BH * .15)} Q${P(thr[0] + 6, (BH * .15 + thr[1]) / 2)} ${P(thr[0], thr[1])}" stroke="${white}" stroke-width="${f1(B.HR * .8)}" stroke-linecap="round" fill="none"/>`);
  if (p.has("tan")) out.push(`<ellipse cx="${f1(BL * .44)}" cy="${f1(BH * .22)}" rx="${f1(BL * .07)}" ry="${f1(BH * .18)}" fill="${L.c4}"/><ellipse cx="${f1(-BL * .5)}" cy="${f1(BH * .05)}" rx="${f1(BL * .05)}" ry="${f1(BH * .12)}" fill="${L.c4}"/>`);
  if (L.acc.sweater) out.push(`<path d="${cr([[-BL * .22, -BH], [BL * .3, -BH], [BL * .32, BH], [-BL * .2, BH]], true, .2)}" fill="${L.acc.sweater}"/>` +
    [0, 1, 2].map(i => `<path d="M${P(-BL * .2, -BH * .32 + i * BH * .28)} h${f1(BL * .5)}" stroke="${light(L.acc.sweater, .55)}" stroke-width="2.4" stroke-dasharray="4 3"/>`).join("") +
    `<rect x="${f1(BL * .27)}" y="${f1(-BH)}" width="${f1(BL * .05)}" height="${f1(BH * 2)}" fill="${shade(L.acc.sweater, .2)}"/>`);
  if (L.acc.harness) { const hc = L.acc.harness; out.push(`<path d="M${P(BL * .12, -BH * .7)} Q${P(BL * .16, 0)} ${P(BL * .1, BH * .7)}" stroke="${hc}" stroke-width="7" fill="none"/><path d="M${P(BL * .12, -BH * .02)} L${P(BL * .62, -BH * .12)}" stroke="${hc}" stroke-width="6"/><rect x="${f1(BL * .02)}" y="${f1(-BH * .6)}" width="${f1(BL * .2)}" height="7" rx="3" fill="${shade(hc, .25)}"/><circle cx="${f1(BL * .12)}" cy="${f1(-BH * .46)}" r="3" fill="#cfd3da"/>`); }
  return out.join("");
}
function fringe(L, B, col, ln) {
  const {BL, BH} = B, c = L.coat; let o = "";
  if (c === "long" || c === "silky" || c === "fluffy") {
    const pts = [[-BL * .5, BH * .2]], depth = c === "silky" ? .28 : c === "fluffy" ? .1 : .16;
    for (let i = 0; i <= 9; i++) { const x = -BL * .46 + i * BL * .1; pts.push([x, BH * (.38 + depth + (i % 2 ? -.06 : .04) + (i > 5 ? .06 : 0))]); }
    pts.push([BL * .52, BH * .3], [BL * .2, BH * .1], [-BL * .3, BH * .05]);
    o += `<path d="${cr(pts, true)}" fill="${col}" stroke="${ln}" stroke-width="1.6"/>`;
  }
  if (c === "fluffy" || c === "long") o += `<path d="${cr([[BL * .36, -BH * .45], [BL * .62, -BH * .25], [BL * .64, BH * .2], [BL * .5, BH * .55], [BL * .3, BH * .3]], true)}" fill="${col}" stroke="${ln}" stroke-width="1.6"/>`;
  if (c === "curly") { for (let i = 0; i < 18; i++) { const a = Math.PI * .95 + i / 17 * Math.PI * 1.1; o += `<circle cx="${f1(Math.cos(a) * BL * .5)}" cy="${f1(Math.sin(a) * BH * .5)}" r="${f1(BH * .13)}" fill="${col}" stroke="${ln}" stroke-width="1.4"/>`; } }
  return o;
}
function earShape(type, r) {
  const q = (x, y) => [x * r, y * r];
  switch (type) {
    case "prick": return {a: q(-.2, -.7), pts: [q(-.58, -.5), q(-.5, -1.1), q(-.28, -1.72), q(-.1, -1.2), q(.12, -.7)], inner: [q(-.44, -.62), q(-.28, -1.4), q(-.04, -.76)]};
    case "bat": return {a: q(-.25, -.68), pts: [q(-.66, -.48), q(-.68, -1.15), q(-.32, -1.62), q(.02, -1.25), q(.16, -.72)], inner: [q(-.52, -.6), q(-.32, -1.36), q(-.02, -.8)]};
    case "half": return {a: q(-.18, -.72), pts: [q(-.54, -.56), q(-.42, -1.1), q(-.18, -1.36), q(.12, -1.18), q(.14, -.76)]};
    case "rose": return {a: q(-.45, -.62), pts: [q(-.8, -.5), q(-.66, -.92), q(-.3, -.88), q(-.12, -.72), q(-.48, -.6)]};
    case "button": return {a: q(-.12, -.8), pts: [q(-.48, -.74), q(-.12, -1.06), q(.24, -.8), q(.24, -.42), q(.1, -.3), q(-.2, -.56)]};
    case "long": return {a: q(-.3, -.6), drop: 1, pts: [q(-.6, -.66), q(-.2, -.88), q(.08, -.6), q(.12, .3), q(-.02, 1.15), q(-.32, 1.3), q(-.55, .95), q(-.66, .1)]};
    case "feather": return {a: q(-.3, -.6), drop: 1, pts: [q(-.6, -.66), q(-.2, -.9), q(.1, -.58), q(.24, .4), q(.12, 1.1), q(-.02, 1.38), q(-.16, 1.18), q(-.3, 1.42), q(-.44, 1.16), q(-.6, 1.22), q(-.7, .2)]};
    default: return {a: q(-.24, -.62), drop: 1, pts: [q(-.56, -.68), q(-.18, -.9), q(.1, -.62), q(.14, .05), q(-.02, .44), q(-.36, .5), q(-.6, .12)]};
  }
}
function headGeo(L) {
  const r = L.B.HR, m = L.mz, flat = L.head === "flat", wedge = L.head === "wedge", broad = L.head === "broad";
  const sw = wedge ? .92 : broad ? 1.08 : 1, ml = r * (flat ? .17 : .28 + m * .95), mh = r * (flat ? .82 : .76 - m * .2) * (broad ? 1.1 : 1);
  const st = r * (.46 * sw), top = wedge ? .84 : 1;
  const nose = [st + ml + r * .02, -r * .17 + (flat ? -r * .06 : 0)];
  const pts = [[-r * .92 * sw, -r * .02], [-r * .62 * sw, -r * .74 * top], [-r * .05, -r * .94 * top], [r * .36 * sw, -r * .74 * top], [st + r * .06, -r * (flat ? .44 : .36)],
    [st + ml * .55, -r * .27], [st + ml, -r * .25], [st + ml + r * .12, -r * .06], [st + ml + r * .04, mh * .42 - r * .12], [st + ml * .5, mh * .56], [st - r * .06, r * .52],
    [-r * .14, r * .62], [-r * .64 * sw, r * .44]];
  const eye = flat ? [r * .32, -r * .24] : [st - r * .16, -r * .36];
  return {r, ml, mh, st, flat, nose, pts, eye, er: r * (L.build === "toy" ? .2 : .16), jaw: [st - r * .05, r * .44], mouthFront: [st + ml - r * .02, mh * .26]};
}

function head(L, s) {
  const H = headGeo(L), {r, ml, mh, st, eye, er} = H, p = L.pat, c1 = L.c1, ln = line(c1), id = s.id;
  const earCol = (p.has("saddle") || p.has("pied") || p.has("mask") || p.has("spots")) ? L.c2 : shade(c1, .06);
  const muzCol = (p.has("tux") || p.has("husky")) ? L.c3 : p.has("tan") ? L.c4 : (p.has("saddle") || p.has("mask")) ? L.c2 : null;
  const earSvg = side => { const e = earShape(L.ears, r), sp = s.earSpring || 0;
    const rot = (side ? 0 : -8) + (e.drop ? (s.ear * -30 + sp) : (s.ear * -10 + sp * .25)) + (side ? (s.earw || 0) : 0);
    const col = side ? earCol : shade(earCol, .3), d = cr(e.pts, true, .9);
    return `<g transform="translate(${side ? 0 : f1(r * .24)} ${side ? 0 : f1(-r * .05)}) rotate(${f1(rot)} ${P(e.a[0], e.a[1])})"><path d="${d}" fill="${col}" stroke="${line(col)}" stroke-width="${side ? 1.5 : 1}" stroke-linejoin="round"/>${e.inner && side ? `<path d="${cr(e.inner, true, .8)}" fill="${mix(col, "#e8a0a0", .45)}"/>` : ""}${L.coat === "curly" && side && e.drop ? [0, 1, 2].map(i => `<circle cx="${f1(-r * .25)}" cy="${f1(r * (-.15 + i * .38))}" r="${f1(r * .27)}" fill="${col}" stroke="${line(col)}" stroke-width="1.2"/>`).join("") : ""}</g>`; };
  const pant = Math.max(0, s.pant || 0), dpath = cr(H.pts, true, .95);
  let o = `<g transform="translate(${P(s.hx, s.hy)}) rotate(${f1(s.ha)})"><defs><clipPath id="${id}h"><path d="${dpath}"/></clipPath></defs>`;
  o += earSvg(0);
  if (L.coat === "fluffy") o += `<path d="${cr([[-r * 1.1, -r * .1], [-r * .7, -r * .9], [-r * .2, -r * .4], [r * .1, r * .7], [-r * .5, r * 1.05], [-r * 1.15, r * .5]], true)}" fill="${shade(c1, .04)}" stroke="${ln}" stroke-width="1.4"/>`;
  if (pant > .08) { const j = H.jaw, f = H.mouthFront, drop = r * .34 * pant;
    o += `<path d="${cr([[j[0], j[1] - r * .02], [f[0], f[1]], [f[0] - r * .05, f[1] + drop + r * .08], [j[0] + r * .1, j[1] + drop * .6]], true, .6)}" fill="#5a2230"/>`;
    o += `<path d="${cr([[f[0] - ml * .55, f[1] + r * .06], [f[0] - r * .02, f[1] + r * .1], [f[0] - r * .02, f[1] + drop + r * .32], [f[0] - r * .2, f[1] + drop + r * .42], [f[0] - ml * .45 - r * .1, f[1] + drop * .7]], true)}" fill="#ee7d8b" stroke="#c95666" stroke-width="1"/>`; }
  o += `<path d="${dpath}" fill="${c1}" stroke="${ln}" stroke-width="1.7" stroke-linejoin="round"/>`;
  if (L.coat === "curly") o += [[-.5, -.82], [-.05, -1.02], [.32, -.84], [-.82, -.38]].map(c => `<circle cx="${f1(c[0] * r)}" cy="${f1(c[1] * r)}" r="${f1(r * .4)}" fill="${c1}" stroke="${ln}" stroke-width="1.2"/>`).join("");
  let pat = "";
  if (p.has("husky")) pat += `<path d="${cr([[r * .02, -r * .95], [r * .6, -r * .55], [st + ml + r * .2, -r * .2], [st + ml, r * .7], [-r * .7, r * .9], [-r * .3, r * .1]], true)}" fill="${L.c3}"/><ellipse cx="${f1(eye[0] - er * .2)}" cy="${f1(eye[1] - er * .3)}" rx="${f1(er * 1.6)}" ry="${f1(er * 1.15)}" fill="${c1}"/>`;
  if (p.has("tux") && !p.has("husky")) pat += `<path d="${cr([[r * .32, -r * 1.0], [r * .46, -r * .45], [st + ml * .4, -r * .1], [st + ml + r * .3, r * .1], [st + ml, r * .8], [st - r * .1, r * .8], [r * .3, -r * .2], [r * .2, -r * .9]], true)}" fill="${L.c3}"/>`;
  if (muzCol && !p.has("husky") && !p.has("tux")) pat += `<ellipse cx="${f1(st + ml * .55 + r * .05)}" cy="${f1(r * .1)}" rx="${f1(ml * .6 + r * .2)}" ry="${f1(mh * .55)}" fill="${muzCol}"/>`;
  if (p.has("mask")) pat += `<ellipse cx="${f1(eye[0] + er * .2)}" cy="${f1(eye[1] + er * .1)}" rx="${f1(er * 1.55)}" ry="${f1(er * 1.3)}" fill="${L.c2}" opacity=".9"/>`;
  if (p.has("pied")) pat += `<path d="${cr([[-r, -r * .9], [r * .2, -r], [r * .4, -r * .2], [-r * .1, r * .2], [-r, r * .2]], true)}" fill="${L.c2}"/>`;
  if (p.has("merle")) pat += `<ellipse cx="${f1(-r * .35)}" cy="${f1(-r * .4)}" rx="${f1(r * .35)}" ry="${f1(r * .24)}" fill="${L.c2}" opacity=".85"/>`;
  if (p.has("spots")) pat += [[-.45, -.3], [.05, -.62], [-.25, .3], [.4, .45], [-.6, .1]].map(c => `<circle cx="${f1(c[0] * r)}" cy="${f1(c[1] * r)}" r="${f1(r * .09)}" fill="${L.c2}"/>`).join("");
  if (p.has("tan")) pat += `<ellipse cx="${f1(st + ml * .4)}" cy="${f1(mh * .35)}" rx="${f1(ml * .5 + r * .2)}" ry="${f1(mh * .32)}" fill="${L.c4}"/><ellipse cx="${f1(eye[0] - er * .1)}" cy="${f1(eye[1] - er * 1.55)}" rx="${f1(er * .75)}" ry="${f1(er * .48)}" fill="${L.c4}"/>`;
  pat += `<path d="${cr([[-r * .8, -r * .25], [-r * .3, -r * .82], [r * .3, -r * .72]], false)}" stroke="${light(c1, .32)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/>`;
  pat += `<ellipse cx="${f1(-r * .25)}" cy="${f1(r * .55)}" rx="${f1(r * .8)}" ry="${f1(r * .35)}" fill="#000" opacity=".08"/>`;
  o += `<g clip-path="url(#${id}h)">${pat}</g>`;
  if (L.coat === "wire") o += `<path d="${cr([[st + ml * .3, mh * .42], [st + ml + r * .02, mh * .45], [st + ml * .75, mh * 1.0], [st + ml * .3, mh * .95]], true)}" fill="${light(muzCol || c1, .1)}" stroke="${line(muzCol || c1)}" stroke-width="1.1"/><path d="M${P(eye[0] - er * 1.4, eye[1] - er * 1.3)} q${P(er * 1.2, -er * .9)} ${P(er * 2.4, -er * .1)}" stroke="${light(c1, .25)}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const ns = r * (H.flat ? .2 : .17), nx = H.nose[0], ny = H.nose[1];
  o += `<path d="${cr([[nx - ns * 1.1, ny - ns * .4], [nx + ns * .2, ny - ns * .75], [nx + ns * .9, ny - ns * .2], [nx + ns * .5, ny + ns * .55], [nx - ns * .6, ny + ns * .5]], true)}" fill="${L.nose}"/><ellipse cx="${f1(nx - ns * .1)}" cy="${f1(ny - ns * .35)}" rx="${f1(ns * .4)}" ry="${f1(ns * .18)}" fill="#fff" opacity=".5"/>`;
  o += `<path d="M${P(nx - ns * .1, ny + ns * .5)} Q${P(nx - ns * .1, H.mouthFront[1] - r * .02)} ${P(H.mouthFront[0] - r * .04, H.mouthFront[1])} Q${P(st + ml * .3, H.mouthFront[1] + r * (pant > .08 ? .02 : .1))} ${P(H.jaw[0], H.jaw[1] - r * .04)}" stroke="${line(muzCol || c1)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  const bl = s.blink || 0, ey = 1 - bl * .9, look = s.look || 0;
  o += `<g transform="translate(${P(eye[0], eye[1])}) rotate(${H.flat ? 0 : -8})"><path d="M${P(-er * 1.15, 0)} Q${P(0, -er * 1.25 * ey)} ${P(er * 1.15, 0)} Q${P(0, er * 1.0 * ey)} ${P(-er * 1.15, 0)} Z" fill="${mix(L.eye, "#000", .55)}"/>`;
  if (bl < .7) o += `<circle cx="${f1(er * .18 + look * er * .2)}" cy="0" r="${f1(er * .78 * Math.min(1, ey * 1.2))}" fill="${L.eye}"/><circle cx="${f1(er * .24 + look * er * .2)}" cy="0" r="${f1(er * .42 * ey)}" fill="#120d0a"/><circle cx="${f1(er * .5)}" cy="${f1(-er * .32 * ey)}" r="${f1(er * .26)}" fill="#fff"/>`;
  o += `<path d="M${P(-er * 1.2, -er * .05)} Q${P(0, -er * 1.3 * ey)} ${P(er * 1.2, -er * .05)}" stroke="${shade(c1, .45)}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
  o += earSvg(1);
  const A = L.acc;
  if (A.glasses) o += `<g stroke="#1b1b22" stroke-width="2" fill="rgba(160,210,255,.35)"><circle cx="${f1(eye[0] + 1)}" cy="${f1(eye[1])}" r="${f1(er * 1.9)}"/><path d="M${P(eye[0] - er * 1.9, eye[1] - 1)} L${P(-r * .55, -r * .25)}" fill="none"/></g>`;
  if (A.bow) o += `<g transform="translate(${P(-r * .1, -r * .95)}) rotate(-12)"><path d="${cr([[0, 0], [-8, -7], [-10, 5]], true)} ${cr([[0, 0], [8, -7], [10, 5]], true)}" fill="${A.bow}" stroke="${line(A.bow)}" stroke-width="1"/><circle r="3" fill="${shade(A.bow, .2)}"/></g>`;
  if (A.hat === "party") o += `<g transform="translate(${P(-r * .12, -r * .84)}) rotate(-14)"><path d="M${P(-r * .45, 0)} L0 ${f1(-r * 1.25)} L${P(r * .45, 0)} Z" fill="#7aa7ff" stroke="#4a73c9" stroke-width="1.2"/><path d="M${P(-r * .3, -r * .35)} L${P(r * .3, -r * .35)} M${P(-r * .16, -r * .75)} L${P(r * .16, -r * .75)}" stroke="#ffd54a" stroke-width="3"/><circle cy="${f1(-r * 1.27)}" r="${f1(r * .15)}" fill="#ff6b4a"/></g>`;
  if (A.hat === "beanie") o += `<g transform="translate(${P(-r * .08, -r * .64)}) rotate(-8)"><path d="M${P(-r * .9, 0)} Q${P(-r * .8, -r * .95)} 0 ${f1(-r * .95)} Q${P(r * .8, -r * .95)} ${P(r * .9, 0)} Z" fill="#e2504a"/><rect x="${f1(-r * .95)}" y="${f1(-r * .12)}" width="${f1(r * 1.9)}" height="${f1(r * .3)}" rx="4" fill="#f4efe4"/><circle cy="${f1(-r * 1.0)}" r="${f1(r * .2)}" fill="#f4efe4"/></g>`;
  if (A.hat === "crown") o += `<g transform="translate(${P(-r * .12, -r * .82)}) rotate(-10)"><path d="M${P(-r * .55, 0)} L${P(-r * .55, -r * .5)} L${P(-r * .28, -r * .25)} L0 ${f1(-r * .62)} L${P(r * .28, -r * .25)} L${P(r * .55, -r * .5)} L${P(r * .55, 0)} Z" fill="#ffcf3f" stroke="#c99a10" stroke-width="1.5"/></g>`;
  if (A.hat === "cap") o += `<g transform="translate(${P(0, -r * .72)}) rotate(-6)"><path d="M${P(-r * .85, 0)} Q${P(-r * .7, -r * .8)} ${P(r * .1, -r * .78)} Q${P(r * .75, -r * .7)} ${P(r * .8, 0)} Z" fill="#2f6fd6"/><path d="M${P(r * .5, -r * .05)} q${P(r * .55, -r * .05)} ${P(r * .85, r * .15)}" stroke="#2f6fd6" stroke-width="${f1(r * .18)}" stroke-linecap="round" fill="none"/></g>`;
  if (A.hat === "santa") o += `<g transform="translate(${P(-r * .05, -r * .74)}) rotate(-12)"><path d="M${P(-r * .85, 0)} Q${P(-r * .3, -r * 1.3)} ${P(-r * 1.2, -r * 1.1)} Q${P(r * .2, -r * 1.2)} ${P(r * .85, 0)} Z" fill="#e2504a"/><rect x="${f1(-r * .95)}" y="${f1(-r * .12)}" width="${f1(r * 1.9)}" height="${f1(r * .32)}" rx="6" fill="#fff"/><circle cx="${f1(-r * 1.2)}" cy="${f1(-r * 1.1)}" r="${f1(r * .2)}" fill="#fff"/></g>`;
  o += `</g>`;
  const W = q => V.add([s.hx, s.hy], V.rot(q, s.ha * D2R));
  s.pts = Object.assign(s.pts || {}, {nose: W([nx, ny]), mouth: W(H.mouthFront), eye: W(eye), top: W([0, -r]), throat: W([-r * .3, r * .62]), nape: W([-r * .9, -r * .05]), mzl: [st - r * .05, st + ml + r * .15, r * .08, mh * 1.05, r]});
  return o;
}
function tail(L, B, ang, wagPh, wagAmp) {
  const T = B.BL * .42, t = L.tail;
  const spec = {saber: [142, -9, 6, .8], otter: [148, -5, 6, 1.2], whip: [128, -6, 6, .6], sickle: [228, 14, 6, .85], curl: [250, 34, 7, 1], plume: [215, 9, 6, .95],
    feather: [150, -7, 6, .85], bob: [205, 0, 2, 1.25, .2], docked: [205, 0, 1, 1.3, .12]}[t] || [142, -9, 6, .8];
  const [a0, turn, n, wk, lenK] = spec, seg = T * (lenK || 1) / n;
  let a = (a0 + ang) * D2R, p = [0, 0]; const pts = [p];
  for (let i = 1; i <= n; i++) { a += (turn + Math.sin(wagPh - i * .7) * wagAmp * (i / n) * 1.4) * D2R; p = V.add(p, [Math.cos(a) * seg, Math.sin(a) * seg]); pts.push(p); }
  const w0 = B.W * wk, ws = pts.map((_, i) => w0 * (1 - .62 * i / n));
  return {pts, ws};
}

function render(L, s, o = {}) {
  const B = L.B, id = "d" + (o.uid || ++UID), rnd = rng(seedOf(L)), p = L.pat, c1 = L.c1, ln = line(c1);
  const ca = s.br * D2R, Wd = q => V.add([s.bx, s.by], V.rot(q, ca)), Lc = q => V.rot(V.sub(q, [s.bx, s.by]), -ca);
  const sh = Wd(JS(B)), hp = Wd(JH(B)), nb = Wd([B.BL * .42, -B.BH * .3]), tb = Wd([-B.BL * .5, -B.BH * .3]);
  const far = shade(c1, .26), paw = light(c1, .1), fur = ["long", "silky", "fluffy"].includes(L.coat);
  const lowC = p.has("husky") || p.has("tux") ? L.c3 : p.has("tan") ? L.c4 : null, lowFrom = p.has("husky") ? .0 : p.has("tux") ? .55 : .25;
  const nk = (s.nk + s.br * .45) * D2R, nl = B.NK + B.HR * .55;
  s.hx = nb[0] + Math.cos(nk) * nl; s.hy = nb[1] + Math.sin(nk) * nl; s.ha = (s.ht || 0) + s.br * .4 + (s.tilt || 0);
  s.id = id; s.pts = {};
  const headSvg = head(L, s);
  const thrL = Lc(s.pts.throat), napL = Lc(s.pts.nape);
  const Rf = B.R, pl = B.LL * .2, ml = B.LL * .36;
  const front = (J, P0, lift, flat, w) => {
    const fold = Math.max(lift || 0, 0);
    let wr = V.add(P0, [-pl * .22, -pl * .97]);
    wr = V.lerp(wr, V.add(P0, [pl * .55, -pl * .8]), fold); wr = V.lerp(wr, V.add(P0, [-pl * .95, -pl * .25]), flat || 0);
    const a = (Rf - pl) * .54, b = (Rf - pl) * .54, k = ik(J, wr, a, b, 1);
    return {pts: [V.add(J, [0, -B.BH * .12]), J, k.K, k.P, P0], ws: [B.BH * .4, B.BH * .3, w * 1.25, w * .74, w * .78], paw: P0};
  };
  const hind = (J, P0, lift, flat, w) => {
    const fold = Math.max(lift || 0, 0);
    let hk = V.add(P0, [-ml * .3, -ml * .95]);
    hk = V.lerp(hk, V.add(P0, [-ml * .75, -ml * .62]), fold); hk = V.lerp(hk, V.add(P0, [-ml * 1.0, -ml * .08]), flat || 0);
    const reach = Rf - ml * .95, a = reach * .62, b = reach * .55, k = ik(J, hk, a, b, -1);
    return {pts: [V.add(J, [-B.BL * .04, -B.BH * .2]), J, k.K, k.P, P0], ws: [B.BH * .62, B.BH * .5, w * 1.5, w * .72, w * .8], paw: P0, stifle: k.K};
  };
  const lift = s.lift || {};
  const legs = {
    hf: hind(V.add(hp, [6, -1]), s.paws.hf, lift.hf, s.hf, B.W * .92), ff: front(V.add(sh, [6, -1]), s.paws.ff, lift.ff, s.ff, B.W * .92),
    hn: hind(hp, s.paws.hn, lift.hn, s.hf, B.W), fn: front(sh, s.paws.fn, Math.max(lift.fn || 0, s.liftF || 0), (s.liftF || 0) > .5 ? 0 : s.ff, B.W)
  };
  const legSvg = (lg, col, near) => {
    const lb = limb(lg.pts, lg.ws), lc = line(col);
    let g = `<path d="${lb.d}" fill="${col}"${near ? "" : ` stroke="${lc}" stroke-width="1.5"`}/>`;
    if (near) g += `<path d="${cr(lb.L.slice(2), false)}" stroke="${lc}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="${cr(lb.R.slice(2), false)}" stroke="${lc}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    if (lowC) { const a = lg.pts[2], b = lg.pts[3], st = V.lerp(a, b, lowFrom), sub = limb([st, b, lg.pts[4]], [lg.ws[2] * (1 - lowFrom) + lg.ws[3] * lowFrom - .6, lg.ws[3] - .6, lg.ws[4] - .6]); g += `<path d="${sub.d}" fill="${near ? lowC : shade(lowC, .22)}"/>`; }
    if (fur && near) { const k = lg.pts[2]; g += `<path d="${cr([V.add(k, [-2, -10]), V.add(k, [-lg.ws[2] * 1.1, 2]), V.add(k, [-lg.ws[2] * .6, lg.ws[2] * 1.4]), V.add(k, [0, 4])], true)}" fill="${col}"/>`; }
    const pc = lowC ? (near ? lowC : shade(lowC, .22)) : (near ? paw : shade(paw, .25)), P0 = lg.paw, w4 = lg.ws[4];
    g += `<path d="${cr([[P0[0] - w4 * .55, P0[1] + 1], [P0[0] - w4 * .3, P0[1] - w4 * .55], [P0[0] + w4 * .55, P0[1] - w4 * .5], [P0[0] + w4 * 1.0, P0[1] - w4 * .05], [P0[0] + w4 * .8, P0[1] + 1]], true)}" fill="${pc}" stroke="${line(pc)}" stroke-width="1.3"/>`;
    if (near) g += `<path d="M${P(P0[0] + w4 * .25, P0[1] - w4 * .25)} v${f1(w4 * .3)} M${P(P0[0] + w4 * .55, P0[1] - w4 * .2)} v${f1(w4 * .28)}" stroke="${line(pc)}" stroke-width="1" opacity=".7"/>`;
    return g;
  };
  const restAng = s.rest ? (s.rest * (["sickle", "curl", "plume", "bob", "docked"].includes(L.tail) ? 0 : 55 - s.br)) : 0;
  const tg = tail(L, B, s.br + (s.tl || 0) + restAng, s.wagPh || 0, (s.wagAmp || 0)), tPts = tg.pts.map(q => V.add(tb, q));
  const tl = limb(tPts, tg.ws), feathery = (["plume", "feather", "curl"].includes(L.tail) || fur) && !["bob", "docked"].includes(L.tail);
  let tailSvg = "";
  if (feathery) { const fl = limb(tPts.map((q, i) => V.add(q, [0, i * (L.tail === "curl" ? 0 : .9)])), tg.ws.map((w, i) => w * (1.5 + Math.sin(i) * .15) + (i ? 3 : 0))); tailSvg += `<path d="${fl.d}" fill="${light(c1, .06)}" stroke="${ln}" stroke-width="1.2"/>`; }
  tailSvg += `<path d="${tl.d}" fill="${c1}" stroke="${ln}" stroke-width="1.5"/>`;
  if (p.has("tux") && !["bob", "docked"].includes(L.tail)) { const n = tPts.length, tip = limb(tPts.slice(n - 3), tg.ws.slice(n - 3)); tailSvg += `<path d="${tip.d}" fill="${L.c3}"/>`; }
  let out = `<ellipse cx="${f1(s.bx + 4)}" cy="${G + 1.5}" rx="${f1(B.BL * .66)}" ry="5.5" fill="#000" opacity=".13"/>`;
  if (o.prop && window.dogPropBack && window.dogPropBack[o.prop]) out += window.dogProp(o.prop, "stand");
  out += legSvg(legs.hf, far, false) + legSvg(legs.ff, far, false);
  if (L.tail !== "curl") out += tailSvg;
  const bp = bodyPts(B, thrL, napL, L.coat === "fluffy"), bd = cr(bp, true, .95), brt = 1 + (s.breath || 0) * .016;
  out += `<g transform="translate(${P(s.bx, s.by)}) rotate(${f1(s.br)})"><g transform="scale(1 ${brt.toFixed(3)})"><defs><clipPath id="${id}b"><path d="${bd}"/></clipPath>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
    ${fringe(L, B, c1, ln)}<path d="${bd}" fill="${c1}" stroke="${ln}" stroke-width="1.8" stroke-linejoin="round"/>
    <g clip-path="url(#${id}b)">${patternBody(L, B, rnd, thrL)}<rect x="-200" y="-200" width="400" height="400" fill="url(#${id}g)"/>
    <path d="${cr([[-B.BL * .45, -B.BH * .36], [-B.BL * .05, -B.BH * .44], [B.BL * .22, -B.BH * .4]], false)}" stroke="${light(c1, .38)}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/></g></g></g>`;
  if (L.tail === "curl") out += tailSvg;
  out += legSvg(legs.hn, c1, true) + legSvg(legs.fn, c1, true);
  const stf = legs.hn.stifle; out += `<path d="${cr([V.add(hp, [-B.BL * .18, -B.BH * .28]), V.add(hp, [-B.BL * .2, B.BH * .12]), V.add(stf, [-3, 2])], false)}" stroke="${ln}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".55"/>`;
  const A = L.acc, cf = V.lerp(s.pts.throat, nb, .32), cb = V.lerp(s.pts.nape, nb, .32);
  if (A.bandana) { const mid = V.lerp(cf, cb, .5), dn = V.norm(V.perp(V.sub(cf, cb))); out += `<path d="${cr([V.lerp(cf, cb, .08), V.add(V.lerp(cf, cb, .2), V.mul(dn, -B.HR * 1.05)), V.lerp(cf, cb, .7)], true, .5)}" fill="${A.bandana}" stroke="${line(A.bandana)}" stroke-width="1.2"/><circle cx="${f1(mid[0] + dn[0] * -6)}" cy="${f1(mid[1] + dn[1] * -6)}" r="1.6" fill="#fff" opacity=".8"/>`; }
  if (A.collar) { const q = `M${P(cf[0], cf[1])} Q${P((cf[0] + cb[0]) / 2 + 3, (cf[1] + cb[1]) / 2 + 4)} ${P(cb[0], cb[1])}`; out += `<path d="${q}" stroke="${line(A.collar)}" stroke-width="8.5" stroke-linecap="round" fill="none"/><path d="${q}" stroke="${A.collar}" stroke-width="6" stroke-linecap="round" fill="none"/>`;
    if (A.tag) out += `<circle cx="${f1(cf[0] - 1)}" cy="${f1(cf[1] + 5)}" r="3.6" fill="#ffcf3f" stroke="#c99a10" stroke-width="1"/>`; }
  out += headSvg;
  s.pts.collar = cf; s.pts.paw = legs.fn.paw;
  const pr = o.prop;
  if (pr === "leash") out += `<path d="M${P(cf[0], cf[1])} Q${P(cf[0] + 40, cf[1] + 40)} 238 10" stroke="#ff6b4a" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="${f1(cf[0])}" cy="${f1(cf[1])}" r="3.5" fill="#ff6b4a"/>`;
  else if (pr === "rope") out += `<path d="M${P(s.pts.mouth[0], s.pts.mouth[1])} Q${P(s.pts.mouth[0] + 25, s.pts.mouth[1] + 22)} 236 ${f1(s.pts.mouth[1] + 4)}" stroke="#ff6b4a" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="7 3"/>`;
  else if (pr === "muzzle") { const [x0, x1, my, mh, rr] = s.pts.mzl; out += `<g transform="translate(${P(s.hx, s.hy)}) rotate(${f1(s.ha)})" stroke="#16213a" stroke-width="2" fill="none"><rect x="${f1(x0)}" y="${f1(my - mh / 2)}" width="${f1(x1 - x0)}" height="${f1(mh)}" rx="${f1(mh * .5)}"/>${[.3, .55, .8].map(t => `<path d="M${P(x0 + (x1 - x0) * t, my - mh / 2)} v${f1(mh)}"/>`).join("")}<path d="M${P(x0, my - mh * .3)} L${P(-rr * .7, -rr * .6)}"/></g>`; }
  else if (pr === "ball" && o.ballInMouth) out += `<circle cx="${f1(s.pts.mouth[0] + 4)}" cy="${f1(s.pts.mouth[1] + 2)}" r="7" fill="#d4ee3c" stroke="#16213a" stroke-width="1.6"/>`;
  else if (pr && !(window.dogPropBack && window.dogPropBack[pr])) out += window.dogProp ? window.dogProp(pr, "stand") : "";
  return out;
}

function wrapSvg(inner, o, sc) {
  return `<svg viewBox="0 0 240 156" class="dog ${o.cls || ""}" role="img" aria-label="${o.label || "Ilustracija psa"}" preserveAspectRatio="xMidYMax meet"><g transform="translate(${f1(120 * (1 - sc))} ${f1(G * (1 - sc))}) scale(${sc})">${inner}</g></svg>`;
}
window.dogSVG = function (o) {
  o = o || {}; const L = normLook(o), s = poseState(L, o.pose || "stand", .15);
  s.wagPh = 1.2; s.wagAmp = 4; s.breath = 0; s.blink = 0;
  return wrapSvg(render(L, s, o), o, (o.scale || 1) * L.fit);
};

/* ---------- živa animacija ---------- */
const RIGS = new Set();
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
class DogRig {
  constructor(host, o = {}) {
    this.host = host; this.o = Object.assign({}, o); this.L = normLook(o); this.uid = ++UID;
    this.pose = o.pose || "stand"; this.ph = 0; this.cur = poseState(this.L, this.pose, 0); this.from = this.cur; this.t0 = -1e9; this.dur = 1;
    this.blinkAt = performance.now() + 1200; this.tiltAt = performance.now() + 3500; this.tiltT = -1e9;
    this.ear = {x: 0, v: 0}; this.visible = true; this.last = 0; this.prop = o.prop || "";
    host.innerHTML = `<svg viewBox="0 0 240 156" class="dog ${o.cls || ""}" role="img" aria-label="${o.label || "Animacija psa"}" preserveAspectRatio="xMidYMax meet"><g></g></svg>`;
    this.g = host.querySelector("g");
    this.looping = false;
    if ("IntersectionObserver" in window) { this.io = new IntersectionObserver(e => {
      const v = e[0].isIntersecting;
      if (v && !this.visible) { this.visible = true; this.startLoop(); } else this.visible = v;
    }); this.io.observe(host); }
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    RIGS.add(this); this.tick = this.tick.bind(this); this.draw(performance.now()); this.startLoop();
  }
  startLoop() {
    if (this.looping || this.reduce || !this.host.isConnected) return;
    this.looping = true; this.raf = requestAnimationFrame(this.tick);
  }
  setLook(look) { this.o.look = look; this.L = normLook(this.o); this.draw(performance.now()); }
  setPose(pose, prop, opts = {}) {
    const now = performance.now();
    this.from = this.cur; this.pose = pose; this.prop = prop ?? this.prop; this.t0 = now; this.dur = opts.dur || 900; this.ballInMouth = !!opts.ballInMouth;
    if (this.reduce) this.draw(now + this.dur + 1);
  }
  state(now) {
    const dt = Math.min(.05, (now - (this.lastT || now)) / 1000); this.lastT = now;
    const moving = this.pose === "walk" || this.pose === "run";
    this.ph += dt * (this.pose === "run" ? 1.8 : moving ? 1.0 : 0);
    const target = poseState(this.L, this.pose, this.ph);
    const raw = Math.min(1, (now - this.t0) / this.dur), k = ease(raw), kh = ease(Math.max(0, Math.min(1, (raw - .12) / .88)));
    const s = raw >= 1 ? target : lerpState(this.from, target, k, kh);
    this.cur = s;
    const t = now / 1000, still = !moving && raw >= 1;
    s.wagPh = t * (this.pose === "run" ? 13 : 8.5); s.wagAmp = (this.pose === "sniff" ? 3 : 9) * (s.wag || 1) * (["docked", "bob"].includes(this.L.tail) ? 1.8 : 1);
    s.breath = Math.sin(t * ((s.pant || 0) > .6 ? 7.5 : 2.2));
    s.pant = (s.pant || 0) * (.82 + .18 * Math.sin(t * 9.5));
    const headV = (s.by - (this.prevBy ?? s.by)) / Math.max(dt, .001); this.prevBy = s.by;
    this.ear.v += (-this.ear.x * 60 - this.ear.v * 7 + headV * .9) * dt; this.ear.x += this.ear.v * dt; s.earSpring = Math.max(-14, Math.min(14, this.ear.x));
    s.earw = Math.sin(t * 1.6) * 1.5;
    if (still && now > this.tiltAt) { this.tiltT = now; this.tiltDir = Math.random() < .5 ? -1 : 1; this.tiltAt = now + 4500 + Math.random() * 4000; }
    const tp = (now - this.tiltT) / 1400; s.tilt = tp > 0 && tp < 1 ? Math.sin(tp * Math.PI) * 9 * (this.tiltDir || 1) : 0; s.look = s.tilt / 12;
    if (now > this.blinkAt) { const b = (now - this.blinkAt) / 150; s.blink = b < 1 ? Math.sin(b * Math.PI) : 0; if (b >= 1) this.blinkAt = now + 2000 + Math.random() * 3000; } else s.blink = 0;
    return s;
  }
  frame(now) { const s = this.state(now); const o = Object.assign({}, this.o, {prop: this.prop, uid: this.uid, ballInMouth: this.ballInMouth}); const inner = render(this.L, s, o); this.pts = s.pts; return inner; }
  draw(now) { const sc = (this.o.scale || 1) * this.L.fit; this.g.setAttribute("transform", `translate(${f1(120 * (1 - sc))} ${f1(G * (1 - sc))}) scale(${sc})`); this.g.innerHTML = this.frame(now); }
  tick(now) {
    if (!this.host.isConnected) return this.stop();
    if (!this.visible) { this.looping = false; return; }
    if (now - this.last > 33) { this.last = now; this.draw(now); }
    this.raf = requestAnimationFrame(this.tick);
  }
  stop() { if (this.stopped) return; this.stopped = true; this.looping = false; cancelAnimationFrame(this.raf); if (this.io) this.io.disconnect(); RIGS.delete(this); }
  svgAt(now, w = 960) {
    const sc = (this.o.scale || 1) * this.L.fit, inner = this.frame(now);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 156" width="${w}" height="${Math.round(w * 156 / 240)}"><g transform="translate(${f1(120 * (1 - sc))} ${f1(G * (1 - sc))}) scale(${sc})">${inner}</g></svg>`
      .replace(/var\(--ball\)/g, "#d4ee3c").replace(/var\(--coral\)/g, "#ff6b4a").replace(/var\(--leaf\)/g, "#7bbf6a").replace(/var\(--ink2\)/g, "#16213a").replace(/var\(--ink\)/g, "#16213a");
  }
}
window.DogRig = DogRig;
window.initRigs = root => (root || document).querySelectorAll("[data-rig]:not([data-rig-on])").forEach(el => {
  el.setAttribute("data-rig-on", "1"); let o = {}; try { o = JSON.parse(el.dataset.rig); } catch (e) {}
  el._rig = new DogRig(el, o);
});
window.stopRigs = () => RIGS.forEach(r => { if (!r.host.isConnected) r.stop(); });

/* ---------- za uređivač ---------- */
window.DOG = {
  DEF, BUILD: Object.keys(BUILD), normLook, poseState,
  points: (o, pose) => { const L = normLook(o), st = poseState(L, pose || "stand", .15); render(L, st, {}); return st.pts; },
  OPTS: {
    build: [["toy", "Patuljasta"], ["slim", "Vitka (hrt)"], ["athletic", "Atletska"], ["medium", "Srednja"], ["stocky", "Zdepasta"], ["long", "Duga i niska"], ["giant", "Divovska"], ["fluffy", "Pahuljasta"]],
    head: [["round", "Okrugla"], ["wedge", "Uska"], ["broad", "Široka"], ["flat", "Kratka njuška"]],
    ears: [["prick", "Uspravne"], ["bat", "Šišmiš"], ["half", "Polu-uspravne"], ["rose", "Ružičaste"], ["button", "Preklopljene"], ["drop", "Viseće"], ["long", "Duge"], ["feather", "Duge s resama"]],
    tail: [["saber", "Sabljast"], ["otter", "Debeo (vidrin)"], ["whip", "Tanak"], ["sickle", "Srpast"], ["curl", "Zavijen"], ["plume", "Perjanica"], ["feather", "S resama"], ["bob", "Kratak"], ["docked", "Patrljak"]],
    coat: [["short", "Kratka"], ["wire", "Oštra"], ["long", "Duga"], ["silky", "Svilenkasta"], ["fluffy", "Gusta (podlaka)"], ["curly", "Kovrčava"]],
    pattern: [["solid", "Jednobojan"], ["tan", "Palež (tan)"], ["tux", "Bijela prsa i šape"], ["chest", "Bijela mrlja na prsima"], ["saddle", "Sedlo"], ["husky", "Svijetli trbuh i lice"], ["pied", "Šarene mrlje"], ["spots", "Točke (dalmatinac)"], ["merle", "Merle"], ["brindle", "Tigrasto"], ["mask", "Maska"], ["sable", "Tamni vrhovi"], ["ticked", "Pjegice"]],
    hat: [["", "Bez"], ["party", "Rođendanski"], ["beanie", "Kapa"], ["cap", "Šilterica"], ["crown", "Kruna"], ["santa", "Djed Božićnjak"]]
  },
  COLORS: [["Crna", "#1f1c1a"], ["Tamnosmeđa", "#3b2a20"], ["Čokolada", "#5b3a24"], ["Jetrena", "#7a4a2e"], ["Crvena", "#a4532a"], ["Riđa", "#c46a2e"], ["Zlatna", "#d79a4a"], ["Žuta", "#e2b56a"],
    ["Plava srna", "#c9a77d"], ["Krem", "#eadbbd"], ["Bijela", "#f6f3ec"], ["Siva", "#8e939b"], ["Plava (siva)", "#6f7883"], ["Srebrna", "#b8bcc2"], ["Tan (palež)", "#c47a35"], ["Pješčana", "#cdb38a"]],
  EYES: [["Smeđe", "#5a3a1e"], ["Tamne", "#2b1d12"], ["Jantarne", "#b9772b"], ["Plave", "#5d9bd5"], ["Zelenkaste", "#7a8f4a"]],
  NOSES: [["Crni", "#1b1b22"], ["Smeđi", "#6b3e26"], ["Ružičasti", "#d98a8a"]],
  ACC: [["#ff6b4a", "Koraljna"], ["#2f6fd6", "Plava"], ["#3aa76d", "Zelena"], ["#ffcf3f", "Žuta"], ["#8e5bd6", "Ljubičasta"], ["#e2504a", "Crvena"], ["#16213a", "Tamna"], ["#f28dbb", "Roza"]]
};
})();
