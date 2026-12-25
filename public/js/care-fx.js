/* Njega u 3D pozornici (stage3d.js): pribor, točke na dlaci i efekti (voda, pjena, dlačice, krpelj…).
   Točke su vrhovi mreže psa, odabrani jednom u stojećoj pozi, pa ruka i alat dodiruju dlaku u svakoj pozi i kod svake građe.
   Pribor: radni kraj je na −z, radna ploha prema −y, ishodište je u šaci (kao Brush i Clipper iz modela). */
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);

/* ---------- pribor ---------- */
export function careProps(stylize) {
  const mt = (c, o = {}) => stylize(new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: .65}, o))), G = (...ms) => { const g = new THREE.Group(); g.add(...ms); return g; };
  const M = (geo, c, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(geo, mt(c, o)); m.position.set(x, y, z); return m; }, along = m => { m.rotation.x = PI / 2; return m; };   // valjak položen duž z
  const steel = {metalness: .45, roughness: .35}, handle = (c, r = .036, len = .42, z = .02) => along(M(cyl(r, r * .9, len, 16), c, 0, 0, z));
  const teeth = (n, w, len, z, c = "#c3ccd6", r = .007) => Array.from({length: n}, (_, i) => M(cyl(r, r * .5, len, 6), c, (i / (n - 1) - .5) * w, -len / 2, z, steel));
  /* češalj: drška i okomiti zupci */
  const comb = (n, w, len, c) => G(handle(c), M(box(w + .04, .035, .05), "#c3ccd6", 0, 0, -.2, steel), ...teeth(n, w, len, -.2));
  const Comb = comb(13, .34, .15, "#2f6fd6"), FleaComb = comb(19, .24, .09, "#2fa36b");
  const Rake = G(handle("#ff6b4a", .042), M(box(.32, .05, .07), "#16213a", 0, 0, -.2), ...teeth(9, .26, .13, -.185, "#c3ccd6", .01), ...teeth(8, .23, .13, -.215, "#c3ccd6", .01));
  const Grinder = G(along(M(cyl(.05, .058, .36, 20), "#eef2f6", 0, 0, -.02)), along(M(cyl(.052, .052, .05, 20), "#2f6fd6", 0, 0, -.1)), along(M(cyl(.026, .05, .08, 18), "#c3ccd6", 0, 0, -.24, steel)), along(M(cyl(.028, .028, .07, 16), "#b9835a", 0, 0, -.31, {roughness: 1})));
  const Trimmer = G(M(box(.12, .08, .4), "#34436b", 0, 0, 0), M(box(.125, .03, .16), "#ff6b4a", 0, .036, .04), M(box(.15, .03, .1), "#c3ccd6", 0, -.02, -.24, steel), ...Array.from({length: 7}, (_, i) => M(box(.011, .02, .05), "#c3ccd6", (i - 3) * .021, -.025, -.3, steel)));
  const head = M(cyl(.12, .07, .07, 28), "#dfe6ee", 0, -.03, -.24, steel), Shower = G(handle("#dfe6ee", .036, .44, .0), head, M(cyl(.105, .105, .012, 28), "#7fa9c4", 0, -.07, -.24));
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, .2), V(0, -.12, .42), V(.04, -.6, .55), V(.08, -1.2, .5)]), 24, .024, 8), mt("#b7c3cf", steel)); Shower.add(hose);
  const Dryer = G(along(M(cyl(.12, .14, .34, 26), "#d65f8a", 0, .16, -.06)), along(M(cyl(.085, .115, .12, 24), "#16213a", 0, .16, -.28)), along(M(cyl(.1, .1, .02, 24), "#16213a", 0, .16, .12)), M(cyl(.045, .05, .3, 16), "#b1426b", 0, -.02, 0));
  const EarBottle = G(along(M(cyl(.085, .085, .26, 24), "#7fd0c2", 0, 0, .02)), along(M(cyl(.087, .087, .1, 24), "#ffffff", 0, 0, .03)), along(M(cyl(.03, .085, .07, 20), "#7fd0c2", 0, 0, -.145)), along(M(cyl(.009, .028, .15, 14), "#ffffff", 0, 0, -.25)));
  const Balm = G(M(cyl(.12, .12, .07, 28), "#8fbf7a", 0, -.01, 0), M(cyl(.105, .105, .02, 28), "#fff3cf", 0, .03, 0));
  const hookA = new THREE.Mesh(new THREE.TorusGeometry(.03, .011, 8, 16, PI * 1.3), mt("#2fa36b")), TickHook = G(handle("#2fa36b", .016, .36, -.02), hookA); hookA.position.set(0, -.012, -.22); hookA.rotation.set(PI / 2, 0, -.5);
  /* tkanine: meko zaobljeni jastučići ispod dlana ili među prstima */
  const soft = (w, h, d, c, trim) => { const g = ball(.5, 28, 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), sq = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, .62) / 2; P.setXYZ(i, sq(x) * w, y * h + Math.sin(x * 19 + z * 8) * h * .13, sq(z) * d); } g.computeVertexNormals(); const o = G(M(g, c, 0, 0, 0, {roughness: 1})); if (trim) o.add(M(box(w * .93, h * .2, .03), trim, 0, h * .42, d * .3), M(box(w * .93, h * .2, .03), trim, 0, h * .42, -d * .3)); return o; };
  const Pad = soft(.17, .06, .17, "#ffffff"), Cloth = soft(.38, .07, .36, "#8fd0ea"), Towel = soft(.74, .1, .62, "#ffd98a", "#ff9a5a");
  const Basin = G(M(new THREE.LatheGeometry([[0, .02], [.5, .02], [.62, .42], [.68, .44], [.68, .4], [.55, 0], [0, 0]].map(a => new THREE.Vector2(...a)), 40), "#5fa8d8", 0, 0, 0, {side: THREE.DoubleSide}), M(cyl(.585, .57, .02, 40), "#c4ebf7", 0, .3, 0, {roughness: .15, transparent: true, opacity: .85}));
  /* bijeli papir: tamni izmet buha se na vlažnom papiru razlije u crvenkasto */
  const FleaPaper = G(M(box(.8, .015, .6), "#ffffff", 0, .04, 0), ...[[-.2, .1, .02], [.05, -.12, .026], [.2, .08, .018], [-.05, .14, .016], [.12, -.02, .014]].flatMap(([x, z, r]) => [M(cyl(r * 2.1, r * 2.1, .004, 18), "#d9826f", x, .049, z), M(ball(r, 10, 8), "#3a201a", x, .055, z)]));
  return {Comb, FleaComb, Rake, Grinder, Trimmer, Shower, Dryer, EarBottle, Balm, TickHook, Pad, Cloth, Towel, Basin, FleaPaper};
}
/* reach = od šake do radnog kraja, out = koliko je drška odmaknuta od dlake (0 = uz dlaku, veće = okomito), gap = razmak radnog kraja od dlake, g = kako se drži, face = radna ploha je sa strane −y */
export const TOOLS = {
  Brush: {reach: .3, out: .35, gap: .075, face: 1}, Comb: {reach: .2, out: .5, gap: .12, face: 1}, FleaComb: {reach: .2, out: .5, gap: .07, face: 1}, Rake: {reach: .2, out: .5, gap: .11, face: 1}, Trimmer: {reach: .29, out: .45, gap: .03, face: 1},
  Shower: {reach: .24, out: .9, gap: .42, face: 1}, Dryer: {reach: .33, out: 1.4, gap: .5}, Grinder: {reach: .345, out: .5, gap: .005}, Clipper: {reach: .3, out: .4, gap: .0}, Toothbrush: {reach: .4, out: 1, gap: .03, face: 1},
  EarBottle: {reach: .32, out: 1.3, gap: .05}, TickHook: {reach: .22, out: .8, gap: .02}, Pad: {reach: 0, gap: .04, g: "feed"}, Cloth: {reach: 0, gap: .06, g: "touch", under: .045}, Towel: {reach: 0, gap: .08, g: "touch", under: .06}, Balm: {reach: 0, gap: .1, g: "feed"}
};

/* ---------- točke na dlaci ---------- */
/* svaka točka: smjer iz kojeg se gleda i mjesto (iz kostiju, u stojećoj pozi, bez okreta psa); m = −1 strana prema kameri, 1 druga strana */
const SPOT = {
  eye: b => [[b.m, .1, .55], b.eye.clone().add(V(0, -.03, .02))], cheek: b => [[b.m, 0, .15], b.eye.clone().lerp(b.mouth, .45).add(V(0, -.05, -.05))],
  ear: b => [[b.m, .15, .5], b.ear2], earup: b => [[b.m, .1, .7], b.ear1.clone().lerp(b.ear2, .5)], earbase: b => [[b.m, -.1, -.05], b.ear1.clone().add(V(0, -.16, -.03))],
  teeth: b => [[b.m, 0, .5], b.mouth.clone().add(V(0, .03, .0))], backteeth: b => [[b.m, 0, 0], b.mouth.clone().add(V(0, .03, -.16))], lipfold: b => [[b.m, -.25, .1], b.mouth.clone().add(V(0, -.03, -.08))], chinfront: b => [[b.m * .25, -1, .6], b.mouth.clone().add(V(0, 0, -.02))], chin: b => [[0, -1, 0], b.mouth.clone().add(V(0, 0, -.12))],
  fold: b => [[b.m * .35, 1, .3], b.nose.clone().lerp(b.eyes, .72)],
  collar: b => [[b.m, .1, .2], b.n1.clone().lerp(b.n2, .45)], neckside: b => [[b.m, 0, .1], b.n1.clone().lerp(b.n2, .55)], shoulder: b => [[b.m, .5, 0], b.t3.clone().add(V(0, 0, .02))],
  armpit: b => [[b.m, -.1, 0], b.fs.clone().add(V(0, -.02, -.2))], back: b => [[0, 1, 0], b.t2.clone().add(V(0, 0, .28))], backhigh: b => [[0, 1, 0], b.t2.clone().add(V(0, 0, .2))], backfar: b => [[0, 1, 0], b.t2.clone().add(V(0, 0, .1))],
  flank: b => [[b.m, 0, 0], b.t1.clone().add(V(0, -.08, .3))], flankhigh: b => [[b.m, .6, 0], b.t2.clone()], belly: b => [[b.m * .75, -1, 0], b.t1.clone().add(V(0, 0, .05))], groin: b => [[b.m * .4, -1, .2], b.t1.clone().add(V(0, 0, -.18))],
  rump: b => [[b.m * .35, .15, -1], b.tail.clone().add(V(0, -.12, 0))], tail: b => [[b.m, .2, 0], b.tail2], thigh: b => [[b.m, 0, -.1], b.bl.clone().add(V(0, -.15, -.05))],
  pawbath: b => [[1, .3, .3], b.ff.clone().add(V(0, .2, 0))], paw: b => [[0, -.1, 1], b.ff], pawunder: b => [[0, -1, 0], b.ff.clone().add(V(0, 0, -.06))], pawtop: b => [[0, 1, .4], b.ff], dewclaw: b => [[-1, 0, 0], b.ff.clone().add(V(0, .16, -.12)), .14], pawin: b => [[-1, .3, .3], b.ffr.clone().add(V(0, .2, 0))], pawdown: b => [[0, .1, 1], b.ffr]
};
export const isSpot = k => k in SPOT;
export class Coat {
  constructor(rig) {
    this.rig = rig; this.cache = {}; this.mesh = []; rig.root.traverse(o => { if (o.isSkinnedMesh && !o.userData.hull) this.mesh.push(o); });
  }
  /* jednom: položaji svih vrhova i kostiju u stojećoj pozi */
  bind() {
    const r = this.rig, inv = r.root.parent ? r.root.parent.matrixWorld.clone().invert() : new THREE.Matrix4(), v = V(), w = k => r.bones[k].getWorldPosition(V()).applyMatrix4(inv); this.pts = [];
    this.bone0 = {}; for (const k in r.bones) this.bone0[k] = inv.clone().multiply(r.bones[k].matrixWorld).invert();   // prostor psa → prostor kosti (oprema na psu)
    const eyes = [[], []];
    for (const m of this.mesh) { m.skeleton.update(); const P = m.geometry.attributes.position, mat = inv.clone().multiply(m.matrixWorld), eye = /Eyes|Material\.00[23]/.test(([].concat(m.material)[0] || {}).name || ""), ix = m.geometry.index, tri = new Int32Array(P.count).fill(-1);
      for (let t = 0; t < (ix ? ix.count : P.count); t += 3) for (let j = 0; j < 3; j++) tri[ix ? ix.getX(t + j) : t + j] = t;
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v).applyMatrix4(mat); if (eye) eyes[v.x < 0 ? 0 : 1].push(v.clone()); else this.pts.push([v.clone(), m, i, tri[i]]); } }
    const mean = a => a.reduce((s, q) => s.add(q), V()).multiplyScalar(1 / Math.max(1, a.length)), h = r.bones.Head, tip = k => h.localToWorld(r.tip[k].clone()).applyMatrix4(inv);
    this.b = {eL: mean(eyes[0]), eR: mean(eyes[1]), nose: tip("nose"), mouth: tip("mouth"), n1: w("Neck1"), n2: w("Neck2"), t1: w("Torso"), t2: w("Torso2"), t3: w("Torso3"), tail: w("Tail1"), tail2: w("Tail2"), ff: w("FFL"), ffr: w("FFR")};
    this.b.eyes = this.b.eL.clone().lerp(this.b.eR, .5);
    for (const [k, n] of [["ear1", "Ear1"], ["ear2", "Ear3"], ["fs", "FrontUpperLeg"], ["bl", "BackLeg"]]) { const L = w(n + "L"), R = w(n + "R"); this.b[k + "p"] = L.x < R.x ? [L, R] : [R, L]; }
  }
  /* vrh mreže koji se iz zadanog smjera vidi prvi; pomak = niz točaka poteza */
  find(key, m, off) {
    const id = key + m + (off ? off.toArray().map(x => x.toFixed(3)) : ""); if (this.cache[id]) return this.cache[id]; if (!this.pts) this.bind();
    const b = Object.assign({m, eye: m < 0 ? this.b.eL : this.b.eR}, this.b); for (const k of ["ear1", "ear2", "fs", "bl"]) b[k] = b[k + "p"][m < 0 ? 0 : 1];
    const [d, p, far = .75] = SPOT[key](b), dir = V(...d).normalize(), o = off ? p.clone().add(off) : p; let best = null, score = -1e9; const q = V();
    for (const c of this.pts) { q.copy(c[0]).sub(o); const t = q.dot(dir), r = Math.sqrt(Math.max(0, q.lengthSq() - t * t)); if (t < -.25 || t > far) continue; const s = t - r * (r < .16 ? 2.2 : 6); if (s > score) { score = s; best = c; } }
    return this.cache[id] = {c: best, dir};
  }
  /* živa točka: položaj i normala u svijetu */
  at(f, turn) {
    const [, m, i, t] = f.c, ix = m.geometry.index, P = k => m.getVertexPosition(k, V()).applyMatrix4(m.matrixWorld), p = P(i), id = j => ix ? ix.getX(t + j) : t + j, a = P(id(0)), n = P(id(1)).sub(a).cross(P(id(2)).sub(a));
    const out = f.dir.clone().applyQuaternion(turn); if (n.lengthSq() < 1e-12) n.copy(out); n.normalize(); if (m.matrixWorld.determinant() < 0) n.negate(); return {p, n};
  }
  update() { for (const m of this.mesh) m.skeleton.update(); }
}

/* ---------- efekti: položaj ovisi samo o vremenu, pa i mirna sličica i video izgledaju isto ---------- */
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export function careFx(st, d) {
  const g = new THREE.Group(), parts = [], add = (geo, c, n, o = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: .6}, o)); for (let i = 0; i < n; i++) { const q = new THREE.Mesh(geo, m); q.castShadow = false; g.add(q); parts.push(q); } };
  const wet = {roughness: .1, transparent: true, opacity: .8, emissive: "#6bb8e6", emissiveIntensity: .35}, k = d.fx, coat = new THREE.Color(st.rig.L.c1).lerp(new THREE.Color("#fff"), .35);
  const life = (t, i, dur, n) => (t / dur + i / n) % 1, seq = fn => (t, c) => parts.forEach((q, i) => fn(q, i, t, c));
  let run = null;
  if (k === "drops") { add(ball(.022, 10, 8), "#7cc4ea", 3, wet); run = seq((q, i, t, c) => { const u = life(t, i, 1.5, 3); q.position.copy(c.tool).lerp(c.p, u * u); q.scale.set(1, 1.3, 1); }); }
  if (k === "shake") { add(ball(.028, 10, 8), "#7cc4ea", 16, wet); run = seq((q, i, t, c) => { const u = life(t, i % 4, .9, 4), a = i / 16 * 2 * PI + rnd(i) * .4, r = .45 + u * .75; q.position.copy(c.head).add(V(Math.cos(a) * r, Math.sin(a) * r * .8 + .1 - u * u * .4, (rnd(i + 5) - .5) * .5)); q.scale.setScalar(1.1 - u * .7); }); }
  if (k === "fluff") { add(ball(.05, 8, 6), coat, 12, {roughness: 1}); run = seq((q, i, t, c) => { const u = life(t, i, 2.6, 12), a = rnd(i) * 2 * PI; q.position.copy(c.p).add(V(Math.cos(a) * .15 + (rnd(i + 3) - .75) * u * .9, .06 + Math.sin(u * PI) * .35 - u * u * .7, Math.sin(a) * .15 - u * .55)); q.rotation.set(u * 5, i, u * 3); q.scale.set(1.5, .5, 1).multiplyScalar(.55 + rnd(i + 9) * .7); }); }
  if (k === "water") { add(cyl(.009, .012, .11, 6), "#8fd0f2", 34, wet); add(ball(.018, 8, 6), "#a9dcf5", 12, wet); run = seq((q, i, t, c) => { if (i < 34) { const u = life(t, i * 7 % 34, .42, 34), a = i * 2.4, r = Math.sqrt(i / 34) * .1, o = V(Math.cos(a) * r, 0, Math.sin(a) * r); q.position.copy(c.tool).lerp(c.p, u).add(o.multiplyScalar(1 + u * .7)); q.quaternion.setFromUnitVectors(V(0, 1, 0), c.tool.clone().sub(c.p).normalize()); } else { const u = life(t, i, .7, 12), a = i * 2.1; q.position.copy(c.p).add(V(Math.cos(a) * u * .4, Math.sin(u * PI) * .16, Math.sin(a) * u * .4)); } }); }
  if (k === "foam") { add(ball(.075, 12, 8), "#ffffff", 26, {roughness: .35, emissive: "#dff2fb", emissiveIntensity: .3}); add(ball(.05, 14, 10), "#d8f3ff", 7, {transparent: true, opacity: .45, roughness: .05}); run = seq((q, i, t, c) => { if (i < 26) { const a = i * 2.4, r = Math.sqrt(i / 26) * .27, s = c.path[Math.floor(rnd(i) * c.path.length)]; q.position.copy(s.p).addScaledVector(s.n, .0 + rnd(i + 2) * .03).add(V(Math.cos(a) * r * .8, -r * r * .7, Math.sin(a) * r)); q.scale.setScalar(.6 + rnd(i + 7) * .7 + Math.sin(t * 2 + i) * .05); } else { const u = life(t, i - 26, 3.4, 7); q.position.copy(c.p).add(V((rnd(i) - .7) * .8 + Math.sin(t + i) * .05, .1 + u * 1.1, (rnd(i + 4) - .5) * .9)); q.scale.setScalar(.6 + rnd(i) * .8); } }); }
  if (k === "air") { add(cyl(.008, .008, .2, 6), "#bfe3f5", 12, {transparent: true, opacity: .75, emissive: "#bfe3f5", emissiveIntensity: .5}); run = seq((q, i, t, c) => { const u = life(t, i, .7, 12), a = i * 2.4, r = .03 + u * .13; q.position.copy(c.tool).lerp(c.p, u).add(V(Math.cos(a) * r, Math.sin(a) * r * .5, Math.sin(a) * r)); q.quaternion.setFromUnitVectors(V(0, 1, 0), c.p.clone().sub(c.tool).normalize()); }); }
  if (k === "dirt" || k === "dust") { const n = k === "dirt" ? 14 : 12; add(ball(k === "dirt" ? .02 : .009, 6, 5), k === "dirt" ? "#8a6442" : "#a9a294", n, {roughness: 1}); run = seq((q, i, t, c) => { const u = life(t, i, k === "dirt" ? 1.2 : .9, n), a = rnd(i) * 2 * PI, s = k === "dirt" ? 1 : .35; q.position.copy(c.p).addScaledVector(c.n, .06).add(V(Math.cos(a) * u * .3 * s, -u * u * 1.1 * s, Math.sin(a) * u * .3 * s)); }); }
  if (k === "tick") { add(ball(.034, 14, 10), "#4a332c", 1, {roughness: .4}); add(ball(.014, 10, 8), "#2a1a16", 1); add(cyl(.0035, .0035, .05, 5), "#2a1a16", 6); run = (t, c) => { const lift = d.twist ? clamp((t % 5 - 3) / .9, 0, 1) * .28 : 0, o = c.p.clone().addScaledVector(c.n, .024 + lift), f = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), c.n), sp = d.twist ? new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.min(t % 5, 3) * 2.1) : new THREE.Quaternion(); g.position.copy(o); g.quaternion.copy(f).multiply(sp); parts[0].scale.set(.8, .55, 1.1); parts[1].position.set(0, -.006, .04); for (let i = 0; i < 6; i++) { const s = i < 3 ? 1 : -1; parts[2 + i].position.set(s * .034, -.006, (i % 3 - 1) * .022 + .008); parts[2 + i].rotation.set(0, (i % 3 - 1) * -.4 * s, s * 1.15); } }; }
  if (k === "seed" || k === "burr") { if (k === "seed") { add(new THREE.ConeGeometry(.016, .12, 8), "#d6b161", 3); run = seq((q, i, t, c) => { q.position.copy(c.p).addScaledVector(c.n, .035).add(V((i - 1) * .045, (i % 2) * .02, -.02)); q.rotation.set(.8, i, .3 * (i - 1)); }); }
    else { add(new THREE.IcosahedronGeometry(.045, 0), "#9a7a3c", 5, {roughness: 1, flatShading: true}); run = seq((q, i, t, c) => { const s = c.path[Math.floor(i / 5 * c.path.length)]; q.position.copy(s.p).addScaledVector(s.n, .02).add(V(0, (rnd(i) - .5) * .18, (rnd(i + 1) - .5) * .25)); q.rotation.set(i, i * 2, 0); }); } }
  g.userData.run = run; return g;
}
