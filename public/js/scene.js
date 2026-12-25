/* Scena animacije vještine: pas (2D ili 3D) + vlasnik (ili gost) s rukom u pravoj gesti, poslastica, predmeti,
   povodac, uže, loptica, oblačić s riječju. Između koraka sve se glatko pomiče (osoba čučne, ruka vodi mamac,
   poslastica stiže do usta, loptica leti). Koraci vještine: [poza, rekvizit, položaj ruke, riječ, opis]. */
const PR = () => window.PROPS;
export const DX = -14, SCALE = .86;
const G = 142, MARK = /^(da|yes|klik|click)!$/i, ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BACKS = new Set(["mat", "door", "crate", "car", "grass", "bowl", "box"]);
const POSE2 = {up: "paw", side: "down", fear: "stand", hide: "down"}, p2 = x => POSE2[x] || x;   // poze koje postoje samo u 3D-u
const STILL = /^(pusti|drop|let go|release)/i;

/* posebnosti pojedinih vještina (gesta, točka, loptica, poslastica, osoba) — ostalo se zaključuje iz koraka */
const OV = {
  dodir: [{g: "palm", at: "touch"}, {g: "palm", at: "touch"}, null, {g: "palm"}],
  impuls: [{g: "fist"}, {g: "fist"}, {g: "fist"}, null],
  ostani: [null, {g: "palm"}, null, {g: "open", at: "far"}],
  ostavi: [{g: "cover", floor: true}, {g: "cover", floor: true}, {g: "feed", at: "mouth", floor: true}, {floor: true}],
  pusti: [null, null, {g: "feed", at: "mouth", ball: "ground"}, null],
  dolazak: [null, {g: "open"}, null, null],
  pozdrav: [null, {turn: true}, {g: "lure", at: "low"}, {g: "feed", at: "mouth"}],
  gosti: [null, {g: "point", at: "pointmat"}, {g: "feed", treat: "place"}, null],
  rukovanje: [null, {g: "touch", at: "shoulder"}, {g: "feed", at: "mouth"}, null],
  nokti: [{g: "tool", at: "low"}, {g: "tool", at: "paw"}, {g: "feed", at: "mouth"}, {g: "tool", at: "paw"}],
  brnjica: [{g: "muzzle", at: "low"}, {g: "feed", at: "mouth"}, {g: "feed", at: "mouth"}, null],
  sam: [null, {person: "gone"}, {person: "gone"}, null],
  auto: [null, {g: "feed", at: "mouth"}, null, null],
  nadi: [{g: "point", at: "floorahead"}, {g: "open", at: "low", floor: true}, null, null],
  sapa: [{g: "fist"}, {g: "fist"}, {g: "fist"}, null],
  donesi: [{ball: "hand", g: "ball", at: "side"}, null, null, {ball: "ground"}],
  natezanje: [null, null, {rope: "still"}, null],
  kavez: [null, {g: "feed", treat: "place"}, null, null],
  igracka: [{rope: "drag"}, {rope: "drag"}, null, null],
  oblikovanje: [{back: "box"}, {back: "box"}, {back: "box", g: "feed", treat: "place", at: "floorahead"}, {back: "box"}],
  uzmi: [null, null, {ball: "mouth", g: "grip", at: "mouthball"}, null],
  drzi: [{ball: "mouth", at: "none"}, null, null, null],
  daj: [null, null, {ball: "cup"}, null],
  podigni: [null, null, null, null],
  nosi: [null, {g: "open"}, null, null],
  donesiformalno: [{ball: "ground", g: "point", at: "floorahead"}, null, null, null],
  usmjereno: [null, {g: "point", at: "pointleft", person: "owner"}, null, null],
  hvataj: [{g: "toss", treat: "toss", at: "up"}, null, null, null],
  frizbi: [null, {ball: "ground"}, null, null],
  prekidac: [null, {rope: "still"}, null, null]
};

/* zaključi upute za svaki korak */
export function plan(skill, frames) {
  const ov = OV[skill.id] || skill.o || [];
  return frames.map((f, i) => {
    const prev = frames[i - 1], [pose, prop = "", pos = "none", say = "", cap = ""] = f, after = !!(prev && MARK.test(prev[3] || ""));
    const d = {pose, pos, say, cap, mark: MARK.test(say), back: BACKS.has(prop) ? prop : skill.prop === "crate" && skill.id === "oblikovanje" ? "box" : "", person: prop === "person" ? "guest" : "owner",
      g: "rest", at: pos, ball: null, treat: null, floor: false, leash: null, rope: null, muzzle: prop === "muzzle", turn: false};
    if (pos === "none") { d.g = "rest"; }
    else if (pos === "side") d.g = say && !d.mark ? "palm" : "rest";
    else if (pos === "far") { d.person = d.person === "guest" ? "guest" : "far"; d.g = say && !d.mark ? "palm" : "rest"; }
    else if (pos === "nose") { if (after) { d.g = "feed"; d.at = "mouth"; d.treat = "feed"; } else d.g = "lure"; }
    else if (pos === "up") d.g = "lure";
    else if (pos === "low") { if (after) { d.g = "feed"; d.at = "mouth"; d.treat = "feed"; } else d.g = "lure"; }
    else if (pos === "floor") { d.g = after ? "feed" : "lure"; if (after) d.treat = "place"; }
    else if (pos === "chest") { d.g = "cup"; d.at = "chin"; }
    /* rekviziti */
    if (prop === "treat" && (pos === "none" || pos === "floor")) d.floor = true;
    if (prop === "ball") {
      if (pose === "sniff") d.ball = "ground";
      else if (pos === "low" || pos === "floor") { d.ball = "hand"; d.g = "ball"; }
      else if (pos === "far" && pose === "run") { d.ball = "thrown"; d.g = "toss"; }
      else d.ball = "mouth";
    } else if (pos === "chest" && prev && prev[1] === "ball") d.ball = "cup";
    if (prop === "leash") { d.leash = pose === "stand" && pos === "none" ? "taut" : "loose"; if (pos === "side" || pos === "none") { d.g = "grip"; d.at = "side"; } }
    if (prop === "rope") { d.rope = STILL.test(say) ? "still" : "tug"; if (pos === "none") { d.g = "grip"; d.at = "tug"; } }
    const o = ov[i]; if (o) Object.assign(d, o);
    if (d.g === "feed" && !d.treat) d.treat = d.at === "mouth" ? "feed" : "place";
    if (d.rope === "drag") { d.at = "drag"; d.g = "grip"; }
    return d;
  });
}

/* točke psa na zaslonu (240×156) */
function dogPts(rig, look, pose) {
  const p0 = dogPts0(rig, look, pose), sh = q => q ? [q[0] + DX, q[1]] : q;
  return Object.assign({}, p0, {nose: sh(p0.nose), top: sh(p0.top), mouth: sh(p0.mouth), head: sh(p0.head), collar: sh(p0.collar), paw: sh(p0.paw)});
}
function dogPts0(rig, look, pose) {
  let p = null;
  if (rig && rig.isD3) { const q = rig.pts || (rig.points && rig.points()); if (q && q.nose) p = {nose: q.nose, top: q.top, mouth: q.mouth || q.nose, head: q.head || q.top, collar: [(q.head || q.top)[0] - 6, (q.head || q.top)[1] + 18], paw: [q.nose[0] - 16, (q.ground || G) - 2], gy: q.ground && q.ground > 90 && q.ground < 156 ? q.ground : G, d3: true}; }
  if (!p) {
    const raw = rig && !rig.isD3 && rig.pts && rig.pts.nose ? rig.pts : window.DOG.points({look}, p2(pose));
    const L = window.DOG.normLook({look}), sc = ((rig && rig.o && rig.o.scale) || SCALE) * (rig && rig.L ? rig.L.fit : L.fit || 1);
    const T = q => q ? [120 * (1 - sc) + q[0] * sc, G * (1 - sc) + q[1] * sc] : null;
    const nose = T(raw.nose), top = T(raw.top), mouth = T(raw.mouth) || nose;
    p = {nose, top, mouth, head: top && mouth ? [(top[0] + mouth[0]) / 2 - 6, (top[1] + mouth[1]) / 2] : top, collar: T(raw.collar) || [nose[0] - 22, nose[1] + 18], paw: T(raw.paw) || [nose[0] - 14, G - 2], gy: G};
  }
  return p;
}

export class Scene {
  constructor(skill, frames, look, rig) { this.skill = skill; this.frames = frames; this.look = look; this.rig = rig; this.steps = plan(skill, frames); this.i = -1; this.cur = null; this.t0 = 0; this.st = null; }
  /* ciljna točka ruke za korak d */
  anchor(d, p, px) {
    const A = PR().add;
    switch (d.at) {
      case "nose": return A(p.nose, [7, 0]);
      case "touch": return A(p.nose, [8, -1]);
      case "mouth": return A(p.mouth, [5, 1]);
      case "mouthball": return A(p.mouth, [13, 1]);
      case "up": return [p.nose[0] - 8, Math.max(14, p.top[1] - (p.d3 ? 20 : 12))];
      case "low": return [p.nose[0] + 14, clamp(p.nose[1] + 24, 96, p.gy - 12)];
      case "floor": return [(d.pose === "down" ? p.paw[0] + 10 : p.nose[0] + 12), p.gy - 3];
      case "floorahead": return [p.nose[0] + 24, p.gy - 3];
      case "chin": return A(p.mouth, [3, 11]);
      case "shoulder": return p.d3 ? A(p.head, [-30, 26]) : A(p.collar, [-14, 4]);
      case "paw": return A(p.paw, [6, -3]);
      case "tug": return [p.mouth[0] + 30, p.mouth[1] + 5];
      case "drag": return [p.nose[0] + 38, p.gy - 34];
      case "side": return [px + 1, 92];
      case "far": return [px - 10, 68];
      case "pointleft": return [px - 44, 64];
      case "pointmat": return [px - 38, 98];
      default: return [px + 4, 98];
    }
  }
  /* položaj osobe za korak */
  stance(d, p) {
    if (d.person === "gone") return {x: 300, c: 0};
    if (d.person === "far") return {x: 229, c: 0};
    const reach = !["none", "side", "far", "pointleft", "pointmat", "tug"].includes(d.at);
    if (!reach) return {x: d.at === "tug" ? clamp(p.mouth[0] + 52, 176, 214) : 214, c: 0};
    const a = this.anchor(d, p, 214), c = a[1] > 96 ? 1 : a[1] > 64 ? (a[1] - 64) / 32 : 0;
    return {x: clamp(a[0] + 46 - 12 * c, 165, 214), c};
  }
  show(i, now) {
    const p = dogPts(this.rig, this.look, (this.steps[i] || {}).pose);
    if (this.cur) { const prevSt = this.state(now, p); this.from = {x: prevSt.x, c: prevSt.c, hand: prevSt.hand, g: prevSt.g}; }
    this.i = i; this.cur = this.steps[i]; this.t0 = now;
    if (this.rig) this.rig.setPose(this.rig.isD3 ? this.cur.pose : p2(this.cur.pose), "", {dur: 800});
  }
  state(now, p) {
    const d = this.cur, t = now - this.t0, k = this.reduce ? 1 : ease(clamp(t / 750, 0, 1)), to = this.stance(d, p), fr = this.from || to;
    const x = fr.x + (to.x - fr.x) * k, c = fr.c + (to.c - fr.c) * k;
    let target = this.anchor(d, p, x); const fromHand = fr.hand || target;
    if (d.rope === "tug" && t > 600) target = [target[0] + Math.sin(t / 95) * 3, target[1] + Math.cos(t / 130) * 1.5];
    const arc = Math.sin(k * Math.PI) * -7, hand = [fromHand[0] + (target[0] - fromHand[0]) * k, fromHand[1] + (target[1] - fromHand[1]) * k + (k < 1 ? arc : 0)];
    return {x, c, hand, g: k < .45 && fr.g ? fr.g : d.g, k, t};
  }
  /* SVG za pozadinu (iza psa) i prednji plan */
  render(now) {
    const P = PR(), d = this.cur; if (!d) return {back: "", front: ""};
    const p = dogPts(this.rig, this.look, d.pose), s = this.state(now, p), t = s.t;
    let back = d.back && P.BACK[d.back] ? (["mat", "crate", "bowl", "box"].includes(d.back) ? `<g transform="translate(${DX} 0)">${P.BACK[d.back]()}</g>` : P.BACK[d.back]()) : "", front = "";
    /* poslastice na podu */
    if (d.floor) { const b = d.g === "cover" ? this.anchor(d, p, s.x)[0] - 14 : d.pose === "sniff" ? p.nose[0] + 3 : d.at === "floorahead" || d.pos === "low" ? p.nose[0] + 22 : p.nose[0] + 14; front += P.treat(b, p.gy - 2.5, .9, 8) + (d.pos === "low" || this.skill.id === "nadi" ? P.treat(b + 12, p.gy - 2, .85, -20) + P.treat(b - 9, p.gy - 1.8, .8, 30) : ""); }
    if (d.treat === "place" && s.k > .9) front += P.treat(this.anchor(d, p, s.x)[0] - 2, p.gy - 2.5, .9, 0);
    /* loptica */
    if (d.ball === "ground") front += P.ball(p.nose[0] - 2, p.gy - 6.5);
    if (d.muzzle) front += P.muzzleOn(p.head, p.nose);
    if (d.ball === "mouth") front += P.ball(p.mouth[0] + 4, p.mouth[1] + 2, 6.2);
    /* osoba i ruka */
    const showTreat = d.g === "lure" || (d.g === "feed" && (d.treat !== "place" || s.k < .9));
    const tOp = d.treat === "feed" ? 1 - clamp((t - 1100) / 350, 0, 1) : 1;
    const g = s.g === "rest" && d.leash ? "grip" : s.g;
    const per = P.person({x: s.x, c: s.c, guest: d.person === "guest", turn: d.turn, walk: (d.pose === "walk" || d.pose === "run") && s.c < .3 ? now / (d.pose === "run" ? 90 : 150) : null,
      target: d.turn ? null : s.hand, g, o: {treat: showTreat && (g === "lure" || g === "feed"), treatOp: tOp, ball: d.ball === "cup"}});
    if (d.leash) { const hold = (g === "grip" && per.arm) ? per.arm.grip : per.back, col = p.collar; front += P.leash(col, hold, d.leash === "taut" ? 1 : 16); }
    if (d.rope) { const end = per.arm ? per.arm.grip : [s.x, 90];
      if (d.rope === "drag") { const toy = [p.nose[0] + 6 + Math.sin(t / 260) * 5, p.gy - 5]; front += P.rope(end, toy, 14) + `<circle cx="${toy[0].toFixed(1)}" cy="${toy[1].toFixed(1)}" r="5.5" fill="#ff6b4a" stroke="#cf4a2c" stroke-width="1.4"/>`; }
      else front += P.rope(p.mouth, end, d.rope === "still" ? 10 : 4); }
    front += per.svg;
    /* poslastica u letu (luk do usta) i loptica u letu */
    if (d.treat === "toss" && t > 250 && t < 1250) { const q = clamp((t - 250) / 900, 0, 1), a = per.arm ? per.arm.grip : s.hand, b = P.add(p.mouth, [3, 0]); front += P.treat(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - Math.sin(q * Math.PI) * 26, .95, q * 360); }
    if (d.ball === "thrown" && t > 200 && t < 1400) { const q = clamp((t - 200) / 1100, 0, 1), a = per.arm ? per.arm.grip : s.hand; front += P.ball(a[0] + (-30 - a[0]) * q, a[1] + (40 - a[1]) * q - Math.sin(q * Math.PI) * 70, 6.5); }
    if (d.treat === "feed" && t > 1350 && t < 1950) { const m = p.mouth, a = (t - 1350) / 600; front += `<g transform="translate(${(m[0] + 10).toFixed(1)} ${(m[1] - 12 - a * 6).toFixed(1)})" opacity="${(1 - a).toFixed(2)}"><path d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6Z" fill="#d4ee3c" stroke="#16213a" stroke-width="1"/></g>`; }
    /* oblačić */
    if (d.say) { const w = P.bubbleW(d.say), x = 236 - w, pop = this.reduce ? 1 : clamp(.7 + t / 700, .7, 1), tail = per.head ? [per.head[0], per.head[1] - 11] : [Math.min(232, s.x + 6), 46];
      front += `<g transform="translate(${(x + w / 2).toFixed(1)} 17) scale(${pop.toFixed(3)}) translate(${(-(x + w / 2)).toFixed(1)} -17)">${P.bubble(d.say, d.mark ? "mark" : "say", x, 4, tail)}</g>`; }
    return {back, front};
  }
}

/* animacija u kartici vještine: dvije SVG plohe oko psa */
/* ---------- statične sličice vježbi (pravi korak animacije: pas, vlasnik, ruka, rekvizit, oblačić) ---------- */
export function skillFrames(skill) {
  return skill && skill.a && skill.a.length ? skill.a : [[(skill && skill.pose) || "stand", (skill && skill.prop) || "", "none", "", (skill && skill.name) || ""]];
}
/* Za sličicu odaberi korak koji najbolje prikazuje vježbu: gesta ruke, rekvizit, nagrada ili oblačić. */
export function pickFrame(skill, frames) {
  const ps = plan(skill, frames); let best = 0, bs = -Infinity;
  for (let i = 0; i < ps.length; i++) {
    const d = ps[i]; let sc = 0;
    if (d.g && d.g !== "rest") sc += d.g === "grip" ? 1 : 3;
    if (d.at && d.at !== "none") sc += 1;
    if (d.treat) sc += 3; if (d.ball) sc += 3; if (d.muzzle) sc += 3;
    if (d.leash) sc += 2; if (d.rope) sc += 2; if (d.back) sc += 2;
    if (d.say) sc += 4;   // oblačić (npr. „Da!”, „Sjedi”, „Ovamo!”) najbolje pokazuje o kojoj je vježbi riječ
    if (d.person === "guest" || d.person === "far") sc += 2; else if (d.person === "gone") sc += 1;
    if (d.floor) sc += 1;
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}
/* Slojevi scene za jedan korak. pts = točke 3D psa na zaslonu (240×156); bez njih se računaju 2D točke. */
export function staticScene(skill, frames, look, i, pts) {
  const rig = pts ? {isD3: true, pts, setPose() {}} : null;
  const sc = new Scene(skill, frames, look, rig);
  sc.reduce = true; sc.show(i, 0);
  return sc.render(900);
}
/* Gotov SVG za 2D prikaz (bez WebGL-a): scena + 2D pas. */
export function thumbSVG(skill, look) {
  const fallback = () => window.dogSVG ? window.dogSVG({look, pose: (skill && skill.pose) || "stand", prop: (skill && skill.prop) || "", scale: SCALE}) : "";
  if (!skill || !window.PROPS || !window.PROPS.person || !window.dogSVG) return fallback();
  try {
    const frames = skillFrames(skill), i = pickFrame(skill, frames), pose = p2(frames[i][0]);
    const layers = staticScene(skill, frames, look, i, null);
    const dog = String(window.dogSVG({look, pose, prop: "", scale: SCALE, label: ""})).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
    const label = String(skill.name || "").replace(/[&<>"']/g, m => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[m]));
    return `<svg viewBox="0 0 240 156" class="dog" role="img" aria-label="${label}" preserveAspectRatio="xMidYMax meet">${layers.back}<g transform="translate(${DX} 0)">${dog}</g>${layers.front}</svg>`;
  } catch (e) { return fallback(); }
}

export function mountScene(el, skill, frames, look) {
  const rb = el.querySelector(".rigbox"), sb = el.querySelector("svg.sback"), sf = el.querySelector("svg.sfront");
  const sc = new Scene(skill, frames, look, rb && rb._rig); sc.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0, vis = true, last = 0;
  const io = "IntersectionObserver" in window ? new IntersectionObserver(e => { vis = e[0].isIntersecting; }) : null; if (io) io.observe(el);
  const draw = now => { sc.rig = rb && rb._rig; const r = sc.render(now); sb.innerHTML = r.back; sf.innerHTML = r.front; };
  const tick = now => { if (!el.isConnected) { if (io) io.disconnect(); return; } if (vis && now - last > 33) { last = now; draw(now); } raf = requestAnimationFrame(tick); };
  return {show(i) { sc.rig = rb && rb._rig; sc.show(i, performance.now()); if (sc.reduce) draw(performance.now() + 2000); }, start() { if (!sc.reduce) raf = requestAnimationFrame(tick); }, scene: sc};
}
