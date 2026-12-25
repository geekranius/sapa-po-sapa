/* 3D pas (Three.js + CC0 modeli Quaternius): prave animacije (mirovanje, hod, trk, njuškanje),
   vlastite poze izračunate inverznom kinematikom (sjedi, leži, šapa, poziv na igru) pretvorene u isječke,
   pa se svi prijelazi glatko stapaju. Boje i uzorci sjenčačem, uši i proporcije kostima, dodaci.
   API: new Dog3D(host, {look, pose, prop}) · setPose · setLook · stop · snapshot · pts (točke na zaslonu 240×156) */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as skClone } from "three/addons/utils/SkeletonUtils.js";

const W0 = 240, H0 = 156;
const MODELS = {shiba: "/models/shiba.glb", husky: "/models/husky.glb"};
const cache = {};
export const loadModel = k => cache[k] ||= new GLTFLoader().loadAsync(MODELS[k]).then(g => {
  g.animations.forEach(c => { c.tracks = c.tracks.filter(t => !t.name.endsWith(".scale")); });
  g.scene.traverse(o => { if (o.isMesh) o.geometry = soften(o.geometry); });
  return g;
});
/* mekani izgled: model dolazi s oštrim plohama (svaki trokut svoje normale); spoji vrhove na istom mjestu
   i izračunaj glatke normale, pa pas izgleda zaobljeno kao u današnjim igrama, a ne kao kockasti low-poly */
function soften(geo) {
  const g = geo.clone(), P = g.attributes.position, n = P.count, idx = g.index, acc = new Map(), key = new Array(n);
  for (let i = 0; i < n; i++) key[i] = Math.round(P.getX(i) * 1e4) + "," + Math.round(P.getY(i) * 1e4) + "," + Math.round(P.getZ(i) * 1e4);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tri = idx ? idx.count : n;
  for (let t = 0; t < tri; t += 3) {
    const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
    const f = c.sub(b).cross(a.sub(b));   // težina po površini trokuta
    for (const i of [i0, i1, i2]) { const v = acc.get(key[i]); if (v) v.add(f); else acc.set(key[i], f.clone()); }
  }
  const N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = acc.get(key[i]); if (!v) continue; const l = v.length() || 1; N[i * 3] = v.x / l; N[i * 3 + 1] = v.y / l; N[i * 3 + 2] = v.z / l; }
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); return g;
}
export const hasWebGL = (() => { let r = null; return () => { if (r !== null) return r; try { const c = document.createElement("canvas"); r = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { r = false; } return r; }; })();

/* ---------- izgled ---------- */
const NORDIC = new Set(["fluffy", "giant"]);
export function modelFor(L) {
  if (L.model) return L.model;
  if (NORDIC.has(L.build) || (L.build === "athletic" && L.coat === "fluffy")) return "husky";
  return "shiba";
}
const PROP = {   // skaliranje cijelog modela (širina x, visina y, duljina z), glava, uši, rep
  toy:      {x: .92, y: .86, z: .86, head: 1.28, ear: 1.1},
  slim:     {x: .8,  y: 1.14, z: 1.06, head: .9, ear: 1},
  athletic: {x: .95, y: 1.04, z: 1.02, head: 1, ear: 1},
  medium:   {x: 1.05, y: 1, z: 1, head: 1.05, ear: 1},
  stocky:   {x: 1.3, y: .8, z: .9, head: 1.22, ear: .9},
  long:     {x: 1.05, y: .64, z: 1.3, head: 1.12, ear: 1},
  giant:    {x: 1.18, y: 1.1, z: 1.08, head: 1.08, ear: 1},
  fluffy:   {x: 1.15, y: .98, z: .95, head: 1.1, ear: .95}
};
const CUTE = {head: 1.17};
const hx = c => new THREE.Color(c || "#b07a45");
const lighten = (c, k) => hx(c).lerp(new THREE.Color("#ffffff"), k);

/* ---------- mekani crtani izgled: rubno svjetlo (obris svjetla oko tijela) i blago „toon” sjenčanje ---------- */
export function stylize(m) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => "";
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", `
      { vec3 V = normalize(vViewPosition); float nv = clamp(dot(normal, V), 0., 1.);
        float rim = smoothstep(.55, 1., 1. - nv);
        float lum = dot(outgoingLight, vec3(.299, .587, .114));
        vec3 toon = outgoingLight * mix(.86, 1.12, smoothstep(.18, .32, lum));
        outgoingLight = mix(outgoingLight, toon, .55) + diffuseColor.rgb * rim * .38 + rim * .07; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "soft" + key();
  return m;
}
const OUTLINE = new Map();
export function outlineMat(color) {
  const k = color.getHexString(); if (OUTLINE.has(k)) return OUTLINE.get(k);
  const m = new THREE.MeshBasicMaterial({color, side: THREE.BackSide});
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <skinning_vertex>", "#include <skinning_vertex>\n transformed += normalize(objectNormal) * .018;")
    .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>"); };
  m.customProgramCacheKey = () => "outline"; OUTLINE.set(k, m); return m;
}

/* ---------- sjenčač uzoraka (u koordinatama modela prije animacije, pa uzorak „stoji” na tijelu) ---------- */
function patternMaterial(base, L, geo, rb) {
  const p = new Set(String(L.pattern || "solid").split("+"));
  const flags = ["saddle", "spots", "merle", "brindle", "mask", "pied", "sable", "ticked"].map(k => p.has(k) ? 1 : 0);
  if (!flags.some(Boolean)) return base;
  const m = base.clone();
  m.onBeforeCompile = sh => {
    geo.computeBoundingBox(); const gb = geo.boundingBox;
    sh.uniforms.uGMin = {value: gb.min}; sh.uniforms.uGMax = {value: gb.max}; sh.uniforms.uWMin = {value: rb.min}; sh.uniforms.uWMax = {value: rb.max};
    sh.uniforms.uC2 = {value: hx(L.c2)}; sh.uniforms.uF1 = {value: new THREE.Vector4(...flags.slice(0, 4))}; sh.uniforms.uF2 = {value: new THREE.Vector4(...flags.slice(4, 8))};
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; uniform vec3 uGMin; uniform vec3 uGMax; uniform vec3 uWMin; uniform vec3 uWMax;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = mix(uWMin, uWMax, (position - uGMin) / max(uGMax - uGMin, vec3(1e-5)));");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vOP; uniform vec3 uC2; uniform vec4 uF1; uniform vec4 uF2;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float nz(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
      float cell(vec3 x, float r){ vec3 i = floor(x), f = fract(x); float d = 9.;
        for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++) for(int c=-1;c<=1;c++){ vec3 g = vec3(a,b,c); vec3 o = vec3(h3(i+g), h3(i+g+11.), h3(i+g+23.)); d = min(d, length(g + o - f)); }
        return 1. - smoothstep(r - .06, r + .06, d); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 q = vOP; float k = 0.;
        if (uF1.x > .5) k = max(k, smoothstep(1.62, 1.82, q.y) * (1. - smoothstep(1.05, 1.3, q.z)) * smoothstep(-1.5, -1.2, q.z));
        if (uF1.y > .5) k = max(k, cell(q * 4.2, .22));
        if (uF1.z > .5) k = max(k, .85 * smoothstep(.62, .72, nz(q * 3.2)));
        if (uF1.w > .5) k = max(k, .55 * smoothstep(.25, .9, sin(q.z * 26. + nz(q * 4.) * 6.)) * step(.9, q.y));
        if (uF2.x > .5) k = max(k, smoothstep(2.05, 2.25, q.z) * smoothstep(2.2, 2.4, q.y));
        if (uF2.y > .5) k = max(k, smoothstep(.55, .6, nz(q * 1.4 + 3.)));
        if (uF2.z > .5) k = max(k, .5 * smoothstep(1.5, 2.2, q.y));
        if (uF2.w > .5) k = max(k, cell(q * 9., .14));
        diffuseColor.rgb = mix(diffuseColor.rgb, uC2, clamp(k, 0., 1.)); }`);
  };
  m.customProgramCacheKey = () => "pat" + flags.join("");
  return m;
}

/* ---------- inverzna kinematika u ravnini noge (y gore, z naprijed) ---------- */
function solve2(a, b, J, T, bendForward) {
  const dz = T.z - J.z, dy = T.y - J.y, d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(dz, dy)));
  const base = Math.atan2(dy, dz), A = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const ang = base + (bendForward ? A : -A);
  return new THREE.Vector3(J.x, J.y + a * Math.sin(ang), J.z + a * Math.cos(ang));
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export function aimBone(bone, worldTarget) {   // okreni kost tako da joj os Y gleda prema točki (u svijetu)
  bone.updateMatrixWorld(true);
  const p = bone.getWorldPosition(new THREE.Vector3()), wq = bone.getWorldQuaternion(new THREE.Quaternion());
  const cur = Y.clone().applyQuaternion(wq), want = worldTarget.clone().sub(p).normalize();
  const nq = new THREE.Quaternion().setFromUnitVectors(cur, want).multiply(wq);
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(nq)); bone.updateMatrixWorld(true);
}
function rotLocal(bone, axis, deg) { bone.quaternion.multiply(_q.setFromAxisAngle(axis, deg * Math.PI / 180)); bone.updateMatrixWorld(true); }
export function rotWorld(bone, axis, deg) {   // okretanje oko osi zadane u svijetu
  const wq = bone.getWorldQuaternion(new THREE.Quaternion()), r = new THREE.Quaternion().setFromAxisAngle(axis, deg * Math.PI / 180);
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  bone.quaternion.copy(pq.multiply(r.multiply(wq))); bone.updateMatrixWorld(true);
}

/* ---------- instanca psa ---------- */
const X = new THREE.Vector3(1, 0, 0);
export class Rig {
  constructor(gltf, L) {
    this.L = L; this.root = skClone(gltf.scene); this.bones = {};
    this.root.traverse(o => { if (o.isBone) this.bones[o.name.replace(/\./g, "")] = o; if (o.isMesh) { o.frustumCulled = false; } });
    this.rest = {}; for (const [k, b] of Object.entries(this.bones)) this.rest[k] = {q: b.quaternion.clone(), p: b.position.clone()};
    this.root.updateMatrixWorld(true); this.restBox = new THREE.Box3().setFromObject(this.root);
    this.mixer = new THREE.AnimationMixer(this.root); this.findTip(); this.clips = {};
    gltf.animations.forEach(c => this.clips[c.name] = c);
    this.applyLook(L);
  }
  /* vrh njuške, usta i tjeme u koordinatama kosti glave: najisturenija točka mreže u početnoj pozi */
  findTip() {
    const h = this.bones.Head, v = new THREE.Vector3(), best = new THREE.Vector3(0, 0, -1e9), hp = h.getWorldPosition(new THREE.Vector3());
    this.root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (v.z > best.z) best.copy(v); } });
    const L = p => h.worldToLocal(p); this.tip = {nose: L(best.clone()), mouth: L(new THREE.Vector3(0, best.y - .16, best.z - .1)), top: L(new THREE.Vector3(0, hp.y + .55, hp.z))};
  }
  applyLook(L) {
    this.L = L; const pr = PROP[L.build] || PROP.medium, pat = new Set(String(L.pattern || "solid").split("+"));
    this.root.scale.set(pr.x, pr.y, pr.z);
    /* crtane proporcije: malo veća glava i kraće noge, kao u današnjim igrama (CUTE) */
    const B = this.bones; if (B.Head) B.Head.scale.setScalar(pr.head * CUTE.head);
    ["Ear1L", "Ear1R"].forEach(k => { if (B[k]) B[k].scale.setScalar(pr.ear * pr.head * (L.ears === "long" || L.ears === "feather" ? 1.35 : L.ears === "bat" ? 1.25 : L.ears === "rose" || L.ears === "button" ? .8 : 1)); });
    if (B.Tail1) B.Tail1.scale.setScalar(L.tail === "docked" ? .25 : L.tail === "bob" ? .4 : L.tail === "otter" ? 1.1 : 1);
    const light = pat.has("tux") || pat.has("husky") || pat.has("chest") ? hx(L.c3) : pat.has("tan") ? hx(L.c4) : lighten(L.c1, .22);
    this.root.traverse(o => { if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map(m0 => { const n = m0.name; let m = m0.clone(); m.name = n;
        if (/^(Main|Material)$/.test(n)) { m.color = hx(L.c1); m = patternMaterial(m, L, o.geometry, this.restBox); m.name = n; }
        else if (/Main_Light|Material\.001/.test(n)) m.color = light;
        else if (/^(Black|Nose|Material\.006)$/.test(n)) m.color = hx(L.nose || "#1b1b22");
        else if (/Pupil/.test(n)) m.color = hx(L.eye || "#5a3a1e");
        m.flatShading = false; m.roughness = .78; m.metalness = 0; return stylize(m); });
      if (o.material.length === 1) o.material = o.material[0]; });
    /* tanki tamni obris (obrnuta ljuska) kao u crtanim igrama; dijeli kostur s psom pa prati svaku kretnju */
    const ink = hx(L.c1).multiplyScalar(.32);
    if (!this.hulls) { this.hulls = [];
      this.root.traverse(o => { if (o.isSkinnedMesh && !o.userData.hull) { const h = new THREE.SkinnedMesh(o.geometry, outlineMat(ink)); h.userData.hull = true; h.frustumCulled = false; h.bind(o.skeleton, o.bindMatrix); o.parent.add(h); this.hulls.push(h); } }); }
    this.hulls.forEach(h => h.material = outlineMat(ink));
    this.accessories(L);
    this.buildPoses();
  }
  /* položaj ušiju i repa po vrsti: dodaje se nakon animacije u svakom kadru */
  earOffsets() {
    const e = this.L.ears, t = this.L.tail, o = {};
    const drop = e === "drop" || e === "long" || e === "feather";
    if (drop) { o.Ear1L = [[0, 0, 1], -115]; o.Ear1R = [[0, 0, 1], 115]; o.Ear2L = [[1, 0, 0], 25]; o.Ear2R = [[1, 0, 0], 25]; }
    else if (e === "half") { o.Ear3L = [[1, 0, 0], 70]; o.Ear3R = [[1, 0, 0], 70]; }
    else if (e === "button") { o.Ear1L = [[1, 0, 0], 40]; o.Ear1R = [[1, 0, 0], 40]; o.Ear2L = [[1, 0, 0], 70]; o.Ear2R = [[1, 0, 0], 70]; }
    else if (e === "rose") { o.Ear1L = [[0, 0, 1], -60]; o.Ear1R = [[0, 0, 1], 60]; o.Ear2L = [[1, 0, 0], -50]; o.Ear2R = [[1, 0, 0], -50]; }
    return Object.entries(o).map(([k, [ax, deg]]) => [this.bones[k], new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), deg * Math.PI / 180)]).filter(x => x[0]);
  }
  accessories(L) {
    (this.acc || []).forEach(o => o.parent && o.parent.remove(o)); this.acc = [];
    const A = L.acc || {}, B = this.bones, add = (bone, obj) => { if (bone) { bone.add(obj); this.acc.push(obj); } };
    const mat = c => new THREE.MeshStandardMaterial({color: c, roughness: .6});
    if (A.collar) { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(.24, .045, 8, 28), mat(A.collar)); t.rotation.x = Math.PI / 2; g.add(t);
      if (A.tag) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .02, 16), new THREE.MeshStandardMaterial({color: "#ffcf3f", metalness: .6, roughness: .3})); s.position.set(0, -.02, .28); s.rotation.x = Math.PI / 2; g.add(s); }
      g.position.set(0, .08, 0); add(B.Neck1, g); }
    if (A.bandana) { const c = new THREE.Mesh(new THREE.ConeGeometry(.26, .38, 3), mat(A.bandana)); c.rotation.set(Math.PI, 0, 0); c.position.set(0, .05, .22); c.scale.set(1, 1, .35); add(B.Neck1, c); }
    if (A.hat === "party") { const c = new THREE.Mesh(new THREE.ConeGeometry(.16, .42, 20), mat("#7aa7ff")); c.position.set(0, .45, -.05); c.rotation.x = -.25; add(B.Head, c);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), mat("#ff6b4a")); b.position.set(0, .66, -.1); add(B.Head, b); }
    if (A.hat === "beanie" || A.hat === "santa") { const c = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat("#e2504a")); c.position.set(0, .26, -.05); add(B.Head, c);
      const r = new THREE.Mesh(new THREE.TorusGeometry(.23, .05, 8, 24), mat("#f4efe4")); r.rotation.x = Math.PI / 2; r.position.set(0, .27, -.05); add(B.Head, r);
      const p = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), mat("#f4efe4")); p.position.set(0, .52, -.05); add(B.Head, p); }
    if (A.hat === "crown") { const c = new THREE.Mesh(new THREE.CylinderGeometry(.17, .15, .16, 6, 1, true), new THREE.MeshStandardMaterial({color: "#ffcf3f", metalness: .7, roughness: .3, side: THREE.DoubleSide})); c.position.set(0, .34, -.04); add(B.Head, c); }
    if (A.hat === "cap") { const c = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat("#2f6fd6")); c.position.set(0, .27, -.06); add(B.Head, c);
      const v = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .02, 20, 1, false, -Math.PI / 2, Math.PI), mat("#2f6fd6")); v.position.set(0, .28, .08); add(B.Head, v); }
    if (A.bow) { [-1, 1].forEach(s => { const c = new THREE.Mesh(new THREE.ConeGeometry(.07, .14, 12), mat(A.bow)); c.rotation.z = s * Math.PI / 2; c.position.set(s * .07, .32, -.12); add(B.Head, c); }); }
    if (A.glasses) { [-1, 1].forEach(s => { const r = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 6, 20), mat("#16213a")); r.position.set(s * .12, .08, .22); add(B.Head, r); }); }
  }
  /* --- vlastite poze --- */
  resetPose() { this.earOn = false; for (const [k, r] of Object.entries(this.rest)) { this.bones[k].quaternion.copy(r.q); this.bones[k].position.copy(r.p); } this.root.updateMatrixWorld(true); }
  wpos(k) { return this.bones[k].getWorldPosition(new THREE.Vector3()); }
  toRootLocal(v) { return this.root.worldToLocal(v.clone()); }
  placeFoot(ik, worldPos) { const b = this.bones[ik]; const lp = b.parent.worldToLocal(worldPos.clone()); b.position.copy(lp); b.updateMatrixWorld(true); }
  legFront(s, target) {   // rame → nadlaktica → podlaktica → stopalo
    const B = this.bones, up = B["FrontUpperLeg" + s], lo = B["FrontLowerLeg" + s], ik = "IKFrontLeg" + s;
    const J = up.getWorldPosition(new THREE.Vector3()), a = this.len.fa, b = this.len.fb;
    const K = solve2(a, b, J, target, false);
    aimBone(up, K); aimBone(lo, target); this.placeFoot(ik, target);
  }
  legBack(s, foot, hock) {   // kuk → bedro → potkoljenica → skočni zglob → stopalo
    const B = this.bones, th = B["BackLeg" + s], sh = B["BackUpperLeg" + s], mt = B["BackLowerLeg" + s];
    const J = th.getWorldPosition(new THREE.Vector3());
    const K = solve2(this.len.ba, this.len.bb, J, hock, true);
    aimBone(th, K); aimBone(sh, hock); aimBone(mt, foot); this.placeFoot("IKBackLeg" + s, foot);
  }
  measure() {
    this.resetPose(); const d = (a, b) => this.wpos(a).distanceTo(this.wpos(b));
    this.len = {fa: d("FrontUpperLegL", "FrontLowerLegL"), fb: d("FrontLowerLegL", "IKFrontLegL"), ba: d("BackLegL", "BackUpperLegL"), bb: d("BackUpperLegL", "BackLowerLegL"), bc: d("BackLowerLegL", "IKBackLegL")};
    this.footY = {f: this.wpos("IKFrontLegL").y, b: this.wpos("IKBackLegL").y};
  }
  makePose(kind) {
    this.resetPose(); const B = this.bones, S = this.root.scale;
    const G = new THREE.Vector3();
    const tilt = (deg, dy, dz) => { rotWorld(B.Body, X, deg); B.Body.position.y += dy / S.y; B.Body.position.z += dz / S.z; B.Body.updateMatrixWorld(true); };
    const fy = this.footY.f * S.y, by = this.footY.b * S.y;
    if (kind === "sit") {
      // tijelo se naginje dok rame ne dođe na doseg prednje noge, a stražnjica na tlo
      let best = null;
      for (let deg = -10; deg >= -58; deg -= 2) { this.resetPose(); rotWorld(B.Body, X, deg); const hip = this.wpos("BackLegL"), sho = this.wpos("FrontUpperLegL");
        const dy = (this.len.ba * .42 * S.y + by) - hip.y; const sh = sho.y + dy - fy, reach = (this.len.fa + this.len.fb) * .97 * S.y;
        if (!best || Math.abs(sh - reach) < Math.abs(best.err)) best = {deg, dy, err: sh - reach}; }
      this.resetPose(); tilt(best.deg, best.dy, 0);
      for (const s of ["L", "R"]) {
        const sho = this.wpos("FrontUpperLeg" + s), hip = this.wpos("BackLeg" + s);
        this.legFront(s, new THREE.Vector3(sho.x, fy, sho.z + .1 * S.z));
        /* pravo sjedenje: stražnje šape ispod tijela, skočni zglob na tlu, bedra malo prema van */
        const foot = new THREE.Vector3(hip.x * 1.2, by, hip.z + (this.len.bb * .78) * S.z), hock = foot.clone().add(new THREE.Vector3(hip.x * .08, .05, -this.len.bc * .95 * S.z));
        this.legBack(s, foot, hock);
      }
      rotWorld(B.Neck1, X, -best.deg * .55); rotWorld(B.Head, X, -best.deg * .25);
      if (B.Tail1) rotWorld(B.Tail1, X, 40);
    } else if (kind === "down") {
      const sho0 = this.wpos("FrontUpperLegL").y;
      tilt(0, -(sho0 - fy) * .78, 0);
      for (const s of ["L", "R"]) {
        const sho = this.wpos("FrontUpperLeg" + s), hip = this.wpos("BackLeg" + s);
        this.legFront(s, new THREE.Vector3(sho.x, fy, sho.z + (this.len.fa + this.len.fb) * .8 * S.z));
        const foot = new THREE.Vector3(hip.x * 1.05, by, hip.z + this.len.bb * 1.05 * S.z), hock = foot.clone().add(new THREE.Vector3(0, .04, -this.len.bc * S.z));
        this.legBack(s, foot, hock);
      }
      rotWorld(B.Neck1, X, -10);
      if (B.Tail1) rotWorld(B.Tail1, X, 30);
    } else if (kind === "bow") {
      tilt(20, -.32, 0);
      for (const s of ["L", "R"]) {
        const sho = this.wpos("FrontUpperLeg" + s); this.legFront(s, new THREE.Vector3(sho.x, fy, sho.z + (this.len.fa + this.len.fb) * .75 * S.z));
        const ikb = this.wpos("IKBackLeg" + s), lo = this.wpos("BackLowerLeg" + s); this.legBack(s, ikb, lo);
      }
      rotWorld(B.Neck1, X, -28); rotWorld(B.Head, X, -10);
      if (B.Tail1) rotWorld(B.Tail1, X, -20);
    } else if (kind === "paw") {
      this.makePose("sit");
      const sho = this.wpos("FrontUpperLegL"); this.legFront("L", new THREE.Vector3(sho.x + .05, sho.y - (this.len.fa + this.len.fb) * .35 * S.y, sho.z + (this.len.fa + this.len.fb) * .62 * S.z));
      rotWorld(this.bones.IKFrontLegL, X, -40); rotWorld(B.Head, X, 8);
      return;
    } else if (kind === "up") {   // prednje šape na povišenju
      tilt(-17, .16, -.05);
      for (const s of ["L", "R"]) {
        const sho = this.wpos("FrontUpperLeg" + s), ikb = this.wpos("IKBackLeg" + s), lo = this.wpos("BackLowerLeg" + s);
        this.legFront(s, new THREE.Vector3(sho.x, fy + .33, sho.z + .16 * S.z)); this.legBack(s, ikb, lo);
      }
      rotWorld(B.Neck1, X, 8);
    } else if (kind === "jump") {   // skače na osobu: stoji na stražnjim nogama, prednje šape u zraku
      const F = ["L", "R"].map(s => this.wpos("IKBackLeg" + s)), H = ["L", "R"].map(s => this.wpos("BackLowerLeg" + s)), h0 = this.wpos("BackLegL");
      tilt(-50, 0, 0); const h1 = this.wpos("BackLegL"); B.Body.position.y += (h0.y - h1.y) / S.y; B.Body.position.z += (h0.z + .12 - h1.z) / S.z; B.Body.updateMatrixWorld(true);
      ["L", "R"].forEach((s, i) => { this.legBack(s, F[i], H[i]); const sho = this.wpos("FrontUpperLeg" + s), l = this.len.fa + this.len.fb; this.legFront(s, new THREE.Vector3(sho.x, sho.y - l * (i ? .22 : .34) * S.y, sho.z + l * .72 * S.z)); });
      rotWorld(B.Neck1, X, 26); rotWorld(B.Head, X, 14); if (B.Tail1) rotWorld(B.Tail1, X, 30);
    } else if (kind === "sniff") {   // njuška tik iznad tla
      tilt(9, -.1, 0);
      for (const s of ["L", "R"]) { const sho = this.wpos("FrontUpperLeg" + s), ikb = this.wpos("IKBackLeg" + s), lo = this.wpos("BackLowerLeg" + s); this.legFront(s, new THREE.Vector3(sho.x, fy, sho.z + .12 * S.z)); this.legBack(s, ikb, lo); }
      rotWorld(B.Neck1, X, 62); rotWorld(B.Head, X, -8);
    } else if (kind === "fear" || kind === "hide") {   // strah: spušteno tijelo, spuštena glava, uši natrag, podvijen rep
      if (kind === "hide") { this.makePose("down"); rotWorld(B.Neck1, X, 40); rotWorld(B.Head, X, -8); if (B.Tail1) rotWorld(B.Tail1, X, -58); }
      else {
        const feet = ["L", "R"].map(s => [this.wpos("IKFrontLeg" + s), this.wpos("IKBackLeg" + s), this.wpos("BackLowerLeg" + s)]); tilt(-7, -(this.len.fa + this.len.fb) * .3 * S.y, -.06 * S.z);
        ["L", "R"].forEach((s, i) => { this.legFront(s, feet[i][0].add(new THREE.Vector3(0, 0, .06 * S.z))); this.legBack(s, feet[i][1], feet[i][2].add(new THREE.Vector3(0, -this.len.bc * .3 * S.y, -.04 * S.z))); });
        rotWorld(B.Neck1, X, 30); rotWorld(B.Head, X, -4); if (B.Tail1) rotWorld(B.Tail1, X, -72); if (B.Tail2) rotWorld(B.Tail2, X, -25);
      }
      for (const s of ["L", "R"]) if (B["Ear1" + s]) rotWorld(B["Ear1" + s], X, this.L.ears === "drop" || this.L.ears === "long" || this.L.ears === "feather" ? -14 : -52);
    } else if (kind === "side") {   // leži na boku: cijelo tijelo i šape okrenuti oko uzdužne osi
      const Z = new THREE.Vector3(0, 0, 1), piv = this.wpos("Body"), q = new THREE.Quaternion().setFromAxisAngle(Z, -80 * Math.PI / 180), drop = piv.y - .4 * S.x;
      const feet = Object.keys(B).filter(k => k.startsWith("IK")).map(k => [k, this.wpos(k).sub(piv).applyQuaternion(q).add(piv).add(new THREE.Vector3(0, -drop, 0)), B[k].getWorldQuaternion(new THREE.Quaternion()).premultiply(q)]);
      rotWorld(B.Body, Z, -80); B.Body.position.copy(B.Body.parent.worldToLocal(piv.clone().add(new THREE.Vector3(0, -drop, 0)))); B.Body.updateMatrixWorld(true);
      for (const [k, w, wq] of feet) { this.placeFoot(k, w); B[k].quaternion.copy(B[k].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); B[k].updateMatrixWorld(true); }
      if (B.Head) rotWorld(B.Head, Z, 14);
    }
  }
  snapshotClip(name, dur = 2.4) {   // trenutna poza → isječak s disanjem i mahanjem repom
    const tracks = [], t = [0, dur / 2, dur];
    for (const [k, b] of Object.entries(this.bones)) {
      const q = b.quaternion;
      if (/^Tail[12]$/.test(k)) { const ax = new THREE.Vector3(0, 0, 1), wag = /fear|hide/.test(name) ? .02 : .32, q1 = q.clone().multiply(_q.setFromAxisAngle(ax, wag)), q2 = q.clone().multiply(_q2.setFromAxisAngle(ax, -wag));
        tracks.push(new THREE.QuaternionKeyframeTrack(b.name + ".quaternion", [0, dur / 4, dur * 3 / 4, dur], [...q.toArray(), ...q1.toArray(), ...q2.toArray(), ...q.toArray()])); }
      else if (k === "Torso2") { const q1 = q.clone().multiply(_q.setFromAxisAngle(X, .025)); tracks.push(new THREE.QuaternionKeyframeTrack(b.name + ".quaternion", t, [...q.toArray(), ...q1.toArray(), ...q.toArray()])); }
      else tracks.push(new THREE.QuaternionKeyframeTrack(b.name + ".quaternion", [0], q.toArray()));
      if (k === "Body" || k.startsWith("IK")) tracks.push(new THREE.VectorKeyframeTrack(b.name + ".position", [0], b.position.toArray()));
    }
    return new THREE.AnimationClip(name, dur, tracks);
  }
  buildPoses() {
    this.root.updateMatrixWorld(true); this.measure();
    for (const k of ["sit", "down", "bow", "paw", "up", "jump", "side", "sniff", "fear", "hide"]) { this.makePose(k); this.clips["P_" + k] = this.snapshotClip("P_" + k); }
    this.resetPose(); this.mixer.stopAllAction(); this.actions = {}; this.cur = null;
    this.earQ = this.earOffsets(); this.earOn = false;
  }
  /* prekini sve animacije; prvo makni pomak ušiju, inače bi se u mirnoj pozi poništio dvaput pa bi viseće uši stršale */
  clear() { if (this.earOn) for (const [b, q] of this.earQ) b.quaternion.multiply(q.clone().invert()); this.earOn = false; this.mixer.stopAllAction(); this.actions = {}; this.cur = null; }
  action(name) { return this.actions[name] ||= this.mixer.clipAction(this.clips[name]); }
  play(pose, fade = .55) {
    const map = {stand: "Idle", walk: "Walk", run: "Gallop", sniff: "P_sniff", sit: "P_sit", down: "P_down", bow: "P_bow", paw: "P_paw", up: "P_up", jump: "P_jump", side: "P_side", fear: "P_fear", hide: "P_hide", eat: "Eating"};
    const name = map[pose] || "Idle"; if (!this.clips[name]) return;
    const a = this.action(name); if (this.cur === a) return;
    a.reset().setEffectiveWeight(1).fadeIn(this.cur ? fade : 0).play();
    if (this.cur) this.cur.fadeOut(fade);
    this.cur = a;
  }
  update(dt) {
    // pomak ušiju/repa: prvo poništi prošli (kosti koje animacija ne dira bi ga inače zbrajale), pa dodaj novi
    if (this.earOn) for (const [b, q] of this.earQ) b.quaternion.multiply(q.clone().invert());
    this.mixer.update(dt);
    for (const [b, q] of this.earQ) b.quaternion.multiply(q);
    this.earOn = true;
    this.tailPose(dt);
  }
  /* nisko nošen rep: usmjeri ga dolje-natrag (u prostoru tijela) i mahni njime; zavijeni ostaju iz animacije */
  tailPose(dt) {
    const t = this.L.tail, B = this.bones; if (!B.Tail1 || !["saber", "otter", "whip", "feather", "sickle", "plume"].includes(t)) return;
    this.tt = (this.tt || 0) + dt;
    const low = t !== "sickle" && t !== "plume", wag = Math.sin(this.tt * (this.cur && /Gallop/.test(this.cur.getClip().name) ? 13 : 8)) * (low ? .32 : .22);
    const body = this.root.getWorldQuaternion(new THREE.Quaternion()), cn = this.cur ? this.cur.getClip().name : "";
    const rest = /P_(sit|down|paw|side)/.test(cn);
    const segs = rest ? (low ? [[-.55, -.83], [-.3, -.95], [-.35, -.94]] : [[.3, -.95], [.7, -.7], [.8, .2]])
      : low ? [[-.62, -.78], [-.84, -.54], [-.86, -.5]] : [[.55, -.83], [.9, -.3], [.6, .75]];
    let prev = B.Tail1;
    ["Tail1", "Tail2", "Tail3"].forEach((k, i) => { const b = B[k]; if (!b) return; const [y, z] = segs[i];
      const dir = new THREE.Vector3(Math.sin(wag * (1 + i * .6)) * .9, y, z).normalize().applyQuaternion(body);
      aimBone(b, b.getWorldPosition(new THREE.Vector3()).add(dir)); });
  }
}

/* ---------- prikaz ---------- */
const LIVE = new Set();
function makeRenderer(w, h, keep) {
  const r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: !!keep, powerPreference: "low-power"});
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  return r;
}
function makeScene() {
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xfffbf0, 0x8a9a5b, 1.5));
  const d = new THREE.DirectionalLight(0xffffff, 2.3); d.position.set(-3, 5, 4); sc.add(d);
  const f = new THREE.DirectionalLight(0xcfe3ff, .7); f.position.set(3, 2, -3); sc.add(f);
  // meka sjena na tlu
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(0,0,0,.28)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.4), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}));
  sh.rotation.x = -Math.PI / 2; sh.position.y = .01; sc.add(sh); sc.userData.shadow = sh;
  return sc;
}
function makeCamera() {   // tri četvrtine sa strane, pas gleda udesno kao u 2D crtežima
  const cam = new THREE.PerspectiveCamera(24, W0 / H0, .1, 100);
  cam.position.set(-9.2, 2.9, 4.1); cam.lookAt(0, 1.2, .45); return cam;
}

export class Dog3D {
  constructor(host, o = {}) {
    this.host = host; this.o = Object.assign({}, o); this.pose = o.pose || "stand"; this.visible = true; this.ready = false; this.pts = null;
    const keep = !!o.keep; this.isD3 = true;
    this.renderer = makeRenderer(480, 312, keep); this.canvas = this.renderer.domElement; this.canvas.className = "dog3d " + (o.cls || ""); this.canvas.setAttribute("role", "img"); this.canvas.setAttribute("aria-label", o.label || "Animacija psa");
    this.scene = makeScene(); this.cam = makeCamera(); this.clock = new THREE.Clock();
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.looping = false;
    if (!o.offscreen) {
      host.innerHTML = ""; host.appendChild(this.canvas);
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
      if ("IntersectionObserver" in window) { this.io = new IntersectionObserver(e => {
        const v = e[0].isIntersecting;
        if (v && !this.visible && !this.dead) { this.visible = true; this.startLoop(); } else this.visible = v;
      }); this.io.observe(host); }
    }
    LIVE.add(this); this.loadP = this.load();
    if (!o.offscreen) { this.tick = this.tick.bind(this); this.startLoop(); }
  }
  startLoop() {
    if (this.looping || this.dead || this.reduce || this.o.offscreen || !this.host.isConnected) return;
    this.looping = true; this.clock.getDelta(); this.raf = requestAnimationFrame(this.tick);
  }
  async load() {
    const L = window.DOG ? window.DOG.normLook({look: this.o.look}) : this.o.look;
    const g = await loadModel(modelFor(L));
    if (this.dead) return;
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = new Rig(g, L); this.scene.add(this.rig.root);
    this.fitScale();
    this.rig.play(this.pose, 0); this.rig.update(.01); this.ready = true; this.renderNow();
    if (this.onReady) this.onReady(this);
  }
  fitScale() {   // veličina psa (dobna skupina i veličina pasmine) kao u 2D
    const k = (this.o.scale || 1); this.rig.root.scale.multiplyScalar(k * .92);
    this.scene.userData.shadow.scale.set(this.rig.root.scale.x, 1, this.rig.root.scale.z);
  }
  resize() { const r = this.host.getBoundingClientRect(); if (!r.width) return; const w = Math.round(r.width), h = Math.round(w * H0 / W0); this.renderer.setSize(w, h, false); this.canvas.style.width = "100%"; this.canvas.style.height = "auto"; this.renderNow(); }
  setPose(pose, prop) {
    this.pose = pose; this.prop = prop;
    if (!this.rig) return;
    /* Kod smanjene kretnje odmah prebaci pozu bez blendanja i iscrtaj jedan kadar. */
    this.rig.play(pose, this.reduce ? 0 : .55);
    if (this.reduce) { this.rig.update(.016); this.renderNow(); }
  }
  async setLook(look) { this.o.look = look; await this.load(); }
  project(v) { const p = v.clone().project(this.cam); return [(p.x + 1) / 2 * W0, (1 - p.y) / 2 * H0]; }
  points() {
    if (!this.rig) return null; const B = this.rig.bones, h = B.Head.getWorldPosition(new THREE.Vector3());
    const T = this.rig.tip, nose = B.Head.localToWorld(T.nose.clone()), top = B.Head.localToWorld(T.top.clone());
    return {nose: this.project(nose), top: this.project(top), head: this.project(h), mouth: this.project(B.Head.localToWorld(T.mouth.clone())), ground: this.project(new THREE.Vector3(h.x, 0, h.z))[1]};
  }
  renderNow() { if (!this.rig) return; this.renderer.render(this.scene, this.cam); this.pts = this.points(); }
  step(dt) { if (this.rig) { this.rig.update(dt); this.renderNow(); } }
  tick() {
    if (this.dead) return;
    if (!this.host.isConnected) return this.stop();
    if (this.reduce) { this.looping = false; if (this.rig) { this.rig.update(.016); this.renderNow(); } return; }
    const dt = Math.min(.05, this.clock.getDelta());
    if (!this.visible) { this.looping = false; return; }   // IntersectionObserver ponovno pokreće petlju kad pas postane vidljiv
    if (this.rig) this.step(dt);
    this.raf = requestAnimationFrame(this.tick);
  }
  /* pripremi pozu i nacrtaj je u offscreen platno; vraća platno i točke psa na zaslonu (240×156) */
  async poseCanvas(pose = "stand", w = 480) {
    await this.loadP; if (!this.rig) return null;
    this.rig.mixer.stopAllAction(); this.rig.actions = {}; this.rig.cur = null; this.rig.play(pose, 0); this.rig.update(.6);
    this.renderer.setSize(w, Math.round(w * H0 / W0), false); this.renderer.render(this.scene, this.cam);
    this.pts = this.points();
    return {canvas: this.renderer.domElement, pts: this.pts};
  }
  /* statična slika poze (sličice, kartice) */
  async snapshot(pose = "stand", w = 480) {
    const r = await this.poseCanvas(pose, w); if (!r) return null;
    return r.canvas.toDataURL("image/png");
  }
  drawTo(ctx, x, y, w, h, dt) { if (!this.rig) return; this.rig.update(dt); this.renderer.render(this.scene, this.cam); ctx.drawImage(this.renderer.domElement, x, y, w, h); this.pts = this.points(); }
  stop() { if (this.dead) return; this.dead = true; this.looping = false; cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); if (this.io) this.io.disconnect(); LIVE.delete(this); try { this.renderer.dispose(); this.renderer.forceContextLoss(); } catch (e) {} }
}

/* sličice: jedan skriveni prikazivač, red čekanja, predmemorija po izgledu i pozi */
const thumbs = new Map(); let shot = null, queue = Promise.resolve();
export function thumb(look, pose = "stand", w = 360) {
  const key = JSON.stringify([look, pose, w]); if (thumbs.has(key)) return thumbs.get(key);
  const p = queue = queue.then(async () => {
    if (!shot) shot = new Dog3D(document.createElement("div"), {offscreen: true, keep: true, look});
    if (JSON.stringify(shot.o.look) !== JSON.stringify(look)) { shot.o.look = look; shot.loadP = shot.load(); }
    return shot.snapshot(pose, w);
  }).catch(() => null);
  thumbs.set(key, p);
  while (thumbs.size > 120) thumbs.delete(thumbs.keys().next().value);   // ogranicena predmemorija slika poza
  return p;
}
/* Sličica vježbe: najjasniji korak na 3D pozornici (stage3d.js) */
export async function skillThumb(look, skill, w = 360) {
  if (!skill) return null;
  const [st, sc] = await Promise.all([import("./stage3d.js"), import("./scene.js")]), frames = sc.skillFrames(skill);
  let who = 0; try { who = JSON.parse(localStorage.getItem("sapa.trainer") || "0") || 0; } catch (e) {}
  return st.stepShot(skill, frames, look, sc.pickFrame(skill, frames), w, Math.round(w * .65), true, who);
}
export const stopAll = () => LIVE.forEach(d => { if (!d.o.offscreen && !d.host.isConnected) d.stop(); });
window.stopDog3d = stopAll;
