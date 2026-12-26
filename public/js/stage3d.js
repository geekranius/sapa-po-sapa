/* 3D pozornica vježbe: korisnikov pas (dog3d.js), trener i rekviziti (modeli iz Blendera, tools/blender) u sobi, parku ili na ulici.
   Isti koraci kao u 2D crtežu (scene.js → plan), uz dodatke za prostor iz stage-plan.js: kretanje psa i trenera, rekviziti, kamera.
   API: new Stage3D(host, {skill, frames, look}) · show(i) · setSpeed · setLabels · snapshot(i, w, h) · drawTo(ctx, …) · stop */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as skClone } from "three/addons/utils/SkeletonUtils.js";
import { Rig, loadModel, modelFor, stylize, aimBone, rotWorld } from "./dog3d.js";
import { plan3, LABEL } from "./stage-plan.js";
import { careProps, careFx, Coat, TOOLS, isSpot } from "./care-fx.js";
import { fearProps, fearFx, wearable } from "./fear-fx.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixN = (a, b, k) => a + (b - a) * k, ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const hx = c => new THREE.Color(c), wp = (o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z));
const INK = "#16213a", LIME = "#d4ee3c", CORAL = "#ff6b4a", RED = "#e0413f", OKG = "#2fa36b";

let assets = null;
export const loadAssets = () => assets ||= Promise.all([new GLTFLoader().loadAsync("/models/trainer.glb"), new GLTFLoader().loadAsync("/models/props.glb")]).then(([t, p]) => {
  const props = {}; p.scene.children.slice().forEach(o => { o.traverse(m => { if (m.isMesh) m.material = stylize(m.material.clone()); }); props[o.name] = o; });
  { const pr = [[0, .05], [.24, .05], [.33, .02], [.36, -.05], [.33, -.06], [.3, -.01], [.22, .02], [0, .02]].map(a => new THREE.Vector2(...a)); const f = new THREE.Mesh(new THREE.LatheGeometry(pr, 40), stylize(new THREE.MeshStandardMaterial({color: CORAL, roughness: .55, side: THREE.DoubleSide}))); props.Frisbee = f; }
  Object.assign(props, clickerProps(), careProps(stylize)); Object.assign(props, fearProps(stylize, props));
  return {trainer: t, props};
}).catch(e => { assets = null; throw e; });
/* rekviziti vježbi s klikerom: jednostavni oblici, bez zasebnog modela */
function clickerProps() {
  const mt = (c, o = {}) => stylize(new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: .7}, o))), G = (...ms) => { const g = new THREE.Group(); g.add(...ms); return g; };
  const M = (geo, c, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(geo, mt(c, o)); m.position.set(x, y, z); return m; }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 28) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
  const rounded = (w, d, r, h) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, {depth: h, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2}); g.rotateX(-PI / 2); return g; };
  const Stick = G(M(cyl(.022, .026, 1.25, 12), "#4a5568", 0, .5, 0), M(cyl(.05, .05, .34, 14), "#16213a", 0, -.03, 0), M(ball(.085), CORAL, 0, 1.16, 0));
  const Disc = G(M(cyl(.42, .44, .05, 40), "#2f6fd6", 0, .03, 0), M(cyl(.24, .24, .02, 36), LIME, 0, .06, 0)), Note = G(M(box(.42, .42, .02), "#ffd84d"));
  /* ležaj: mekan rub i jastuk */
  const rim = M(new THREE.TorusGeometry(1.12, .24, 14, 44), "#5b7db1", 0, .22, 0); rim.rotation.x = PI / 2; rim.scale.set(.92, 1.28, 1); const Bed = G(rim, Object.assign(M(cyl(1.08, 1.08, .16, 40), "#f3e6cf", 0, .1, 0), {}));  Bed.children[1].scale.set(.92, 1, 1.28);
  const Step = G(M(rounded(1.9, 1.05, .1, .26), "#d9a566", 0, .02, 0), M(rounded(1.7, .86, .08, .02), "#3a4a63", 0, .3, 0));
  const Radio = G(M(rounded(.95, .5, .12, .62), "#34436b", 0, .02, 0), ...[-.24, .24].flatMap(x => { const a = M(cyl(.18, .18, .05), "#16213a", x, .34, .27), b = M(cyl(.08, .08, .06), CORAL, x, .34, .28); a.rotation.x = b.rotation.x = PI / 2; return [a, b]; }), M(box(.5, .05, .05), "#f0a63c", 0, .72, 0));
  /* golub gleda prema +z */
  const pb = M(ball(.2), "#8f9bb0", 0, .3, 0); pb.scale.set(.85, .9, 1.45); pb.rotation.x = -.25; const tail = M(box(.14, .03, .3), "#6d7990", 0, .24, -.34), nk = M(cyl(.07, .12, .22, 16), "#5f8f86", 0, .46, .2); nk.rotation.x = .25; const beak = M(new THREE.ConeGeometry(.025, .09, 10), "#e9b26a", 0, .6, .37); beak.rotation.x = PI / 2;
  const wing = x => { const w = M(ball(.15), "#76839b", x, .32, -.03); w.scale.set(.3, .7, 1.6); w.rotation.x = -.2; return w; };
  const Pigeon = G(pb, tail, nk, M(ball(.09), "#6b7a94", 0, .6, .25), beak, wing(.16), wing(-.16), M(ball(.016, 8, 6), "#e86a2c", .075, .62, .29), M(ball(.016, 8, 6), "#e86a2c", -.075, .62, .29), M(cyl(.013, .013, .14, 6), "#d9694f", .06, .07, .03), M(cyl(.013, .013, .14, 6), "#d9694f", -.06, .07, .03));
  const Scale = G(M(rounded(1.5, 2.5, .12, .12), "#dfe6ee", 0, .02, 0), M(rounded(1.3, 2.25, .1, .015), "#42526e", 0, .145, 0));
  const tube = pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 28, .02, 8);
  const Stetho = G(M(cyl(.1, .1, .05), "#c9d2dd", 0, 0, 0, {metalness: .5, roughness: .3}), M(tube([[0, .02, 0], [.12, -.22, .06], [.06, -.62, .08], [-.12, -.74, .06], [-.2, -.42, .04]]), "#2f6fd6"), M(tube([[-.2, -.42, .04], [-.3, -.25, .04], [-.28, -.05, .04]]), "#c9d2dd"), M(tube([[-.2, -.42, .04], [-.13, -.25, .04], [-.16, -.05, .04]]), "#c9d2dd"));
  const Thumb = G(M(cyl(.034, .042, .17, 14), PEOPLE[0].Skin, 0, .1, 0), M(ball(.034), PEOPLE[0].Skin, 0, .185, 0));
  return {Thumb, Stick, Disc, Note, Bed, Step, Radio, Pigeon, Scale, Stetho};
}
const shade = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; };

/* ---------- trener ---------- */
export const PEOPLE = [
  {hair: "HairShort", Skin: "#eebd97", Shirt: "#3f8f9c", ShirtTrim: "#2e6d79", Hair: "#5a3826", Pants: "#34436b"},
  {hair: "HairLong", Skin: "#eebd97", Shirt: "#f0a63c", ShirtTrim: "#cf8424", Hair: "#8a4b2a", Pants: "#34436b"},
  {hair: "HairShort", Skin: "#9a6242", Shirt: "#d65f8a", ShirtTrim: "#b1426b", Hair: "#241a18", Pants: "#3b4a57"},
  {hair: "HairLong", Skin: "#c98d63", Shirt: "#4c9a63", ShirtTrim: "#357548", Hair: "#2b1d18", Pants: "#4a4166"}
];
const GUEST = {hair: "HairLong", Skin: "#f0c6a4", Shirt: "#8e5bd6", ShirtTrim: "#6a40a8", Hair: "#c98b3c", Pants: "#3d4350"};
const MESH = {lure: "pinch", feed: "pinch", palm: "open", touch: "open", target: "open", cover: "open", open: "open", toss: "open", point: "point", fist: "fist", grip: "fist", tool: "fist", muzzle: "fist", cup: "cup", ball: "cup", rest: "relax", knee: "relax"};
const GRIP = {pinch: [.045, .35, -.12], point: [.064, .37, 0], fist: [0, .22, -.06], cup: [0, .24, -.075], open: [0, .24, -.04], relax: [0, .24, -.05]};
const BEND = {palm: 58, cover: 55, cup: 42, ball: 38, touch: 40, knee: 50};   // najveći pregib zapešća u stupnjevima
class Person {
  constructor(gltf, style) {
    this.root = skClone(gltf.scene); this.b = {}; this.hands = {}; this.m = {};
    this.root.traverse(o => { if (o.isBone) this.b[o.name] = o; });
    this.root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.material = stylize(o.material.clone()); (this.m[o.material.name] ||= []).push(o.material); if (/^(Skin|EyeWhite|Iris|Mouth)$/.test(o.material.name)) o.receiveShadow = false;
      const n = /^Hand([LR])_(\w+)/.exec(o.name) || /^Hand([LR])_(\w+)/.exec(o.parent && o.parent.name || ""); if (n) (this.hands[n[1]] ||= {})[n[2]] = o; if (/^Hair/.test(o.name)) (this.hair ||= {})[o.name] = o; });
    this.rest = Object.entries(this.b).map(([k, b]) => [b, b.quaternion.clone(), b.position.clone()]);
    this.root.updateMatrixWorld(true); this.pouch = this.b.Hips.worldToLocal(this.root.localToWorld(V(.48, 2, .06)));
    this.style(style); this.gest = {};
  }
  /* koža dobije malo vlastite svjetline, da lice ne bude u oštroj sjeni kose */
  style(s) { for (const [k, c] of Object.entries(s)) (this.m[k] || []).forEach(m => { m.color.set(c); if (k === "Skin") { m.emissive.set(c); m.emissiveIntensity = .3; } }); for (const k in this.hair) this.hair[k].visible = k === s.hair; }
  hand(side, g) { const w = MESH[g] || "cup"; if (this.gest[side] === w) return; this.gest[side] = w; for (const k in this.hands[side]) this.hands[side][k].visible = k === w; }
  /* s: {x, z, yaw, c (čučanj 0–1), walk (faza | null), wide, R|L: {t: točka, g: gesta}, gaze} */
  pose(s) {
    const B = this.b, c = clamp(s.c || 0, 0, 1); for (const [b, q, p] of this.rest) { b.quaternion.copy(q); b.position.copy(p); }
    this.root.position.set(s.x, 0, s.z); this.root.rotation.set(0, s.yaw, 0); this.root.updateMatrixWorld(true);
    const L = (x, y, z) => this.root.localToWorld(V(x, y, z)), right = X.clone().applyQuaternion(this.root.quaternion), fwd = V(0, 0, 1).applyQuaternion(this.root.quaternion);
    const w = s.walk, bob = w == null ? 0 : Math.abs(Math.sin(w)) * .05, hipY = 2.095 - c * 1.22 - (s.wide ? .1 : 0) - (s.stride ? .16 : 0) - (w == null ? 0 : .07) + bob;
    B.Hips.position.copy(B.Hips.parent.worldToLocal(L(0, hipY, -c * .3))); B.Hips.updateMatrixWorld(true);
    /* kad ruka mora nisko ili daleko, osoba se prirodno nagne iz kukova */
    let need = 0; for (const [S, sg] of [["L", 1], ["R", -1]]) if (s[S] && s[S].g !== "rest") need = Math.max(need, L(sg * .4, hipY + 1.06, -c * .3).distanceTo(s[S].t) - 1.58);
    const lean = c * 20 + Math.min(s.reach || 34, need * 62) + (s.lean || 0); rotWorld(B.Hips, right, lean * .35); rotWorld(B.Spine, right, lean * .45); rotWorld(B.Chest, right, lean * .4);
    /* noge */ const knees = {};
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const hip = B["Thigh" + S].getWorldPosition(V()); let fx = sg * (s.wide ? .62 : .2 + c * .08), fz = 0, fy = .22, heel = 0;
      if (w != null) { const p = w + (sg > 0 ? 0 : PI); fz = Math.sin(p) * .5; fy += Math.max(0, Math.cos(p)) * .22; heel = Math.sin(p) < -.3 ? 22 : 0; }
      else if (s.stride) { fz = sg * .75; heel = sg < 0 ? 24 : 0; if (sg < 0) fy += .1; }
      else if (c > .05) { fz = sg > 0 ? c * .28 : -c * .5; if (sg < 0) { fy += c * .2; heel = c * 48; } }
      const an = L(fx, fy, fz), d = hip.distanceTo(an), a = .94, b = .901, dd = Math.min(d, a + b - .002), dir = an.clone().sub(hip).normalize();
      const cs = clamp((a * a + dd * dd - b * b) / (2 * a * dd), -1, 1), pole = fwd.clone().addScaledVector(right, sg * .1).addScaledVector(dir, -fwd.dot(dir)).normalize();
      const kn = hip.clone().addScaledVector(dir, a * cs).addScaledVector(pole, a * Math.sqrt(1 - cs * cs));
      knees[S] = hip.clone().lerp(kn, .8); aimBone(B["Thigh" + S], kn); aimBone(B["Shin" + S], an);
      aimBone(B["Foot" + S], an.clone().add(fwd.clone().multiplyScalar(.46)).add(V(0, -.15, 0))); if (heel) rotWorld(B["Foot" + S], right, heel);
    }
    /* pogled */
    if (s.gaze) { const h = B.Head.getWorldPosition(V()).add(V(0, .3, 0)), d = s.gaze.clone().sub(h), f = V(d.dot(right), d.y, d.dot(fwd)), pitch = clamp(-Math.atan2(f.y, Math.hypot(f.x, f.z)) * 57.3 - lean, -18, 23), yaw = clamp(Math.atan2(f.x, f.z) * 57.3, -60, 60);
      rotWorld(B.Neck, right, pitch * .25); rotWorld(B.Head, right, pitch * .75); rotWorld(B.Neck, UP, yaw * .35); rotWorld(B.Head, UP, yaw * .65); }
    /* ruke */
    this.grip = {};
    for (const [S, sg] of [["L", 1], ["R", -1]]) {
      const sh = B["UpperArm" + S].getWorldPosition(V()); let h = s[S];
      if (!h) { const sw = w == null ? 0 : Math.sin(w + (sg > 0 ? PI : 0)) * .3; 
        /* slobodna ruka: u čučnju na koljenu, inače opušteno uz bok (i kad se osoba nagne) */
        if (c > .3) h = {t: knees[S].clone().add(V(0, .17, 0)), g: "knee"};
        else { const hang = sh.clone().addScaledVector(right, sg * .13).addScaledVector(fwd, .1 + sw).add(V(0, -1.6 + Math.abs(sw) * .12, 0)), hipSide = L(sg * .47, hipY - .36, .1); h = {t: hang.lerp(hipSide, clamp((lean - 4) / 14, 0, 1)), g: "rest"}; } }
      this.hand(S, h.g); const gr = V(...GRIP[MESH[h.g] || "cup"]); if (sg < 0) gr.x *= -1;   // desna šaka je zrcalna
      let q = null, W = h.t.clone();
      for (let i = 0; i < 6; i++) {
        const el = this.elbow(sh, W, right, fwd, sg), fdir = W.clone().sub(el).normalize(); q = this.handQ(h.g, fdir, fwd, right, sg, h);
        W = h.t.clone().sub(gr.clone().applyQuaternion(q));
      }
      const el = this.elbow(sh, W, right, fwd, sg); aimBone(B["UpperArm" + S], el); aimBone(B["ForeArm" + S], W);
      const hb = B["Hand" + S]; hb.quaternion.copy(hb.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); hb.updateMatrixWorld(true);
      this.grip[S] = hb.localToWorld(gr.clone()); this["q" + S] = q;
    }
  }
  elbow(sh, W, right, fwd, sg) {
    const a = .72, b = .68, d = W.clone().sub(sh), l = Math.min(d.length(), a + b - .01), dir = d.normalize(), cs = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1);
    const pole = V(0, -1, 0).addScaledVector(right, sg * .22).addScaledVector(fwd, -.4); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    return sh.clone().addScaledVector(dir, a * cs).addScaledVector(pole, a * Math.sqrt(1 - cs * cs));
  }
  handQ(g, f, fwd, right, sg, h = {}) {   // prsti = Y, nadlanica = Z
    let y = f.clone(), z = UP.clone();
    if (g === "target") { y = f.clone().addScaledVector(UP, -.55); z = fwd.clone().negate(); }   // dlan okrenut psu, prsti prema dolje
    else if (g === "palm") { y = UP.clone().addScaledVector(fwd, .12); z = fwd.clone().negate(); }
    else if (g === "cup") { y = fwd.clone().addScaledVector(f, .4); z = V(0, -1, 0); }
    else if (g === "cover" || g === "touch") { y = fwd.clone().addScaledVector(UP, -.15); }
    else if (g === "ball") { z = V(0, -1, 0); y = fwd.clone().addScaledVector(f, .6); }
    else if (g === "knee") { y = f.clone().addScaledVector(fwd, .7); z = UP.clone(); }
    else if (g === "rest") z = right.clone().multiplyScalar(sg).addScaledVector(fwd, .25);
    else if (g === "point") y = f.clone();
    else if (g === "lure" || g === "feed") z = UP.clone().addScaledVector(right, sg * .5);
    if (h.y) y = h.y.clone(); if (h.z) z = h.z.clone();   // njega: dlan prati dlaku, drška prolazi kroz šaku
    y.normalize();
    /* zapešće se savija samo koliko i kod čovjeka */
    const bend = f.angleTo(y), most = (BEND[g] || 32) / 57.3; if (bend > most) { const ax = f.clone().cross(y); if (ax.lengthSq() < 1e-6) ax.copy(right); y = f.clone().applyAxisAngle(ax.normalize(), most); }
    z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < .01) z = fwd.clone().addScaledVector(y, -fwd.dot(y)); z.normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }
}

/* ---------- okoliš ---------- */
const canvasTex = (w, h, fn, rx = 1, ry = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: .92}, o));
function flat(w, h, m, x, y, z, rx = 0, ry = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; return o; }
const wood = () => canvasTex(256, 256, (g, w, h) => { const c = ["#e7c497", "#e2bc8c", "#ecca9f", "#dfb886"]; for (let i = 0; i < 4; i++) { g.fillStyle = c[i]; g.fillRect(i * 64, 0, 64, h); g.fillStyle = "rgba(140,95,50,.28)"; g.fillRect(i * 64, 0, 2, h); g.fillRect(i * 64, (i * 97) % 256, 64, 2); } }, 7, 4);
const tiles = (a, b) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = b; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, 10, 6);
const grassT = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#a3d077"; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.strokeStyle = i % 2 ? "rgba(95,160,75,.35)" : "rgba(215,238,150,.4)"; g.lineWidth = 2; const x = (i * 73) % w, y = (i * 151) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 5) - 2, y - 7); g.stroke(); } }, 12, 12);
export const ENV = {
  room: {sky: "#f6ead6", fog: null, build(g, P) {
    g.add(flat(30, 24, std("#fff", {map: wood()}), 0, 0, 1, -PI / 2, 0)); const wall = flat(30, 9, std("#fbead0", {emissive: "#fbead0", emissiveIntensity: .22}), 3.6, 4.5, 1, 0, -PI / 2); g.add(wall);
    const wains = flat(30, 1.5, std("#f0d6ae", {emissive: "#f0d6ae", emissiveIntensity: .16}), 3.58, .75, 1, 0, -PI / 2), rail = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, 30), std("#fff6e6")); rail.position.set(3.56, 1.52, 1); const base = new THREE.Mesh(new THREE.BoxGeometry(.12, .28, 30), std("#fff6e6")); base.position.set(3.55, .14, 1); g.add(wains, rail, base);
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, .03, 56), std("#cfe2d6")); rug.position.set(.1, .015, .8); rug.receiveShadow = true; const rim = new THREE.Mesh(new THREE.TorusGeometry(2.45, .035, 6, 64), std("#f7f2e4")); rim.rotation.x = PI / 2; rim.position.set(.1, .03, .8); g.add(rug, rim);
    P("Window", 3.5, 3.55, -.5, -PI / 2, 1.05, g); P("Frame", 3.52, 3.5, 4.6, -PI / 2, 1, g); P("Plant", 2.9, 0, -3.2, 0, 1.25, g); P("Lamp", 3, 0, 5.4, 0, 1.15, g); P("Sofa", 2.75, 0, 8.3, -PI / 2, 1, g);
  }},
  vet: {sky: "#dff0ef", build(g, P) {
    g.add(flat(30, 24, std("#fff", {map: tiles("#eef4f3", "#d5e3e1")}), 0, 0, 1, -PI / 2)); g.add(flat(30, 9, std("#d8efeb", {emissive: "#d8efeb", emissiveIntensity: .25}), 3.6, 4.5, 1, 0, -PI / 2), flat(30, .35, std("#5fb7ab"), 3.57, 1.9, 1, 0, -PI / 2)); const base = new THREE.Mesh(new THREE.BoxGeometry(.12, .28, 30), std("#fff")); base.position.set(3.55, .14, 1); g.add(base);
    P("Frame", 3.52, 3.5, .1, -PI / 2, 1.1, g); P("Window", 3.5, 3.5, 4.4, -PI / 2, 1, g); P("Plant", 2.9, 0, -3, 0, 1.2, g);
  }},
  bath: {sky: "#dcecf4", build(g, P) {
    g.add(flat(30, 24, std("#fff", {map: tiles("#f2f5f7", "#cdd9e2")}), 0, 0, 1, -PI / 2)); g.add(flat(30, 9, std("#fff", {map: tiles("#cfe6f1", "#eef7fb"), emissive: "#bfe0ef", emissiveIntensity: .28}), 3.6, 4.5, 1, 0, -PI / 2)); P("Window", 3.5, 3.7, -1.4, -PI / 2, .9, g); P("Plant", 2.9, 0, 4.9, 0, 1.1, g);
  }},
  park: {sky: "#cfeaf6", fog: ["#cfeaf6", 17, 46], move: true, build(g, P) {
    g.add(flat(90, 90, std("#fff", {map: grassT()}), 0, 0, 0, -PI / 2)); const path = flat(4.2, 90, std("#ecd9b0"), .35, .012, 0, -PI / 2); g.add(path);
    for (const [x, z, s, c] of [[24, -14, 9, "#9ccf83"], [30, 6, 12, "#8cc47a"], [25, 24, 9, "#a8d68c"]]) { const h = new THREE.Mesh(new THREE.SphereGeometry(s, 28, 16), std(c)); h.scale.y = .42; h.position.set(x, -.6, z); g.add(h); }
    const t = g.userData.loop = []; const add = (...a) => { const o = P(...a, g); t.push(o); };
    for (let i = 0; i < 2; i++) { const o = i * 16 - 8; add("TreeA", 5.2, 0, o - 3, .6, 1.25); add("TreeB", 7.4, 0, o + 1.2, 0, 1.3); add("Bush", 4.4, 0, o + 3.2, 1.2, 1.1); add("TreeA", 8.8, 0, o + 6, 2, 1.5); add("Fence", 6.4, 0, o + 4.4, -PI / 2, 1); add("Fence", 6.4, 0, o + .8, -PI / 2, 1);
      for (const [x, z] of [[2.9, .4], [3.4, 5.4], [-2.6, 2.2], [-3, -1.6], [3.1, -4], [-2.4, 6.2]]) add("Tuft", x, 0, o + z, x, 1); }
  }},
  /* plaža: pijesak, a voda počinje ispred psa (z > 1.6) */
  beach: {sky: "#cfeaf6", fog: ["#cfeaf6", 20, 60], build(g, P) {
    g.add(flat(90, 90, std("#f0dcae"), 0, 0, 0, -PI / 2)); const sea = flat(90, 60, std("#58b4dc", {roughness: .18, transparent: true, opacity: .86}), 0, .07, 31.6, -PI / 2), foam = flat(90, .28, std("#ffffff", {emissive: "#fff", emissiveIntensity: .35}), 0, .075, 1.62, -PI / 2); g.add(sea, foam);
    for (const [x, z, s, c] of [[26, -14, 9, "#9ccf83"], [34, 10, 12, "#8cc47a"]]) { const h = new THREE.Mesh(new THREE.SphereGeometry(s, 28, 16), std(c)); h.scale.y = .42; h.position.set(x, -.6, z); g.add(h); } P("TreeB", 6.4, 0, -4.4, 0, 1.2, g); P("Bush", 4.6, 0, -2.2, 1, 1, g); P("Tuft", 2.6, 0, -1.6, 1, 1, g); P("Tuft", -2.2, 0, -2.6, 2, 1, g);
  }},
  storm: {sky: "#8d9ab0", dim: [.95, .7, "#dfe8f5"], fog: ["#8d9ab0", 14, 40], move: true, build: (g, P) => ENV.park.build(g, P)},
  night: {sky: "#232f52", dim: [.62, .55, "#a9bcf0"], fog: ["#232f52", 14, 40], move: true, build(g, P) { ENV.street.build(g, P); }},
  nightroom: {sky: "#39405f", dim: [.75, .5, "#b9c6f0"], build(g, P) { ENV.room.build(g, P); }},
  street: {sky: "#d6e9f4", fog: ["#d6e9f4", 18, 50], move: true, build(g, P) {
    g.add(flat(60, 90, std("#fff", {map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = "#dcdde0"; c.fillRect(0, 0, w, h); c.strokeStyle = "#c4c6cc"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, 32, 48)}), 0, 0, 0, -PI / 2)); const lawn = flat(1.5, 90, std("#a3d077"), 3.6, .02, 0, -PI / 2); g.add(lawn);
    const t = g.userData.loop = [], cols = ["#f2b48c", "#f4d58d", "#9cc9c2", "#e9a3a0"], add = (...a) => t.push(P(...a, g));
    for (let i = 0; i < 4; i++) { const b = new THREE.Group(), H = 7 + (i % 3) * 1.4, m = new THREE.Mesh(new THREE.BoxGeometry(5, H, 7.8), std(cols[i])); m.position.y = H / 2; b.add(m);
      for (let a = 0; a < 3; a++) for (let y = 0; y < 3; y++) { if (y === 0 && a === 1) { const d = P("Door", -2.52, 0, 0, -PI / 2, .78, b); continue; } P("Window", -2.52, 2 + y * 2.35, (a - 1) * 2.45, -PI / 2, .72, b); }
      b.position.set(8.4, 0, i * 8 - 16); g.add(b); t.push(b); }
    for (let i = 0; i < 2; i++) { const o = i * 16 - 8; add("Street", 3.6, 0, o - 2, PI / 2, 1); add("TreeB", 3.8, 0, o + 3, 0, .95); add("Bush", 3.8, 0, o + 6, PI / 2, .75); }
  }}
};

/* ---------- pozornica ---------- */
const NEAR = new Set(["nose", "touch", "mouth", "mouthball", "chin", "teeth", "ear", "tug"]), LIVE = new Set(), SPAN = 32;
export class Stage3D {
  constructor(host, o) {
    this.host = host; this.o = o; this.speed = 1; this.labels = o.labels !== false; this.t = 0; this.i = -1; this.yaw = 0; this.pitch = 0; this.zoom = 1; this.visible = true; this.isStage = true; this.reduce = !!o.still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const r = this.renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: !!o.offscreen, powerPreference: "low-power"});
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1.2, .5, 90); this.envs = {}; this.pool = {};
    this.scene.add(this.hemi = new THREE.HemisphereLight("#fffaf0", "#b99f7e", 1.55));
    const sun = this.sun = new THREE.DirectionalLight("#fff2dc", 2.35); sun.position.set(-4.5, 8.5, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 7, bottom: -6, near: 1, far: 24}); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; this.scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight("#cfe3ff", .65); fill.position.set(-3, 3, 8); this.scene.add(fill);
    this.fill = fill; this.fx = new THREE.Group(); this.scene.add(this.fx);
    if (!o.offscreen) {
      this.canvas = r.domElement; this.canvas.className = "st3d"; this.over = document.createElement("canvas"); this.over.className = "st3o"; this.over.setAttribute("aria-hidden", "true"); this.canvas.setAttribute("role", "img"); this.canvas.setAttribute("aria-label", o.skill.name);
      host.append(this.canvas, this.over); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
      this.io = new IntersectionObserver(e => { this.visible = e[0].isIntersecting; if (this.visible) this.loop(); }); this.io.observe(host); this.drag();
    }
    LIVE.add(this); this.ready = this.load(o.skill, o.frames, o.look);
  }
  async load(skill, frames, look) {
    const A = this.A = await loadAssets(); if (this.dead) return this;
    if (!this.person) { this.person = new Person(A.trainer, PEOPLE[this.o.who || 0]); this.guest = new Person(A.trainer, GUEST); this.scene.add(this.person.root, this.guest.root); }
    const key = JSON.stringify(look);
    if (this.lookKey !== key) { if (this.rig) this.dogG.remove(this.rig.root); const L = window.DOG ? window.DOG.normLook({look}) : look; const g = await loadModel(modelFor(L)); if (this.dead) return this;
      this.rig = new Rig(g, L); this.rig.root.scale.multiplyScalar(.79); shade(this.rig.root); (this.rig.hulls || []).forEach(h => { h.castShadow = false; }); if (!this.dogG) { this.dogG = new THREE.Group(); this.scene.add(this.dogG); } this.dogG.add(this.rig.root); this.lookKey = key; this.lookQ = null; this.coat = null; this.worn = {};
      const D = this.dogG; this.rig.clear(); this.rig.play("stand", 0); this.rig.update(.01); D.updateMatrixWorld(true); this.rig.tall = D.worldToLocal(this.rig.bones.Head.getWorldPosition(V())).y; this.pose = null; }
    this.skill = skill; this.steps = plan3(skill, frames); this.i = -1; this.from = null; this.prev = null; this.camS = null;
    return this;
  }
  prop(name, x = 0, y = 0, z = 0, ry = 0, s = 1, parent = this.scene) { const o = new THREE.Group(), src = this.A.props[name]; if (src) { const c = src.clone(); o.add(shade(c)); } o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.name = name; parent.add(o); return o; }
  held(name) { const o = this.pool[name] ||= this.prop(name.split("#")[0]); o.visible = true; this.used.add(name); return o; }
  setEnv(n) {
    if (this.env === n) return; const E = ENV[n] || ENV.room; if (!this.envs[n]) { const g = this.envs[n] = new THREE.Group(); E.build(g, (nm, x, y, z, ry, s, p) => this.prop(nm, x, y, z, ry, s, p)); (g.userData.loop || []).forEach(o => o.userData.z0 = o.position.z); this.scene.add(g); }
    for (const k in this.envs) this.envs[k].visible = k === n; this.env = n; this.scene.background = hx(E.sky); this.scene.fog = E.fog ? new THREE.Fog(...E.fog) : null; this.scroll = 0;
    const m = E.dim || [1.55, 2.35, "#fff2dc"]; this.hemi.intensity = m[0]; this.sun.intensity = m[1]; this.sun.color.set(m[2]); this.fill.intensity = E.dim ? .3 : .65;   // noć i oluja
  }
  /* --- korak --- */
  show(i) {
    if (!this.steps) return; const d = this.steps[i]; if (this.cur && this.last) this.from = Object.assign({}, this.last); else this.from = null;
    this.prevAnchor = this.cur ? this.lastHand && this.lastHand.clone() : null; this.prevLure = !!(this.cur && this.cur.g === "lure" && this.cur.stand === d.stand); this.i = i; this.cur = d; this.t = 0; this.setEnv(d.env);
    if (d.dog2) this.loadDog2(); if (this.set) this.set.forEach(o => this.scene.remove(o)); this.set = d.props.map(p => { const o = this.prop(p.n, p.x || 0, p.y || 0, p.z || 0, p.r || 0, p.s || 1); if (p.tint) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(p.tint); } }); o.userData.p = p; return o; });
    if (this.dog2) this.dog2.g.visible = !!d.dog2;
    this.fx.clear(); this.fxMade = false; if (this.cfx) { this.scene.remove(this.cfx); this.cfx = null; } if (this.ffx) { this.scene.remove(this.ffx); this.ffx = null; } if (d.ff) { this.ffx = fearFx(d.ff); this.scene.add(this.ffx); } this.kick();
  }
  loadDog2() { return this.dog2P ||= this.makeDog2(); }
  async makeDog2() { const L = window.DOG.normLook({look: {build: "medium", c1: "#f3ece0", c2: "#3a3532", c3: "#ffffff", pattern: "pied", ears: "button", tail: "saber", acc: {collar: "#2f6fd6", tag: false}}}); const g = await loadModel("shiba"); if (this.dead) return; const rig = new Rig(g, L), G = new THREE.Group(); rig.root.scale.multiplyScalar(.74); shade(rig.root); G.add(rig.root); this.scene.add(G); this.dog2 = {rig, g: G}; G.visible = !!(this.cur && this.cur.dog2); this.kick(); }
  /* pas: položaj, okret i poza u trenutku t */
  dogAt(d, t) {
    const m = d.move, p = {x: 0, z: 0, yaw: 0, pose: d.pose, y: d.head ? d.head - this.rig.tall : d.swim ? -this.rig.tall * d.swim : d.dy || 0}; if (d.dog) { p.x = d.dog[0]; p.z = d.dog[1]; p.yaw = d.dog[2] || 0; }
    if (!m) return p; const T = m.dur || 1.9, u = clamp((t - (m.wait ?? .35)) / T, 0, 1), e = u < 1 ? u : 1, at = (pts, k) => { const c = m.curve ||= new THREE.CatmullRomCurve3(pts.map(q => V(q[0], q[2] || 0, q[1])), !!m.closed, "centripetal"); const a = c.getPointAt(k), b = c.getTangentAt(clamp(k, .001, .999)); return [a.x, a.z, Math.atan2(b.x, b.z) + (m.back ? PI : 0), a.y]; };
    if (m.spin) { p.yaw += e * 2 * PI * m.spin; p.pose = u > 0 && u < 1 ? "walk" : d.pose; p.x += Math.sin(p.yaw) * -.0; return p; }
    const q = at(m.pts, m.loop ? ((t / T) % 1) : e); p.x = q[0]; p.z = q[1]; p.yaw = q[2]; p.y = Math.max(0, q[3]); if (u >= 1 && !m.loop && m.yaw != null) p.yaw = p.yaw + Math.atan2(Math.sin(m.yaw - p.yaw), Math.cos(m.yaw - p.yaw)) * ease(clamp((t - T - (m.wait ?? .35)) / .5, 0, 1));
    p.pose = m.loop || (u > 0 && u < 1) ? (m.pose || "walk") : u >= 1 ? d.pose : (m.start || "stand"); return p;
  }
  pts() { const B = this.rig.bones, h = B.Head, f = B.IKFrontLegL.getWorldPosition(V()), a = this.dogG.rotation.y; return {nose: h.localToWorld(this.rig.tip.nose.clone()), mouth: h.localToWorld(this.rig.tip.mouth.clone()), top: h.localToWorld(this.rig.tip.top.clone()), head: h.getWorldPosition(V()), neck: B.Neck1.getWorldPosition(V()), paw: f, body: B.Body.getWorldPosition(V()), fwd: V(Math.sin(a), 0, Math.cos(a)), side: V(-Math.cos(a), 0, Math.sin(a))}; }
  anchor(d, p, P) {
    const f = p.fwd, s = p.side, A = (o, a, y, b = 0) => o.clone().addScaledVector(f, a).add(V(0, y, 0)).addScaledVector(s, b);
    if (Array.isArray(d.at)) return V(...d.at);
    switch (d.at) {
      case "nose": return A(p.nose, .2, 0); case "touch": return A(p.nose, .05, .02); case "mouth": return A(p.mouth, .1, -.02); case "mouthball": return A(p.mouth, .25, 0);
      case "up": return A(p.top, .1, .42); case "low": return A(p.nose, .28, -.55); case "floor": return V(p.nose.x + f.x * .25, .1, p.nose.z + f.z * .25); case "floorahead": return V(p.nose.x + f.x * .75, .12, p.nose.z + f.z * .75);
      case "chin": return A(p.mouth, .02, -.2); case "stick": return A(p.nose, 1.02, .5); case "stickhigh": return A(p.nose, .92, .68); case "thumb": return A(p.nose, .95, .75); case "chestfront": return A(p.neck, .32, -.42); case "shoulder": return A(p.neck, -.35, .06, .3); case "back": return A(p.body, -.1, .42, .05); case "ear": return A(p.head, -.02, .12, .27); case "teeth": return A(p.mouth, .02, .03, .14); case "none": return null; case "paw": return p.paw.clone().add(V(0, .16, 0)).addScaledVector(f, .12);
      case "tug": return A(p.mouth, .85, -.1); case "drag": return V(p.nose.x + f.x * 1.3, .9, p.nose.z + f.z * 1.3); case "collar": return A(p.neck, 0, .2, .1);
      default: return null;
    }
  }
  bindCoat(d) {
    if (this.coat) return; const D = this.dogG;   // točke se biraju jednom, u stojećoj pozi bez okreta
    const c = this.coat = new Coat(this.rig), pose = this.pose, back = (this.lookQ || []); back.forEach(([b, q]) => b.quaternion.multiply(q.clone().invert())); this.rig.clear(); this.rig.play("stand", 0); this.rig.update(.01); D.updateMatrixWorld(true); c.bind();
    this.rig.clear(); this.rig.play(pose, 0); this.rig.update(.01); this.lookQ = null; D.updateMatrixWorld(true); this.gaze(d, .01);
  }
  /* oprema na psu (oprsnica, prsluk, kabanica): izradi se u stojećoj pozi i pričvrsti za kost */
  wear(d) {
    const want = [].concat(d.wear || []); if (!want.length && !Object.keys(this.worn || {}).length) return; this.worn ||= {}; const show = g => { g.visible = want.includes(g.userData.kind); (g.userData.skins || []).forEach(s => { s.visible = g.visible; }); }; for (const k in this.worn) show(this.worn[k]);
    for (const k of want) if (!this.worn[k]) { this.coat = null; this.bindCoat(d); const g = wearable(k, this.coat, stylize), B = this.rig.bones[g.userData.bone] || this.rig.bones.Torso2; g.applyMatrix4(this.coat.bone0[g.userData.bone] || this.coat.bone0.Torso2); B.add(g); g.userData.kind = k; this.worn[k] = g; show(g); }
  }
  /* njega: točka na dlaci, potez ruke i položaj šake; {p, n} = dodir, path = cijeli potez */
  care(d, p, t) {
    if (!d.care || !isSpot(d.at)) return null; const D = this.dogG, m = d.side || -1;
    this.bindCoat(d); this.coat.update(); const N = d.stroke ? 7 : 1, path = []; for (let i = 0; i < N; i++) path.push(this.coat.at(this.coat.find(d.at, m, d.stroke && i ? V(...d.stroke).multiplyScalar(i / (N - 1)) : null), D.quaternion));
    if (N > 1) for (let i = 1; i < N - 1; i++) { path[i].p.lerp(path[i - 1].p.clone().lerp(path[i + 1].p, .5), .5); path[i].n.add(path[i - 1].n).add(path[i + 1].n).normalize(); }
    const sp = d.fxAt && this.coat.at(this.coat.find(d.fxAt, m), D.quaternion), T = d.beat || 2.1, u = ((t + T * .162) % T) / T, go = d.stroke ? (u < .68 ? ease(u / .68) : 1 - ease((u - .68) / .32)) : 0, lift = d.stroke && u > .68 ? Math.sin((u - .68) / .32 * PI) * .14 : 0, x = go * (N - 1), i = Math.min(N - 2, Math.floor(x));
    const a = N > 1 ? {p: path[i].p.clone().lerp(path[i + 1].p, x - i), n: path[i].n.clone().lerp(path[i + 1].n, x - i).normalize()} : path[0]; return {p: a.p, n: a.n, base: path[Math.floor((N - 1) / 2)].p, path, lift, spot: sp, head: p.head, tool: a.p};
  }
  /* šaka i alat na točki: vraća cilj ruke i okret alata */
  careHand(d, c, s, act) {
    const T = d.tool ? TOOLS[d.tool] || {reach: .25, out: .5, gap: .02} : {reach: 0, gap: .02, g: d.g}, sh = V(s.x, 3.0 - s.c * 1.25, s.z), n = c.n.clone(), to = sh.clone().sub(c.p).normalize();
    if (n.dot(to) < 0) n.addScaledVector(to, .35 - n.dot(to)).normalize();   // nikad kroz tijelo
    const tan = to.clone().addScaledVector(n, -to.dot(n)); if (tan.lengthSq() < .02) tan.copy(UP).addScaledVector(n, -UP.dot(n)); tan.normalize(); const at = c.p.clone().addScaledVector(n, T.gap + c.lift);
    if (!T.reach) { const g = T.g === "tool" ? "feed" : T.g || d.g; c.tool = at; c.q = new THREE.Quaternion().setFromUnitVectors(UP, n); const hand = at.clone().addScaledVector(n, T.under || 0); return g === "touch" ? {t: hand, g, z: n, y: tan.clone().negate()} : g === "cup" ? {t: hand, g} : {t: hand, g, y: tan.clone().negate().addScaledVector(n, -.7), z: n}; }
    const H = d.grip ? V(...d.grip).normalize() : tan.clone().addScaledVector(n, T.out).addScaledVector(UP, .12).normalize(), up = n.clone().addScaledVector(H, -n.dot(H)).normalize(); if (d.twist) up.applyAxisAngle(H, Math.min(this.t % 5, 3) * 2.1);
    const lift = d.twist ? clamp((this.t % 5 - 3) / .9, 0, 1) * .28 : 0; if (lift) at.addScaledVector(n, lift);
    c.tool = at; c.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(H), up, H)); return {t: at.clone().addScaledVector(H, T.reach), g: "tool", z: H};
  }
  /* osoba: položaj iz načina stajanja (stand) i cilja ruke */
  stance(d, p, a) {
    const f = p.fwd, s = {x: 0, z: 0, yaw: 0, c: 0, vis: 1, wide: 0};
    if (d.stand === "gone") return Object.assign(s, {x: 1.6, z: 5.2, yaw: 0, vis: 0});
    if (Array.isArray(d.stand)) return Object.assign(s, {x: d.stand[0], z: d.stand[1], yaw: d.stand[2], c: d.crouch ?? (d.care && a && a.y < 1.08 ? .8 : 0)});
    if (d.stand === "side") return Object.assign(s, {x: 1.12, z: .12, yaw: 0, c: d.crouch || 0});
    if (d.stand === "over") return Object.assign(s, {x: 0, z: -.18, yaw: 0, wide: 1});
    const far = d.stand === "far", base = far ? 3.1 : 1.35; let c = (d.care && a && a.y < 1.3 ? null : d.crouch) ?? (a && !far ? clamp((1.72 - a.y) / 1.2, 0, 1) : 0);
    const t = a && !far ? a.clone().addScaledVector(f, 1.16 + c * .16) : p.nose.clone().addScaledVector(f, base);
    c = c < .38 ? 0 : Math.max(c, .74);   // ili stoji i nagne se, ili klekne: bez polučučnja
    const off = d.care && a && !far && /^(cheek|ear|earup|earbase|neckside|collar|backteeth)$/.test(d.at) ? -.5 : .12;   // uz bok glave, da ruka ne prolazi kroz njušku
    return Object.assign(s, {x: t.x + off * f.z, z: t.z, yaw: Math.atan2(-f.x, -f.z) - (off < 0 ? .22 : 0), c});
  }
  update(dt) {
    const d = this.cur; if (!d || !this.rig) return; this.t += dt; const t = this.t, k = this.from ? ease(clamp(t / .8, 0, 1)) : 1; this.used = new Set();
    /* pas */
    const g = this.dogAt(d, t), fr = this.from; if (g.pose !== this.pose) { this.pose = g.pose; this.rig.play(g.pose, this.reduce || !fr ? 0 : .4); }
    const still = !d.move || t < (d.move.wait ?? .35); const kk = still ? k : 1; const D = this.dogG; D.scale.setScalar(d.pup ? .62 : 1);
    D.position.set(fr ? mixN(fr.dx, g.x, kk) : g.x, g.y, fr ? mixN(fr.dz, g.z, kk) : g.z); const dy = fr ? Math.atan2(Math.sin(g.yaw - fr.dyaw), Math.cos(g.yaw - fr.dyaw)) : 0; D.rotation.y = fr && still ? fr.dyaw + dy * kk : g.yaw;
    if (this.lookQ) for (const [b, q] of this.lookQ) b.quaternion.multiply(q.clone().invert());
    this.rig.update(dt * (g.pose === "run" ? 1.25 : 1)); D.rotation.order = "YXZ"; D.rotation.x = d.tilt || 0; D.updateMatrixWorld(true); this.gaze(d, dt);
    if (d.earUp) for (const [b, q] of this.rig.earQ) if (/^Ear\d?R/.test(b.name.replace(/\./g, ""))) { const q1 = q.clone().invert(); b.quaternion.multiply(q1); this.lookQ.push([b, q1]); }   // podignuta uška, da se vidi unutrašnjost
    if (d.shake) { const h = this.rig.bones.Head, q0 = h.quaternion.clone(); rotWorld(h, V(0, 0, 1).applyQuaternion(D.quaternion), Math.sin(t * 17) * 24); this.lookQ.push([h, q0.invert().multiply(h.quaternion)]); }
    if (d.mood === 2 && !this.reduce && /^(fear|hide)$/.test(g.pose)) D.position.x += Math.sin(t * 46) * .007;   // drhti
    this.wear(d); const p = this.pts();
    /* okoliš se pomiče dok hodaju u mjestu */
    const E = ENV[this.env], walking = d.pose === "walk" && !d.move && E.move; if (walking) { this.scroll += dt * 1.55; (this.envs[this.env].userData.loop || []).forEach(o => { let z = o.userData.z0 - this.scroll; z = ((z + SPAN / 2) % SPAN + SPAN) % SPAN - SPAN / 2; o.position.z = z; }); this.envs[this.env].children.forEach(m => { const mp = m.material && m.material.map; if (mp) mp.offset.y = this.scroll / (m.geometry.parameters.height / mp.repeat.y); }); }
    this.set.forEach(o => { const q = o.userData.p; if (q.scroll && walking) o.position.z = (q.z || 0) - t * 1.55; if (q.drive) { const u = (t / q.drive[2]) % 1; o.position.x = (q.x || 0) + q.drive[0] * u; o.position.z = (q.z || 0) + q.drive[1] * u; } if (q.swing) o.rotation.z = Math.sin(t * 7) * .22 * Math.exp(-((t % 3)) * 1.2); });
    /* osoba i ruka */
    const C = this.C = this.care(d, p, t), a = C ? C.base.clone() : this.anchor(d, p), st = this.stance(d, p, a), last = this.last || {}, moved = fr ? Math.hypot(st.x - fr.x, st.z - fr.z) : 0;
    const s = fr ? {x: mixN(fr.x, st.x, k), z: mixN(fr.z, st.z, k), yaw: fr.yaw + Math.atan2(Math.sin(st.yaw - fr.yaw), Math.cos(st.yaw - fr.yaw)) * k, c: mixN(fr.c, st.c, k), vis: st.vis, wide: st.wide} : st;
    s.stride = d.strideP; if (d.turn) s.yaw += PI * k;
    const pr = d.person === "guest" ? this.guest : this.person, other = pr === this.guest ? this.person : this.guest;
    const showMain = s.vis > .5 || k < 1; pr.root.visible = showMain; other.root.visible = !!d.other;
    const walkP = walking && d.stand === "side" ? t * 5.2 : moved > .5 && k < 1 ? t * 9 : d.walkPerson ? t * 5.2 : null;
    const act = d.stand === "side" ? "R" : "L", oth = act === "R" ? "L" : "R"; let hand = a, G = d.g, ch = null; if (C) { ch = this.careHand(d, C, s, act); hand = ch.t; G = ch.g; }
    if (d.stand === "over" && a) hand = a;
    if (hand && fr && fr.hand) { hand = fr.hand.clone().lerp(hand, k); hand.y += Math.sin(k * PI) * .12; }
    if (d.rope === "tug" && hand && k >= 1) hand.add(V(0, Math.sin(t * 8) * .04, Math.sin(t * 11) * .08));
    if (d.wave && hand) hand.y += Math.sin(t * 3) * .1; if (d.rub && hand) hand.add(p.fwd.clone().multiplyScalar(Math.sin(t * 3.4) * d.rub));
    const S = Object.assign({}, s, {reach: C ? 54 : 0, walk: walkP, gaze: d.lookAt ? V(...d.lookAt) : p.head});
    const side = (x, y, z) => V(s.x, 0, s.z).add(V(x, y, z).applyAxisAngle(UP, s.yaw));
    if (hand) { const h = k < .45 && fr && fr.g ? fr.g : G; S[act] = {t: hand, g: h === "palm" ? "target" : h}; if (ch && k >= .45) { S[act].z = ch.z; S[act].y = ch.y; } }
    else if (d.leash) S[act] = {t: side(act === "R" ? -.36 : .42, d.leash === "taut" ? 2.15 : 1.86, d.leash === "taut" ? .95 : .42), g: "grip"};
    else if (G === "palm") S[act] = {t: side(act === "R" ? -.42 : .42, 2.98, .92), g: "palm"};
    else if (G === "point") S[act] = {t: d.point ? pointFrom(side(0, 2.9, 0), V(...d.point)) : side(act === "R" ? -.5 : .5, 2.3, 1), g: "point"};
    else if (G === "open") S[act] = {t: side(act === "R" ? -.75 : .75, 2.5, .7), g: "open"}; else if (G === "toss") S[act] = {t: side(act === "R" ? -.5 : .5, 2.2 + Math.sin(clamp(t * 3, 0, PI)) * .9, 1), g: "toss"};
    else if (G === "ball") S[act] = {t: side(act === "R" ? -.5 : .5, 2, .6), g: "ball"}; else if (d.g === "tool" && !hand) S[act] = {t: side(act === "R" ? -.45 : .45, 2, .6), g: "tool"};
    if (d.off) S[oth] = {t: side(oth === "R" ? -.42 : .42, 2.05 - (s.c || 0) * .95, .5), g: "grip"};
    if (C && d.hold !== null && !d.off && k > .3) {   // druga ruka pridržava šapu ili bradu
      const w = d.hold || (/^(paw|dewclaw)$/.test(d.at) && d.g !== "cup" ? "pawunder" : 0); if (w) { const q = this.coat.at(this.coat.find(w, d.side || -1), D.quaternion); S[oth] = {t: q.p.addScaledVector(UP, -.05).addScaledVector(p.fwd, w === "pawunder" ? -.13 : 0), g: "cup"}; }
    }
    if (showMain) pr.pose(S);
    other.root.scale.setScalar(1); if (d.other) { const o = d.other, m = d.otherTo, u = m ? (t / m[2]) % 1 : 0, at = (x, y, z) => V(o[0], 0, o[1]).add(V(x, y, z).applyAxisAngle(UP, o[2])), h = d.otherHand;
      const q = {x: o[0] + (m ? m[0] * u : 0), z: o[1] + (m ? m[1] * u : 0), yaw: o[2], c: d.otherC || 0, walk: d.otherWalk ? t * 5.2 : null, gaze: d.otherGaze ? V(...d.otherGaze) : d.otherAway ? at(0, 3.3, 6) : p.head}; if (h) for (const [k, sg] of [["L", 1], ["R", -1]]) if (h[k]) q[k] = {t: at(sg * h[k][0], h[k][1], h[k][2]).add(V(m ? m[0] * u : 0, 0, m ? m[1] * u : 0)), g: h.g || "grip"};
      other.pose(q); if (d.otherS) { other.root.scale.setScalar(d.otherS); other.b.Head.scale.setScalar(1.22); } else other.b.Head.scale.setScalar(1); if (d.otherY) other.root.position.y = d.otherY; }
    if (this.dog2 && d.dog2) { const q = d.dog2, po = q[3] || "stand"; this.dog2.g.position.set(q[0], 0, q[1]); this.dog2.g.rotation.y = q[2]; if (this.dog2.pose !== po) { this.dog2.pose = po; this.dog2.rig.play(po, .3); } this.dog2.rig.update(dt); }
    this.objects(d, p, pr, act, oth, t, k, hand); this.last = {x: s.x, z: s.z, yaw: st.yaw, c: s.c, hand: hand || (S[act] && S[act].t.clone()) || null, g: G, dx: D.position.x, dz: D.position.z, dyaw: D.rotation.y}; this.lastHand = this.last.hand; this.p = p; this.S = s; this.pr = pr;
    for (const n in this.pool) this.pool[n].visible = this.used.has(n);
    if (!this.fxMade && k >= 1) { this.fxMade = true; this.arrows(d, p); } this.fx.children.forEach(m => m.userData.tick && m.userData.tick(t));
    if (d.fx && d.care) { if (!this.cfx) { this.cfx = careFx(this, d); this.scene.add(this.cfx); } if (this.cfx.userData.run) this.cfx.userData.run(t, this.C ? this.C.spot ? Object.assign({}, this.C, this.C.spot) : this.C : {p: p.head, n: UP, head: p.head, tool: p.head, path: [{p: p.head, n: UP}]}); this.cfx.visible = k > .9; }
    if (this.ffx) { this.ffx.userData.run(t); this.ffx.visible = k > .6; }
    this.frame(d, p, s, dt);
  }
  /* pas pogledom prati ruku ili lice osobe */
  gaze(d, dt) {
    const B = this.rig.bones, on = !["sniff", "run", "side", "eat", "hide"].includes(this.pose) && d.look !== "none", h = B.Head.getWorldPosition(V()); const near = NEAR.has(this.cur.at) || (d.care && isSpot(d.at)); let y = 0, x = 0;
    if (on) { const T = d.look ? V(...d.look) : this.lastHand && this.cur.at !== "none" && this.cur.g !== "rest" && !near ? this.lastHand : this.last ? V(this.last.x, near ? h.y + .35 : 3.75 - this.last.c * 1.2, this.last.z) : null;   // ruka uz njušku prati glavu, pa pas tada gleda ravno prema osobi
      if (T) { const v = T.clone().sub(h).applyAxisAngle(UP, -this.dogG.rotation.y); y = clamp(Math.atan2(v.x, v.z) * 57.3, -58, 58); x = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)) * 57.3 * .55, -30, 26); } }
    this.gy = mixN(this.gy ?? y, y, this.reduce ? 1 : Math.min(1, dt * 7)); this.gx = mixN(this.gx ?? x, x, this.reduce ? 1 : Math.min(1, dt * 7));
    const ax = X.clone().applyAxisAngle(UP, this.dogG.rotation.y), out = []; for (const [b, w] of [[B.Neck1, .45], [B.Head, .55]]) { const q0 = b.quaternion.clone(); rotWorld(b, UP, this.gy * w); rotWorld(b, ax, this.gx * w); out.push([b, q0.invert().multiply(b.quaternion)]); } this.lookQ = out;
  }
  objects(d, p, pr, act, oth, t, k, hand) {
    const grip = pr.grip && pr.grip[act], q = pr["q" + act], vis = pr.root.visible, put = (n, v, qq, s = 1) => { const o = this.held(n); o.position.copy(v); if (qq) o.quaternion.copy(qq); else o.rotation.set(0, 0, 0); o.scale.setScalar(s); return o; };
    const eaten = d.treat === "feed" && t > 1.5 && t < 3.3;
    if (vis && grip && (d.g === "lure" || d.g === "feed") && !eaten && !(d.treat === "place" && k >= 1)) put("Treat", grip, q, 1.5);
    if (d.treat === "place" && k >= 1) put("Treat", V(grip.x, .06, grip.z), null, 1.15);
    if (d.floor) { const c = d.g === "cover" && hand ? hand : V(p.nose.x + p.fwd.x * .3, 0, p.nose.z + p.fwd.z * .3); [[0, 0], [.32, .18], [-.22, .3], [.12, -.34], [-.4, -.1]].slice(0, d.g === "cover" ? 1 : 5).forEach(([x, z], i) => put("Treat#" + i, V(c.x + x, .06, c.z + z), null, 1.1).rotation.set(0, i * 1.3, 0)); }
    if (d.treat === "toss" && grip) { const u = clamp((t - .4) / .8, 0, 1), v = grip.clone().lerp(p.mouth, u); v.y += Math.sin(u * PI) * .8; if (u < 1) put("Treat", v, null, 1.3).rotation.set(0, 0, u * 8); }
    const BALL = d.obj || "Ball", bs = d.objS || 1;
    if (d.ball === "mouth") put(BALL, p.mouth.clone().addScaledVector(p.fwd, .06).add(V(0, -.02, 0)), this.dogG.quaternion, bs); else if (d.ball === "hand" && grip) put(BALL, grip.clone().add(V(0, .1, 0)), null, bs); else if (d.ball === "cup" && grip) put(BALL, grip.clone().add(V(0, .1, 0)), null, bs);
    else if (d.ball === "ground") put(BALL, V(p.nose.x + p.fwd.x * .22, .15, p.nose.z + p.fwd.z * .22), null, bs); else if (Array.isArray(d.ball)) put(BALL, V(...d.ball), null, bs); else if (d.ball === "thrown" && grip) { const u = clamp((t - .25) / 1.1, 0, 1), v = grip.clone().lerp(V(-.2, .15, 5.2), u); v.y += Math.sin(u * PI) * 1.5; put(BALL, v, null, bs); }
    if (d.tool && grip && this.C) { const c = this.C, r = (TOOLS[d.tool] || {}).reach || 0; put(d.tool, r ? pr.grip[act] : hand && k >= 1 ? c.tool.clone().add(pr.grip[act]).sub(hand) : pr.grip[act], c.q); } else if (d.tool && grip) { const o = put(d.tool, pr.grip[act], q); if (d.tool === "Stick") o.quaternion.setFromUnitVectors(UP, p.nose.clone().addScaledVector(p.fwd, .12).sub(grip).normalize()); if (d.tool === "Thumb") { o.rotation.set(0, 0, 0); o.traverse(m => { if (m.isMesh && pr.m.Skin) m.material = pr.m.Skin[0]; }); } if (d.tool === "Muzzle") { o.quaternion.copy(this.dogG.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(X, 0)); o.position.addScaledVector(p.fwd, -.12); } }
    if (d.off && d.off !== true && pr.grip) put(d.off, pr.grip[oth], pr["q" + oth]);
    if (d.muzzle) { const o = this.held("Muzzle"), h = this.rig.bones.Head; const a = p.head.clone().lerp(p.mouth, .35); o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 0, 1), p.nose.clone().sub(p.head).normalize()); o.scale.setScalar(1.12); }
    if (d.bell) { const o = put("Bell", V(...d.bell)); o.rotation.z = Math.sin(t * 9) * .3 * Math.max(0, 1 - ((t - .8) % 2.6 + 2.6) % 2.6); }
    /* povodac i uže */
    const line = (n, a, b, sag, r, c) => { const m = this.lines ||= {}; let o = m[n]; if (!o) { o = m[n] = new THREE.Mesh(new THREE.BufferGeometry(), stylize(std(c, {roughness: .6}))); o.castShadow = true; this.scene.add(o); } const mid = a.clone().lerp(b, .5); mid.y = Math.max(.06, mid.y - sag); o.geometry.dispose(); o.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 18, r, 6); o.visible = true; o.userData.on = true; };
    for (const n in this.lines || {}) this.lines[n].userData.on = false;
    if (d.leash && vis && pr.grip) { const col = p.neck.clone().add(V(0, .12, 0)); line("leash", col, grip, d.leash === "taut" ? 0 : d.leash === "long" ? 2.4 : .55, .036, d.leash === "taut" ? RED : CORAL); if (d.leash === "two") line("leash2", wp(this.rig.bones.Neck1, 0, -.1, .34), pr.grip[oth] || grip, .5, .028, "#2f6fd6"); }
    if (d.other && d.dog2 && this.dog2 && other(this, pr).grip) line("leashB", this.dog2.rig.bones.Neck1.getWorldPosition(V()).add(V(0, .1, 0)), other(this, pr).grip.R, .7, .03, "#2f6fd6");
    if (d.rope && grip) { const o = this.held("RopeToy"), a = d.rope === "drag" ? V(p.nose.x + p.fwd.x * (.35 + Math.sin(t * 4) * .15), .1, p.nose.z + p.fwd.z * .4) : p.mouth.clone(); if (d.rope === "drag") { line("string", a.clone().addScaledVector(p.fwd, .4), grip, .1, .018, "#f4efe4"); o.position.copy(a); o.rotation.set(0, -PI / 2 + this.dogG.rotation.y, 0); o.scale.setScalar(1); }
      else { const v = grip.clone().sub(a); o.position.copy(a).addScaledVector(v, .5); o.quaternion.setFromUnitVectors(X, v.clone().normalize()); o.scale.set(Math.max(.8, v.length() / .72), 1, 1); } }
    for (const n in this.lines || {}) this.lines[n].visible = this.lines[n].userData.on;
  }
  /* strelice: put ruke (mamac) i put psa po podu */
  arrows(d, p) {
    const mat = c => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .95, toneMapped: false}), mk = (pts, c, r, floor) => {
      const cv = new THREE.CatmullRomCurve3(pts), L = cv.getLength(); if (L < .35) return; const g = new THREE.TubeGeometry(cv, 40, r, 8), m = new THREE.Mesh(g, mat(c)), head = new THREE.Mesh(new THREE.ConeGeometry(r * 3.2, r * 6.5, 16), m.material); if (floor) m.scale.y = head.scale.z = .35; if (floor) m.position.y = .03;
      const N = g.index.count; m.userData.tick = t => { const u = this.reduce ? 1 : clamp(((t - .8) % 2.6) / 1.1, .02, 1); g.setDrawRange(0, Math.floor(N * u / 48) * 48); const q = cv.getPoint(u), v = cv.getTangent(Math.min(u, .999)); head.position.copy(q); if (floor) head.position.y = .06; head.quaternion.setFromUnitVectors(UP, v); }; m.userData.tick(this.t); this.fx.add(m, head); };
    const cam = V(-1, 0, .2).multiplyScalar(.35);
    if (d.arrow) return mk(d.arrow.map(q => V(...q)), d.bad ? RED : CORAL, .045);
    if (d.g === "lure" && !d.mark && this.prevLure && this.prevAnchor && this.lastHand && this.prevAnchor.distanceTo(this.lastHand) > .3) { const a = this.prevAnchor.clone().add(cam), b = this.lastHand.clone().add(cam), m = a.clone().lerp(b, .5).addScaledVector(p.fwd, .16); [a, m, b].forEach(q => { q.y = Math.max(q.y, .3); }); mk([a, m, b], CORAL, .045); }
    if (d.move && d.move.pts && !d.move.loop && !d.move.hide) mk(d.move.pts.map(q => V(q[0], .05, q[1])), "#ffffff", .05, true);
  }
  /* kamera: obuhvati psa, osobu i rekvizite; krupnije kad je važna ruka */
  frame(d, p, s, dt) {
    const pts = [], add = (x, y, z) => pts.push(V(x, y, z)), D = this.dogG.position; const f = p.fwd;
    if (!d.move || !d.move.wide) add(D.x - f.x * 1.25, .05, D.z - f.z * 1.25); add(p.top.x, p.top.y + .25, p.top.z); add(p.nose.x, 0, p.nose.z);
    if (this.pr && this.pr.root.visible) { const h = this.pr.b.Head.getWorldPosition(V()); add(h.x, h.y + .78, h.z); add(s.x + .5, 0, s.z + .45); add(s.x + .5, 0, s.z - .4); }
    else add(p.nose.x, 3.1, p.nose.z + .8); (d.fit || []).forEach(q => add(...q)); if (d.close) { const c = this.closeAt(d, p), r = d.close[1] * (d.pup ? .7 : 1) * .62; pts.length = 0; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) add(c.x + x * r * .4, c.y + y * r, c.z + z * r); } const box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(V());
    const yaw = (d.camYaw ?? (d.stand === "side" ? -64 : -92)) + this.yaw, pit = clamp((d.camPitch ?? (d.stand === "side" ? 16 : 11)) + this.pitch, 3, 55), dir = V(Math.sin(yaw * PI / 180) * Math.cos(pit * PI / 180), Math.sin(pit * PI / 180), Math.cos(yaw * PI / 180) * Math.cos(pit * PI / 180));
    const rt = UP.clone().cross(dir).normalize(), up = dir.clone().cross(rt), th = Math.tan(this.cam.fov * PI / 360), asp = this.cam.aspect; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, near = 0; for (const q of pts) { const v = q.clone().sub(c), a = v.dot(rt), b = v.dot(up); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); near = Math.max(near, v.dot(dir)); }
    const pad = this.o.pad ?? 1.1, dist = Math.max((x1 - x0) / 2 / asp, (y1 - y0) / 2) * pad / th + near * .6, tg = c.clone().addScaledVector(rt, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2 + (y1 - y0) * (d.say ? .05 : 0)), S = this.camS;
    const want = {t: tg, d: dist / this.zoom, dir}; if (!S || this.reduce) this.camS = want; else { const m = Math.min(1, dt * 3.2); S.t.lerp(tg, m); S.d = mixN(S.d, want.d, m); S.dir.lerp(dir, Math.min(1, dt * 9)).normalize(); }
    this.cam.position.copy(this.camS.t).addScaledVector(this.camS.dir, this.camS.d); this.cam.lookAt(this.camS.t); this.sun.target.position.set(0, 0, c.z); this.sun.position.set(-4.5, 8.5, c.z + 1.2); this.cam.updateMatrixWorld(true);
  }
  closeAt(d, p) { const c = this.C && this.C.base, k = d.close[0]; return k === "mid" ? V(0, 1.32, .16) : k === "muzzle" ? p.mouth.clone().lerp(p.head, .25) : k === "eye" || k === "ear" ? p.head.clone().lerp(p.nose, .3).add(V(0, k === "ear" ? .14 : 0, 0)) : k === "paw" ? p.paw.clone().addScaledVector(p.fwd, .12) : (c || p.neck).clone().add(V(0, k === "body" ? .5 : 0, 0)); }
  render() { this.renderer.render(this.scene, this.cam); }
  size(w, h, pr) { this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  resize() { const r = this.host.getBoundingClientRect(); if (!r.width || !r.height) return; const pr = Math.min(window.devicePixelRatio || 1, 2); this.size(r.width, r.height, pr); this.over.width = r.width * pr; this.over.height = r.height * pr; this.camS = null; this.kick(); }
  proj(v) { const q = v.clone().project(this.cam); return [(q.x + 1) / 2, (1 - q.y) / 2]; }
  /* oblačić, oznaka „ovako / ovako ne” i natpisi što je što; isti crtež za prikaz, sličicu i video */
  paint(c, w, h, o = {}) {
    const d = this.cur; if (!d || !this.p) return; const u = Math.min(w / 360, h / 240), F = n => `900 ${n * u}px Nunito, 'Segoe UI', sans-serif`, taken = [];
    const rr = (x, y, a, b, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, a, b, r) : c.rect(x, y, a, b); };
    c.lineJoin = "round";
    if (d.bad || d.good) { const x = 22 * u, y = 22 * u; c.fillStyle = d.bad ? RED : OKG; c.beginPath(); c.arc(x, y, 14 * u, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 3.4 * u; c.lineCap = "round"; c.beginPath(); if (d.bad) { c.moveTo(x - 5 * u, y - 5 * u); c.lineTo(x + 5 * u, y + 5 * u); c.moveTo(x + 5 * u, y - 5 * u); c.lineTo(x - 5 * u, y + 5 * u); } else { c.moveTo(x - 6 * u, y); c.lineTo(x - 1.5 * u, y + 5 * u); c.lineTo(x + 6.5 * u, y - 5 * u); } c.stroke(); if (!o.thumb) { c.font = F(14); const tx = LABEL(d.bad ? "bad" : "good"), tw = c.measureText(tx).width; c.fillStyle = "rgba(255,255,255,.94)"; rr(x + 18 * u, y - 13 * u, tw + 16 * u, 26 * u, 13 * u); c.fill(); c.fillStyle = d.bad ? RED : OKG; c.textBaseline = "middle"; c.textAlign = "left"; c.fillText(tx, x + 26 * u, y + 1 * u); } taken.push([0, 0, 130 * u, 40 * u]); }
    /* raspoloženje psa: zeleno miran, žuto napet, crveno strah */
    if (d.mood != null) { const k = ["calm", "tense", "scared"][d.mood], col = [OKG, "#d98a12", RED][d.mood], r = 5 * u, x = 10 * u, y = h - 34 * u; c.font = F(o.thumb ? 15 : 13); const tx = LABEL(k), tw = c.measureText(tx).width + 12 * u, bw = tw + 58 * u; c.fillStyle = "rgba(255,255,255,.94)"; rr(x, y, bw, 25 * u, 12.5 * u); c.fill(); [OKG, "#f0a63c", RED].forEach((q, i) => { c.globalAlpha = i <= d.mood ? 1 : .18; c.fillStyle = q; c.beginPath(); c.arc(x + (13 + i * 14) * u, y + 12.5 * u, i === d.mood ? r * 1.15 : r * .85, 0, 7); c.fill(); }); c.globalAlpha = 1; c.fillStyle = col === "#d98a12" ? "#8a5300" : col; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(tx, x + 52 * u, y + 13.5 * u); taken.push([x, y, bw, 25 * u]); }
    if (d.say) {
      const from = d.sayAt === "dog" ? this.p.head : d.sayAt ? V(...d.sayAt) : null, vis = !from && this.pr.root.visible, hd = from ? this.proj(from) : vis ? this.proj(this.pr.b.Head.getWorldPosition(V()).add(V(0, .3, 0))) : [.8, .3], fs = o.thumb ? 21 : 17; c.font = F(fs); const tw = c.measureText(d.say).width, bw = Math.max(tw + 26 * u, 46 * u), bh = (fs + 15) * u, pop = this.reduce ? 1 : clamp(.75 + this.t, .75, 1);
      /* oblačić stoji pokraj glave, a vrh repa staje na rubu kose, nikad preko lica */
      const hr = vis ? Math.abs(hd[1] - this.proj(this.pr.b.Head.getWorldPosition(V()).add(V(0, .72, 0)))[1]) * h : (d.sayAt === "dog" ? 34 : 12) * u, hx = hd[0] * w, hy = hd[1] * h, tail = 13 * u; let x = hx - hr - tail - bw, y = hy - hr * .9 - bh * .55, side = 1;
      const dh = this.proj(this.p.head.clone().lerp(this.p.nose, .4)), da = 26 * u, onDog = !from && x < dh[0] * w + da && x + bw > dh[0] * w - da && y < dh[1] * h + da && y + bh > dh[1] * h - da;   // ni preko glave psa
      if (x < 5 * u || onDog) { side = -1; x = hx + hr + tail; if (x + bw > w - 5 * u) { side = 0; x = clamp(hx - bw / 2, 5 * u, w - bw - 5 * u); y = hy - hr - tail - bh; } } if ((d.bad || d.good) && x < 135 * u) y = Math.max(y, 44 * u); y = clamp(y, 5 * u, h - bh);
      const tx = side > 0 ? x + bw : side < 0 ? x : x + bw / 2, ty = y + bh * (side ? .5 : 1); c.save(); c.translate(tx, ty); c.scale(pop, pop); c.translate(-tx, -ty); c.fillStyle = d.mark ? "#ffb2a3" : "#fff"; c.strokeStyle = INK; c.lineWidth = 2.4 * u;
      const r = bh / 2, dn = 5 * u; c.beginPath();   // jedan obris: zaobljeni pravokutnik s repom
      c.moveTo(x + r, y); c.lineTo(x + bw - r, y); if (side > 0) { c.arc(x + bw - r, y + r, r, -Math.PI / 2, -.12); c.lineTo(x + bw + tail, y + r + dn); c.arc(x + bw - r, y + r, r, .62, Math.PI / 2); } else c.arc(x + bw - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      if (!side) { const a = clamp(hx, x + r + 8 * u, x + bw - r - 8 * u); c.lineTo(a + 8 * u, y + bh); c.lineTo(a, y + bh + tail); c.lineTo(a - 8 * u, y + bh); }
      c.lineTo(x + r, y + bh); if (side < 0) { c.arc(x + r, y + r, r, Math.PI / 2, Math.PI - .62); c.lineTo(x - tail, y + r + dn); c.arc(x + r, y + r, r, Math.PI + .12, Math.PI * 1.5); } else c.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(d.say, x + bw / 2, y + bh / 2 + 1.5 * u); c.restore(); taken.push([x - (side < 0 ? tail : 0), y, bw + tail, bh + (side ? 0 : tail)]);
    }
    if (o.thumb || !this.labels || !(this.t > .7 || this.reduce)) return;
    c.font = F(12.5); c.textBaseline = "middle"; c.textAlign = "left";
    /* natpisi ne prekrivaju glavu psa, glavu osobe ni šake */
    for (const [v, r] of [...(this.pr.root.visible && this.pr.grip ? ["L", "R"].flatMap(s => { const e = this.pr.b["ForeArm" + s].getWorldPosition(V()); return [[this.pr.grip[s], .2], [e.lerp(this.pr.grip[s], .45), .16]]; }) : []), [this.p.head.clone().lerp(this.p.nose, .5), .42], ...(this.pr.root.visible ? [[this.pr.b.Head.getWorldPosition(V()).add(V(0, .28, 0)), .32]] : [])]) { const q = this.proj(v), e = this.proj(v.clone().add(V(0, r, 0))), a = Math.abs(q[1] - e[1]) * h; taken.push([q[0] * w - a, q[1] * h - a, a * 2, a * 2]); }
    for (const [key, v] of this.marks(d)) { const q = this.proj(v), x = q[0] * w, y = q[1] * h; if (x < 0 || x > w || y < 0 || y > h) continue; const tx = LABEL(key), tw = c.measureText(tx).width + 16 * u, th = 23 * u; let best = null;
      for (const [ox, oy] of [[-tw - 20, -34], [20, -34], [-tw - 26, 22], [20, 26], [-tw / 2, -58], [-tw / 2, 42], [-tw - 40, -70], [30, -70], [-tw / 2, -92], [-tw - 30, 52], [24, 56], [-tw / 2, 74]]) { const bx = clamp(x + ox * (ox < -30 ? 1 : u), 4 * u, w - tw - 4 * u), by = clamp(y + oy * u, 4 * u, h - th - 4 * u); if (taken.some(r => bx < r[0] + r[2] + 5 * u && bx + tw > r[0] - 5 * u && by < r[1] + r[3] + 4 * u && by + th > r[1] - 4 * u)) continue; best = [bx, by]; break; }
      if (!best) continue; const [bx, by] = best; taken.push([bx, by, tw, th], [x - 6 * u, y - 6 * u, 12 * u, 12 * u]); c.strokeStyle = "#fff"; c.lineWidth = 4 * u; const ex = clamp(x, bx + 8 * u, bx + tw - 8 * u), ey = y > by + th / 2 ? by + th : by; c.beginPath(); c.moveTo(ex, ey); c.lineTo(x, y); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(ex, ey); c.lineTo(x, y); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x, y, 3 * u, 0, 7); c.fill(); rr(bx, by, tw, th, 8 * u); c.fill(); c.fillStyle = "#fff"; c.fillText(tx, bx + 8 * u, by + th / 2 + 1 * u); }
  }
  marks(d) {
    const m = [], g = this.lastHand, P = this.pr; if (d.mk) d.mk.forEach(([k, v]) => m.push([k, v === "hand" ? g || V() : v === "dog" ? this.p.body : v === "neck" ? this.p.neck : v === "back" ? this.rig.bones.Torso2.getWorldPosition(V()) : V(...v)]));
    const gr = P.root.visible && P.grip ? P.grip[d.stand === "side" ? "R" : "L"] : null;
    if (gr) { if ((d.g === "lure" || (d.g === "feed" && d.treat === "feed" && this.t < 1.5))) m.push(["treat", gr.clone().add(V(0, .12, 0))]); else if (d.g === "palm") m.push(["palm", gr.clone().add(V(0, .1, 0))]); else if (d.g === "fist" && !d.tool) m.push(["fist", gr]); else if (d.g === "cup" && !d.ball && (!d.care || d.at === "chin")) m.push(["cup", gr]); if (d.tool) m.push([d.tool, gr]); }
    if (this.C && !d.tool && d.at !== "chin") m.push(["@" + d.at, this.C.p.clone()]);
    if (d.off === "Clicker" && P.root.visible && P.grip) m.push(["Clicker", P.grip[d.stand === "side" ? "L" : "R"]]);
    if (d.leash && gr) m.push([d.leash === "taut" ? "taut" : d.leash === "long" ? "long" : "loose", this.p.neck.clone().add(V(0, .12, 0)).lerp(gr, .5).add(V(0, d.leash === "taut" ? 0 : d.leash === "long" ? -.9 : -.2, 0))]);
    this.set.forEach(o => { const p = o.userData.p; if (p.k !== 0 && !m.some(q => q[0] === (p.k || p.n))) m.push([p.k || p.n, o.localToWorld(V(...(p.kp || [0, .3, 0])))]); });
    if (d.bell) m.push(["Bell", V(...d.bell)]); if (d.dog2 && this.dog2) m.push(["dog2", this.dog2.g.position.clone().add(V(0, 1.6, 0))]);
    /* loptica, frizbi, igračka ili poslastica na podu; ako nema ničega, torbica, da „Što je što” uvijek nešto pokaže */
    if (!m.length) for (const [n, k] of [["Ball", "Ball"], ["Frisbee", "Frisbee"], ["RopeToy", "RopeToy"], ["Treat#0", "treat"], ["Treat", "treat"]]) if (this.pool[n] && this.pool[n].visible) { m.push([k, this.pool[n].position.clone()]); break; }
    if (!m.length && P.root.visible && d.person !== "guest" && d.mood == null) m.push(["pouch", P.b.Hips.localToWorld(P.pouch.clone())]);
    return m.slice(0, 3);
  }
  /* --- petlja i ručno okretanje --- */
  kick() { if (this.o.offscreen || this.dead) return; if (this.reduce) { if (this.cur && this.rig) { this.settle(); this.draw(); } } else this.loop(); }
  loop() { if (this.raf || this.dead || this.reduce || this.o.offscreen) return; let last = performance.now(); const f = now => { this.raf = 0; if (this.dead) return; if (!this.host.isConnected) return this.stop(); if (!this.visible || document.hidden) return; if (now - last > 30) { const dt = Math.min(.06, (now - last) / 1000) * this.speed; last = now; if (this.cur && this.rig) { this.update(dt); this.draw(); } } this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  draw() { this.render(); const c = this.over.getContext("2d"); c.clearRect(0, 0, this.over.width, this.over.height); this.paint(c, this.over.width, this.over.height); }
  settle(T = 2.6) { const r = this.reduce; this.reduce = true; this.from = null; this.camS = null; this.gy = this.gx = undefined; this.pose = null; this.lookQ && this.lookQ.forEach(([b, q]) => b.quaternion.multiply(q.clone().invert())); this.lookQ = null; this.rig.clear(); const d = this.cur; this.t = 0; const st = d.settle ?? (d.move ? Math.max(.5, (d.move.wait ?? .35) + (d.move.dur || 1.9) * .62) : d.treat === "feed" ? 1.3 : d.treat === "toss" ? .85 : d.ball === "thrown" ? .75 : T); this.update(.01); this.update(st - .02); this.update(.01); this.camS = null; this.update(.001); this.reduce = r; }
  setLabels(on) { this.labels = on; if (this.reduce) this.kick(); } setSpeed(s) { this.speed = s; } setWho(i) { if (this.person) { this.person.style(PEOPLE[i % PEOPLE.length]); this.kick(); } }
  drag() {
    const el = this.host; let p = null; el.style.touchAction = "pan-y";
    el.addEventListener("pointerdown", e => { p = [e.clientX, e.clientY, this.yaw, this.pitch]; try { el.setPointerCapture(e.pointerId); } catch (x) {} }); el.addEventListener("pointermove", e => { if (!p) return; this.yaw = clamp(p[2] - (e.clientX - p[0]) * .35, -42, 62); this.pitch = clamp(p[3] + (e.clientY - p[1]) * .2, -6, 34); if (this.reduce) this.kick(); });
    const end = () => p = null; el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("dblclick", () => { this.yaw = this.pitch = 0; this.zoom = 1; if (this.reduce) this.kick(); });
  }
  /* mirna slika koraka */
  async still(i, w, h, o = {}) {
    this.size(w, h, 1); if (i > 0 && this.steps[i].g === "lure" && this.steps[i - 1].g === "lure") { this.show(i - 1); this.settle(); } else this.cur = null; this.show(i); if (this.cur.dog2 && !this.dog2) await this.loadDog2(); if (this.cur.dog2) this.dog2.g.visible = true; this.settle(); this.render();
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(this.renderer.domElement, 0, 0, w, h); this.paint(g, w, h, o); return c;
  }
  /* karta tijela: slika psa bez osobe i mjesta točaka (0–1) na slici */
  async bodyMap(w, h, keys) { const c = await this.still(0, w, h, {thumb: true}), d = this.cur, D = this.dogG, pts = {}; d.at = keys[0]; this.care(d, this.pts(), 0); this.coat.update(); for (const k of keys) pts[k] = this.proj(this.coat.at(this.coat.find(k, -1), D.quaternion).p); return {c, pts}; }
  drawTo(ctx, x, y, w, h, dt) { this.update(dt); this.render(); ctx.drawImage(this.renderer.domElement, x, y, w, h); ctx.save(); ctx.translate(x, y); this.paint(ctx, w, h); ctx.restore(); }
  stop() { if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.ro && this.ro.disconnect(); this.io && this.io.disconnect(); LIVE.delete(this); try { this.renderer.dispose(); this.renderer.forceContextLoss(); } catch (e) {} }
}
const other = (st, pr) => pr === st.guest ? st.person : st.guest;
const pointFrom = (sh, t) => sh.clone().addScaledVector(t.clone().sub(sh).normalize(), 1.45);
export const stopStages = () => LIVE.forEach(s => { if (!s.o.offscreen && !s.host.isConnected) s.stop(); });

if (typeof window !== "undefined") window.stopStages = stopStages;

/* ---------- slike koraka (kartice i slikovnica): jedan skriveni prikazivač i red čekanja ---------- */
let shot = null, queue = Promise.resolve(); const shots = new Map();
const maps = new Map();
export function bodyMap(look, keys, w = 720, h = 470) {
  const key = JSON.stringify([look, w, h]); if (maps.has(key)) return maps.get(key);
  const skill = {id: "hmapa", name: "", pose: "stand", prop: ""}, frames = [["stand", "", "none", "", ""]];
  const p = queue = queue.then(async () => { if (!shot) { shot = new Stage3D(null, {skill, frames, look, offscreen: true, still: true}); await shot.ready; } else await shot.load(skill, frames, look); const m = await shot.bodyMap(w, h, keys); return {src: m.c.toDataURL("image/webp", .9), pts: m.pts}; }).catch(e => { console.warn("karta tijela", e); maps.delete(key); return null; });
  maps.set(key, p); return p;
}
export function stepShot(skill, frames, look, i, w = 360, h = 240, thumb = true, who = 0) {
  const key = JSON.stringify([skill.id, i, w, h, thumb, who, look]); if (shots.has(key)) return shots.get(key);
  const p = queue = queue.then(async () => {
    if (!shot) { shot = new Stage3D(null, {skill, frames, look, offscreen: true, still: true, who}); await shot.ready; } else await shot.load(skill, frames, look);
    shot.person.style(PEOPLE[who % PEOPLE.length]);
    const c = await shot.still(i, w * 1.5, h * 1.5, {thumb}); await new Promise(r => setTimeout(r)); return c.toDataURL("image/webp", .86);
  }).catch(e => { console.warn("sličica vježbe", skill.id, e); return null; });
  shots.set(key, p); while (shots.size > 420) shots.delete(shots.keys().next().value); return p;
}
