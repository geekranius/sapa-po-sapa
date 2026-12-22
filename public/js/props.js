/* Crteži za animacije treninga i ilustracije (prostor 240×156, tlo y = 142): osoba (vlasnik ili gost), ruka u gestama
   (mamac s poslasticom, dlan „ostani”, pokazivanje, šaka, dlan ispod brade…), poslastica, loptica, povodac, uže,
   brnjica, prostirka, vrata, box, auto, trava, zdjela, oblačić. Čiste funkcije koje vraćaju SVG; koriste ih scene.js,
   art.js (statične slike) i video.js. Osoba gleda ulijevo, prema psu. */
(() => {
const G = 142;
const C = {skin: "#f2c9a5", skinD: "#dfab84", skinL: "#a8724c", shirt: "#3f7f8c", shirtD: "#2c5f6a", guest: "#8e5bd6", guestD: "#6a40a8",
  pants: "#2b3654", pantsD: "#1d253b", shoe: "#1b1b22", hair: "#4a2f20", ink: "#16213a", treat: "#b8732f", treatL: "#e8b06e", treatD: "#6e3e16",
  ball: "#d4ee3c", coral: "#ff6b4a", coralD: "#cf4a2c", steel: "#b9c0cb", steelD: "#6f7886", wood: "#c9a77d", woodD: "#8a6a44"};
const f = n => Math.round(n * 10) / 10, P = p => f(p[0]) + " " + f(p[1]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const len = a => Math.hypot(a[0], a[1]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; }, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const cap = (pts, w, fill, line, lw = 1.3) => { const d = "M" + pts.map(P).join(" L"); return `<path d="${d}" stroke="${line}" stroke-width="${f(w + lw * 2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${fill}" stroke-width="${f(w)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; };

/* ---------- predmeti ---------- */
function treat(x, y, s = 1, rot = 0, op = 1) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})" opacity="${f(op)}">
   <g fill="${C.treatD}"><rect x="-4" y="-1.9" width="8" height="3.8" rx="1.2"/><circle cx="-4" cy="-1.5" r="2.1"/><circle cx="-4" cy="1.5" r="2.1"/><circle cx="4" cy="-1.5" r="2.1"/><circle cx="4" cy="1.5" r="2.1"/></g>
   <g fill="${C.treat}"><rect x="-4" y="-1.2" width="8" height="2.4" rx=".8"/><circle cx="-4" cy="-1.5" r="1.45"/><circle cx="-4" cy="1.5" r="1.45"/><circle cx="4" cy="-1.5" r="1.45"/><circle cx="4" cy="1.5" r="1.45"/></g>
   <path d="M-3 -.6 h5" stroke="${C.treatL}" stroke-width=".9" stroke-linecap="round"/></g>`;
}
function ball(x, y, r = 6.5) {
  return `<g transform="translate(${f(x)} ${f(y)})"><circle r="${f(r)}" fill="${C.ball}" stroke="${C.ink}" stroke-width="1.4"/><path d="M${f(-r * .85)} ${f(-r * .45)} q${f(r * .85)} ${f(r * .7)} ${f(r * 1.7)} 0 M${f(-r * .85)} ${f(r * .45)} q${f(r * .85)} ${f(-r * .7)} ${f(r * 1.7)} 0" stroke="#fff" stroke-width="1.3" fill="none" opacity=".9"/><circle cx="${f(-r * .35)}" cy="${f(-r * .4)}" r="${f(r * .22)}" fill="#fff" opacity=".45"/></g>`;
}
function bubble(text, kind, x, y, tailTo) {
  const w = Math.max(44, String(text).length * 8.6 + 22), h = 26, fill = kind === "mark" ? C.ball : "#fff";
  const tx = Math.max(x + 12, Math.min(x + w - 12, tailTo ? tailTo[0] : x + w - 16));
  const tip = tailTo ? [Math.max(tx - 10, Math.min(tx + 14, tailTo[0])), Math.min(y + h + 13, tailTo[1])] : [tx + 6, y + h + 10];
  return `<g><path d="M${f(tx - 6)} ${f(y + h - 1)} L${P(tip)} L${f(tx + 5)} ${f(y + h - 1)} Z" fill="${fill}" stroke="${C.ink}" stroke-width="1.8" stroke-linejoin="round"/>
   <rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${h}" rx="13" fill="${fill}" stroke="${C.ink}" stroke-width="1.8"/><rect x="${f(tx - 5)}" y="${f(y + h - 3)}" width="10" height="4" fill="${fill}"/>
   <text x="${f(x + w / 2)}" y="${f(y + 17.5)}" text-anchor="middle" font-family="Nunito,'Segoe UI',sans-serif" font-weight="900" font-size="14" fill="${C.ink}">${String(text).replace(/[<&]/g, c => c === "<" ? "&lt;" : "&amp;")}</text></g>`;
}
const bubbleW = text => Math.max(44, String(text).length * 8.6 + 22);
function leash(a, b, sag = 16) {
  const m = lerp(a, b, .5), c = [m[0], m[1] + sag];
  return `<path d="M${P(a)} Q${P(c)} ${P(b)}" stroke="${C.coralD}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M${P(a)} Q${P(c)} ${P(b)}" stroke="${C.coral}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="${f(a[0])}" cy="${f(a[1])}" r="2.6" fill="none" stroke="#c9ced8" stroke-width="1.6"/>`;
}
function rope(a, b, sag = 6) {
  const m = lerp(a, b, .5), c = [m[0], m[1] + sag], d = `M${P(a)} Q${P(c)} ${P(b)}`;
  return `<path d="${d}" stroke="${C.coralD}" stroke-width="6.6" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${C.coral}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#fff" stroke-width="5" fill="none" stroke-dasharray="3 5" opacity=".8"/>
   <circle cx="${f(a[0])}" cy="${f(a[1])}" r="4" fill="${C.coral}" stroke="${C.coralD}" stroke-width="1.2"/><circle cx="${f(b[0])}" cy="${f(b[1])}" r="4" fill="${C.coral}" stroke="${C.coralD}" stroke-width="1.2"/>`;
}
/* košarasta brnjica na njušci (glava → nos) */
function muzzleOn(head, nose) {
  const dir = norm(sub(nose, head)), d = len(sub(nose, head)), c = add(head, mul(dir, d * .78)), ang = Math.atan2(dir[1], dir[0]) * 180 / Math.PI, rx = Math.max(8, d * .42);
  return `<g transform="translate(${P(c)}) rotate(${f(ang)})" fill="none" stroke="${C.ink}" stroke-width="1.7"><rect x="${f(-rx)}" y="-7.5" width="${f(rx * 2)}" height="15" rx="7.5" fill="rgba(22,33,58,.08)"/>
   ${[-.45, 0, .45].map(k => `<path d="M${f(rx * k)} -7.5 v15"/>`).join("")}<path d="M${f(-rx)} 0 h${f(rx * 2)}"/><path d="M${f(-rx)} -5 L${f(-rx - 9)} -10" stroke-width="1.5"/></g>`;
}
/* rekviziti u pozadini (iza psa) */
const BACK = {
  mat: () => `<path d="M30 134 Q26 147 42 147.5 H204 Q220 147 214 134 Q210 131 198 131 H44 Q33 131 30 134Z" fill="${C.coral}" stroke="${C.coralD}" stroke-width="1.6"/><path d="M40 139 Q38 144 46 144.5 H200 Q208 144 206 139" stroke="#fff" stroke-width="1.3" fill="none" stroke-dasharray="4 4" opacity=".7"/>`,
  door: () => `<rect x="2" y="16" width="56" height="128" rx="2" fill="#dfe3ea" stroke="#9aa3b2" stroke-width="1.4"/><rect x="8" y="22" width="44" height="122" rx="2" fill="${C.pants}"/><rect x="13" y="28" width="34" height="46" rx="3" fill="none" stroke="#45547a" stroke-width="2"/><rect x="13" y="82" width="34" height="54" rx="3" fill="none" stroke="#45547a" stroke-width="2"/><circle cx="44" cy="84" r="3.4" fill="#e8c35a" stroke="#a8862a" stroke-width="1"/>`,
  crate: () => `<rect x="14" y="44" width="196" height="98" rx="7" fill="rgba(91,100,117,.07)" stroke="${C.steelD}" stroke-width="2.4"/>${[28, 42, 56, 70, 84, 98, 112, 126, 140, 154, 168, 182, 196].map(x => `<path d="M${x} 46 V140" stroke="${C.steelD}" stroke-width="1.2" opacity=".55"/>`).join("")}<path d="M16 92 H208" stroke="${C.steelD}" stroke-width="1.2" opacity=".55"/>
   <path d="M210 50 L234 58 V146 L210 141 Z" fill="rgba(91,100,117,.06)" stroke="${C.steelD}" stroke-width="2"/>${[217, 224, 230].map(x => `<path d="M${x} ${f(52 + (x - 210) * .33)} V${f(142 + (x - 210) * .2)}" stroke="${C.steelD}" stroke-width="1.1" opacity=".55"/>`).join("")}
   <rect x="22" y="134" width="180" height="8" rx="4" fill="#cfd5df"/>`,
  car: () => `<path d="M4 142 V96 Q6 74 28 70 L172 66 Q210 66 232 98 V142 Z" fill="#e6e9ef" stroke="#a3abb9" stroke-width="1.6"/><path d="M30 78 L168 74 Q196 74 214 98 H30 Z" fill="#cfe3f2" stroke="#a3abb9" stroke-width="1.4"/><path d="M108 75 V98" stroke="#a3abb9" stroke-width="2"/>
   <rect x="16" y="112" width="200" height="22" rx="8" fill="#b8c0cd"/><rect x="16" y="104" width="200" height="12" rx="6" fill="#c9d0db"/>`,
  grass: () => [8, 24, 40, 172, 188, 206, 224].map((x, i) => `<path d="M${x} 143 l3 -${10 + i % 3 * 3} l2 9 l3 -${13 + i % 2 * 4} l2 11 l3 -${9 + i % 3 * 2} l2 9" stroke="#5fae5a" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`).join("") + `<ellipse cx="22" cy="134" rx="20" ry="11" fill="#7bbf6a" opacity=".55"/>`,
  bowl: () => `<ellipse cx="206" cy="141" rx="17" ry="3" fill="#000" opacity=".12"/><path d="M190 128 H222 L217 141 H195 Z" fill="${C.steel}" stroke="${C.steelD}" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="206" cy="128" rx="16" ry="3.6" fill="#dfe4eb" stroke="${C.steelD}" stroke-width="1.4"/><g fill="${C.treat}">${[[200, 127.5], [205, 126.8], [210, 127.6], [203, 129], [208, 128.8]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="1.6"/>`).join("")}</g>`,
  box: () => `<path d="M172 112 L200 104 L232 110 L204 118 Z" fill="#e2c391" stroke="${C.woodD}" stroke-width="1.4"/><path d="M172 112 V140 L204 146 V118 Z" fill="${C.wood}" stroke="${C.woodD}" stroke-width="1.4"/><path d="M204 118 V146 L232 138 V110 Z" fill="#b48f62" stroke="${C.woodD}" stroke-width="1.4"/>`
};

/* ---------- ruka: geste (zapešće u W, kut podlaktice ang) ---------- */
const SK = `fill="${C.skin}" stroke="${C.skinL}" stroke-width="1.1" stroke-linejoin="round"`;
function hand(g, W, ang, o = {}) {
  const deg = ang * 180 / Math.PI, flip = Math.cos(ang) < 0 ? -1 : 1, up = `translate(${P(W)})`;
  const loc = inner => `<g transform="${up} rotate(${f(deg)}) scale(1 ${flip})">${inner}</g>`;
  const scr = inner => `<g transform="${up}">${inner}</g>`;   // u koordinatama zaslona (dlan uspravno, vodoravno)
  const fingers = `<path d="M7 -4 Q13 -4 14.6 -1.2 Q14.6 1.8 7.6 3.9 Z" ${SK}/><path d="M9.5 -1.8 h3.8 M9.5 .9 h3.6" stroke="${C.skinL}" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`;
  const thumb = `<path d="M1.5 -4.5 Q8 -7.6 13.4 -3.4" stroke="${C.skinL}" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M1.5 -4.5 Q8 -7.6 13.4 -3.4" stroke="${C.skin}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const fist = `<ellipse cx="4.5" cy="0" rx="6.4" ry="5.6" ${SK}/><path d="M8.8 -3.8 q2.6 1 0 2.4 M9.6 -1 q2.6 1.1 0 2.4 M9.2 1.8 q2.3 1 -.2 2.2" stroke="${C.skinL}" stroke-width=".9" fill="none" stroke-linecap="round"/><path d="M2.5 -4 Q7.5 -4.6 9 -1.2" stroke="${C.skinL}" stroke-width="3.9" fill="none" stroke-linecap="round"/><path d="M2.5 -4 Q7.5 -4.6 9 -1.2" stroke="${C.skin}" stroke-width="2.3" fill="none" stroke-linecap="round"/>`;
  switch (g) {
    case "lure": case "feed":
      return loc(`<ellipse cx="4" cy="0" rx="6.2" ry="5.2" ${SK}/>${fingers}${o.treat === false ? "" : treat(16.2, -1.4, .95, -12, o.treatOp ?? 1)}${thumb}`);
    case "point":
      return loc(`<ellipse cx="4" cy=".6" rx="6" ry="5" ${SK}/><path d="M7.5 -2.3 L18 -2.8" stroke="${C.skinL}" stroke-width="4.4" stroke-linecap="round"/><path d="M7.5 -2.3 L18 -2.8" stroke="${C.skin}" stroke-width="2.8" stroke-linecap="round"/><path d="M8.6 1 q2.4 1 .2 2.4 M8 3.4 q2 .9 -.4 1.9" stroke="${C.skinL}" stroke-width=".9" fill="none"/><path d="M2.4 -3.9 L7.4 -4.2" stroke="${C.skinL}" stroke-width="3.8" stroke-linecap="round"/><path d="M2.4 -3.9 L7.4 -4.2" stroke="${C.skin}" stroke-width="2.3" stroke-linecap="round"/>`);
    case "fist": case "grip":
      return loc(fist);
    case "ball":
      return loc(`${ball(14, 0, 6.5)}<ellipse cx="4" cy=".5" rx="6" ry="5.2" ${SK}/><path d="M8 -4.8 Q13 -7.6 17.4 -4.6" stroke="${C.skinL}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 -4.8 Q13 -7.6 17.4 -4.6" stroke="${C.skin}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M8.4 4 Q12.6 6.8 16.6 4.6" stroke="${C.skinL}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8.4 4 Q12.6 6.8 16.6 4.6" stroke="${C.skin}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
    case "tool":
      return loc(`<path d="M-3 3.6 L12 -.6 M-3 -1 L12 -1.6" stroke="${C.steelD}" stroke-width="2.6" stroke-linecap="round"/><path d="M12 -2.6 l5.4 .6 l-.6 2.6 l-5 -.2 z" fill="${C.steel}" stroke="${C.steelD}" stroke-width="1"/>${fist}`);
    case "muzzle":
      return loc(`<g transform="translate(16 0)" fill="none" stroke="${C.ink}" stroke-width="1.6"><rect x="-8" y="-7" width="17" height="14" rx="7" fill="rgba(22,33,58,.08)"/><path d="M-4 -7 v14 M1 -7 v14 M5.5 -7 v14 M-8 0 h17"/></g>${treat(19, 2, .7, 0)}${fist}`);
    case "toss": case "open":
      return loc(`<ellipse cx="4" cy="0" rx="6" ry="5.2" ${SK}/>${[-30, -10, 10, 28].map((a, i) => { const r = a * Math.PI / 180, l = i === 0 ? 7 : 9, e = [8 + Math.cos(r) * l, Math.sin(r) * l + (i - 1.5) * .6]; return `<path d="M8 ${f((i - 1.5) * 2.2)} L${P(e)}" stroke="${C.skinL}" stroke-width="3.8" stroke-linecap="round"/><path d="M8 ${f((i - 1.5) * 2.2)} L${P(e)}" stroke="${C.skin}" stroke-width="2.3" stroke-linecap="round"/>`; }).join("")}`);
    case "rest":
      return loc(`<ellipse cx="4.6" cy="0" rx="6" ry="5" ${SK}/><path d="M8.6 -3.6 Q13.4 -2.4 12.6 1 Q11.6 4.4 7.6 4.2" ${SK}/><path d="M10 -1.5 q1.6 1 .2 2.2" stroke="${C.skinL}" stroke-width=".8" fill="none"/>`);
    case "palm":   // uspravan dlan prema psu („ostani”, meta za dodir)
      return scr(`<rect x="-6.5" y="-12" width="10" height="11.5" rx="3.6" ${SK}/>${[-5.6, -3.2, -.8, 1.6].map((x, i) => { const h = [6.4, 8, 7.6, 6][i]; return `<rect x="${f(x)}" y="${f(-11 - h)}" width="2.5" height="${f(h + 2)}" rx="1.25" ${SK}/>`; }).join("")}<path d="M-6 -4.5 Q-10.5 -6.5 -11.2 -11" stroke="${C.skinL}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-6 -4.5 Q-10.5 -6.5 -11.2 -11" stroke="${C.skin}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
    case "cup":    // dlan okrenut gore (ispod brade, prima predmet)
      return scr(`<path d="M2 -1 Q-6 3.6 -15 1 Q-18.6 -.6 -17.6 -5 Q-16 -3 -12 -3.2 L1 -4.6 Z" ${SK}/><path d="M-6 -3.4 q-2 -3.6 1 -6.2" stroke="${C.skinL}" stroke-width="3.8" fill="none" stroke-linecap="round"/><path d="M-6 -3.4 q-2 -3.6 1 -6.2" stroke="${C.skin}" stroke-width="2.3" fill="none" stroke-linecap="round"/>${o.ball ? ball(-9, -8.6, 6) : ""}`);
    case "cover":  // dlan dolje, pokriva poslasticu na podu
      return scr(`<path d="M2 -6 Q-6 -8.8 -16 -5.6 Q-19.6 -4 -18 -1.6 Q-10 -1 1 -1.4 Z" ${SK}/><path d="M-9 -6.8 l-1 4.4 M-12.6 -6.2 l-.8 4.2 M-5.6 -7.4 l-.8 5" stroke="${C.skinL}" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`);
    case "touch":  // dlan dolje na leđima/ramenu psa
      return scr(`<path d="M3 -3 Q-4 -7.8 -13.6 -6.4 Q-17.4 -5 -16.2 -2 Q-8 1 2 1.6 Z" ${SK}/><path d="M-8 -5.6 l-.6 4 M-11.4 -5.2 l-.4 3.6" stroke="${C.skinL}" stroke-width=".8" stroke-linecap="round" opacity=".7"/>`);
  }
  return loc(`<ellipse cx="4" cy="0" rx="6" ry="5" ${SK}/>`);
}
/* točka koju gesta „drži” (poslastica, vrh prsta, dlan) u odnosu na zapešće — za ciljanje */
function gripOffset(g, ang) {
  const flip = Math.cos(ang) < 0 ? -1 : 1, rot = (p) => { const c = Math.cos(ang), s = Math.sin(ang), q = [p[0], p[1] * flip]; return [q[0] * c - q[1] * s, q[0] * s + q[1] * c]; };
  switch (g) {
    case "lure": case "feed": return rot([16.2, -1.4]);
    case "point": return rot([18, -2.8]);
    case "ball": return rot([14, 0]);
    case "muzzle": return rot([20, 0]);
    case "tool": return rot([17, -1]);
    case "fist": case "grip": case "rest": return rot([8, 0]);
    case "toss": case "open": return rot([12, 0]);
    case "palm": return [-2, -14];
    case "cup": return [-9, -4];
    case "cover": return [-9, -4];
    case "touch": return [-8, -3];
  }
  return rot([8, 0]);
}

/* ---------- osoba ---------- */
function ik(S, T, a, b) {
  let d = sub(T, S), L = len(d); const maxL = (a + b) * .985;
  if (L > maxL) { T = add(S, mul(norm(d), maxL)); d = sub(T, S); L = maxL; }
  const cosA = Math.max(-1, Math.min(1, (a * a + L * L - b * b) / (2 * a * L))), base = Math.atan2(d[1], d[0]), A = Math.acos(cosA);
  const e1 = add(S, [Math.cos(base + A) * a, Math.sin(base + A) * a]), e2 = add(S, [Math.cos(base - A) * a, Math.sin(base - A) * a]);
  const score = e => e[1] + e[0] * .6;   // lakat dolje i straga
  return {E: score(e1) > score(e2) ? e1 : e2, W: T};
}
/* st: {x (prednje stopalo), c (čučanj 0–1), walk (faza ili null), turn, guest, wrist (cilj zapešća), g (gesta), o (dodatno za gestu)} */
function person(st) {
  const X = st.x, c = Math.max(0, Math.min(1, st.c || 0)), sh0 = st.guest ? C.guest : C.shirt, shD = st.guest ? C.guestD : C.shirtD;
  const L = (a, b) => lerp(a, b, c);
  const hip = L([X + 10, 70], [X + 16, 104]), sh = L([X + 12, -8], [X - 4, 68]);
  let fk = L([X + 6, 106], [X - 8, 111]), fa = L([X + 3, 138.5], [X - 6, 139]), bk = L([X + 15, 106], [X + 23, 139]), ba = L([X + 18, 138.5], [X + 42, 138]);
  if (st.walk != null && c < .3) { const s = Math.sin(st.walk) * 7; fk = add(fk, [-s * .5, 0]); fa = add(fa, [-s, -Math.max(0, Math.sin(st.walk)) * 3]); bk = add(bk, [s * .5, 0]); ba = add(ba, [s, -Math.max(0, -Math.sin(st.walk)) * 3]); }
  const ax = norm(sub(sh, hip)), pp = [-ax[1], ax[0]], head = add(sh, L([-4.5, -17.5], [-7, -15.5])), hv = head[1] > -12;
  const front = add(sh, [-3.5, 5]), back = add(sh, [3, 4]);
  let out = `<ellipse cx="${f(X + 12 + c * 10)}" cy="${G + 1.5}" rx="${f(17 + c * 10)}" ry="3.6" fill="#000" opacity=".13"/>`;
  /* stražnja ruka opušteno uz tijelo (ili na koljenu) */
  const bw = L([X + 17, 90], [X + 0, 104]), bArm = ik(back, bw, 38, 36);
  if (c < .4) out += cap([back, bArm.E, lerp(bArm.E, bArm.W, .62)], 8.4, shD, shD, .8) + cap([lerp(bArm.E, bArm.W, .58), bArm.W], 6, C.skinD, C.skinL, .9) + `<ellipse cx="${f(bArm.W[0])}" cy="${f(bArm.W[1] + 2.5)}" rx="4.4" ry="4.8" fill="${C.skinD}" stroke="${C.skinL}" stroke-width=".9"/>`;
  /* noge */
  const shoe = (a, k, kneel) => { const dir = norm(sub(a, k)); const toe = kneel ? add(a, mul(dir, 3)) : add(a, [-5.5, 2]); return `<ellipse cx="${f(toe[0])}" cy="${f(Math.min(G + .5, toe[1]))}" rx="${kneel ? 5.2 : 7.4}" ry="3.6" fill="${C.shoe}" transform="rotate(${kneel ? f(Math.atan2(dir[1], dir[0]) * 57.3) : 0} ${f(toe[0])} ${f(Math.min(G + .5, toe[1]))})"/>`; };
  out += cap([add(hip, mul(pp, -3)), bk, ba], 10.6, C.pantsD, C.pantsD, .6) + shoe(ba, bk, c > .55);
  out += cap([add(hip, mul(pp, 3)), fk, fa], 11, C.pants, C.pantsD, 1) + shoe(fa, fk, false);
  /* trup */
  out += cap([add(hip, mul(ax, 4)), sh], 23, sh0, shD, 1.3);
  const belt = add(hip, mul(ax, 6.5)); out += `<path d="M${P(add(belt, mul(pp, -11)))} L${P(add(belt, mul(pp, 11)))}" stroke="#3a2a1e" stroke-width="3" stroke-linecap="round"/>`;
  /* glava (vidi se kad čučne) */
  if (hv) {
    out += cap([add(sh, mul(ax, 2)), add(head, [1.5, 8])], 7, C.skin, C.skinL, 1);
    out += `<g transform="translate(${P(head)}) scale(1.12)"><circle r="9.6" fill="${C.skin}" stroke="${C.skinL}" stroke-width="1.2"/><path d="M-9 -3 A9.8 9.8 0 0 1 9.4 3.6 Q8.6 -.8 4.4 -1.6 Q-1 -2.6 -9 -3Z" fill="${C.hair}"/><ellipse cx="3" cy="1.4" rx="2" ry="2.8" fill="${C.skinD}" stroke="${C.skinL}" stroke-width=".8"/><circle cx="-5" cy="-.4" r="1.15" fill="${C.ink}"/><path d="M-9.6 .4 q-1.6 1.4 .2 2.6" stroke="${C.skinL}" stroke-width="1" fill="none"/><path d="M-6.8 4.8 q2.2 1.4 4 .2" stroke="${C.skinL}" stroke-width="1" fill="none" stroke-linecap="round"/></g>`;
  }
  /* prednja ruka do cilja */
  let arm = null;
  if (st.target || st.wrist) {
    const g = st.g || "rest"; let a, ang = st.target ? Math.atan2(st.target[1] - front[1], st.target[0] - front[0]) : 0;
    if (st.target) for (let i = 0; i < 4; i++) { a = ik(front, sub(st.target, gripOffset(g, ang)), 40, 38); ang = Math.atan2(a.W[1] - a.E[1], a.W[0] - a.E[0]); }
    else { a = ik(front, st.wrist, 40, 38); ang = Math.atan2(a.W[1] - a.E[1], a.W[0] - a.E[0]); }
    const W = a.W;
    out += cap([front, a.E, lerp(a.E, W, .66)], 9.2, sh0, shD, 1.2) + cap([lerp(a.E, W, .6), W], 6.6, C.skin, C.skinL, 1) + `<path d="M${P(add(lerp(a.E, W, .64), mul([-Math.sin(ang), Math.cos(ang)], -5)))} L${P(add(lerp(a.E, W, .64), mul([-Math.sin(ang), Math.cos(ang)], 5)))}" stroke="${shD}" stroke-width="2" stroke-linecap="round"/>`;
    out += hand(g, W, ang, st.o || {});
    arm = {E: a.E, W, ang, grip: add(W, gripOffset(g, ang))};
  }
  const svg = st.turn ? `<g transform="translate(${f(2 * (X + 12))} 0) scale(-1 1)">${out}</g>` : out;
  const mir = p => st.turn ? [2 * (X + 12) - p[0], p[1]] : p;
  return {svg, sh: mir(sh), front: mir(front), hip: mir(hip), head: hv ? mir(head) : null, back: mir(add(bArm.W, [0, 5])), arm: arm && Object.assign(arm, {grip: mir(arm.grip)})};
}

window.PROPS = {C, G, treat, ball, bubble, bubbleW, leash, rope, muzzleOn, BACK, hand, person, gripOffset, lerp, add, sub, len, norm};
})();
