/* Prikaz: ham s dvije alke (prsa i leđa) i dvostruki povodac. Animirani crtež s koracima, za članak i vještine.
   harnessViz(kind) → HTML; initHarnessViz(root) pokreće prikaze u root. kind: "lead" (vođenje), "yield" (popusti na pritisak), "fit" (prilagodba). */
import { L } from "./i18n.js";

const C = {ink: "#1B2541", coral: "#e4502e", blue: "#2f6fd6", lime: "#D4EE3C", skin: "#F1C9A5", red: "#d93a3a", strap: "#1B2541"};
/* alke u koordinatama crteža (pas gleda udesno, vodič je iza psa: ruke gore lijevo) */
const RING = {back: [104, 80], chest: [163, 122]}, HAND = {back: [46, 24], front: [24, 58]};

const FRAMES = () => ({
  lead: [
    {cap: L("Ham s dvije alke i povodac s kopčom na oba kraja: dvije točke dodira umjesto jedne.", "A harness with two rings and a lead with a clip at each end: two points of contact instead of one."), labels: true},
    {hl: "back", cap: L("Leđna kopča nosi: taj kraj je kraći, u ruci bližoj psu, nisko uz bok.", "The back clip carries the load: that end is shorter, in the hand closer to the dog, low by your side.")},
    {hl: "front", cap: L("Prsna kopča je za signale: druga ruka, a taj kraj je malo labaviji.", "The chest clip is for signals: in your other hand, with that end slightly looser.")},
    {hl: "front", front: "taut", arrow: true, dx: -5, cap: L("Pitaj: lagani pritisak prsnim krajem, sekundu-dvije. Ramena psa okrenu se prema tebi.", "Ask: light pressure on the chest end for a second or two. The dog’s shoulders turn towards you.")},
    {say: L("Da!", "Yes!"), treat: true, cap: L("Pusti: čim pas uspori ili popusti, olabavi povodac i nagradi.", "Release: as soon as the dog slows or gives, soften the lead and reward.")},
    {wrong: true, front: "taut", back: "slack", cap: L("Pogrešno: sva težina na prsnoj kopči izvuče ham u stranu. Leđni kraj uvijek nosi.", "Wrong: all the weight on the chest clip pulls the harness sideways. The back end always carries the load.")}
  ],
  yield: [
    {cap: L("Pas stoji uz tebe, oba kraja su labava.", "The dog stands next to you, both ends loose.")},
    {hl: "front", front: "taut", arrow: true, cap: L("Lagano povuci prsni kraj prema sebi: težina mobitela, ne više.", "Gently draw the chest end towards you: the weight of a phone, no more.")},
    {dx: -8, say: L("Da!", "Yes!"), treat: true, cap: L("Pas napravi korak prema tebi: „Da!”, pusti povodac i nagradi.", "The dog takes a step towards you: “Yes!”, release the lead and reward.")},
    {jerk: true, front: "taut", cap: L("Nikad trzaj ni stalna vuča: pritisak je pitanje, ne kazna.", "Never jerk or keep pulling: pressure is a question, not a punishment.")}
  ],
  fit: [
    {hl: "y", noLead: true, cap: L("Ham u obliku slova Y: remen ide od vrata preko prsne kosti, ne vodoravno preko ramena.", "A Y-shaped harness: the strap runs from the neck down the breastbone, not straight across the shoulders.")},
    {hl: "shoulder", noLead: true, cap: L("Lopatice ostaju slobodne, pa pas hoda punim korakom.", "The shoulder blades stay free, so the dog can walk with a full stride.")},
    {hl: "fingers", noLead: true, cap: L("Dva prsta ispod svakog remena. Ham ne smije kliziti u stranu ni prijeći preko glave.", "Two fingers under every strap. The harness must not slide sideways or come off over the head.")},
    {hl: "rings", labels: true, cap: L("Leđna alka je iza lopatica, prsna na sredini prsa.", "The back ring sits behind the shoulder blades, the chest ring in the middle of the chest.")}
  ]
});

const dogInner = () => { const s = window.mascotSVG ? window.mascotSVG("stand", {label: ""}) : ""; return s.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, ""); };
const glow = on => on ? ` filter="url(#hvGlow)"` : "";
function harness(f) {
  const hl = f.hl, w = 5.5, y = hl === "y" || hl === "rings";
  return `<g transform="translate(-14 0)${f.wrong ? " rotate(7 177 122)" : ""}" stroke-linecap="round" fill="none">
    <path d="M120 90C122 110 126 130 132 151" stroke="${C.strap}" stroke-width="${w}"${glow(hl === "fingers")}/>
    <path d="M177 127C172 138 164 146 150 150L132 151" stroke="${C.strap}" stroke-width="${w}"${glow(y)}/>
    <path d="M130 90C142 100 160 108 174 119" stroke="${C.strap}" stroke-width="${w}"${glow(y)}/>
    <rect x="106" y="83" width="26" height="9" rx="4.5" fill="${C.strap}" stroke="none"/>
    <circle cx="118" cy="80" r="4.6" stroke="${C.lime}" stroke-width="2.6"${glow(hl === "rings")}/>
    <circle cx="177" cy="122" r="4.6" stroke="${C.lime}" stroke-width="2.6"${glow(hl === "rings")}/></g>`;
}
const curve = (a, b, sag) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag]; return `M${a[0]} ${a[1]}Q${m[0]} ${m[1]} ${b[0]} ${b[1]}`; };
function hand(p, flip) {
  return `<g><path d="M${p[0] - 4} ${p[1] - 4}L${p[0] - (flip ? 44 : 40)} ${p[1] - (flip ? 34 : 46)}" stroke="${C.ink}" stroke-width="15" stroke-linecap="round"/>
    <circle cx="${p[0]}" cy="${p[1]}" r="9.5" fill="${C.skin}" stroke="${C.ink}" stroke-width="2"/></g>`;
}
function scene(f, kind) {
  const dx = f.dx || 0, rb = [RING.back[0] + dx, RING.back[1]], rc = [RING.chest[0] + dx, RING.chest[1]];
  const backSag = f.back === "slack" ? 26 : 8, frontSag = f.front === "taut" ? 3 : 26;
  const lw = k => f.hl === k ? 4.6 : 3.4, op = k => f.hl && f.hl !== k && (f.hl === "back" || f.hl === "front") ? .45 : 1;
  let s = `<defs><filter id="hvGlow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="2.6" flood-color="${C.lime}" flood-opacity="1"/></filter>
    <marker id="hvArr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${C.blue}"/></marker></defs>`;
  s += `<g transform="translate(${dx} 0)"><g>${dogInner()}</g>${harness(f)}</g>`;
  if (f.hl === "shoulder") s += `<g transform="translate(-14 0)"><ellipse cx="154" cy="112" rx="14" ry="19" fill="none" stroke="${C.blue}" stroke-width="2.4" stroke-dasharray="5 4"/><path d="M168 140l5 5 9-11" stroke="${C.blue}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
  if (f.hl === "fingers") s += `<g transform="translate(-14 0)"><rect x="112" y="112" width="18" height="7" rx="3.5" fill="${C.skin}" stroke="${C.ink}" stroke-width="1.4"/><rect x="113" y="120" width="18" height="7" rx="3.5" fill="${C.skin}" stroke="${C.ink}" stroke-width="1.4"/></g>
    <text x="40" y="122" font-size="12" font-weight="800" fill="${C.ink}">${L("2 prsta", "2 fingers")}</text>`;
  if (!f.noLead) {
    s += `<path d="${curve(rb, HAND.back, backSag)}" stroke="${C.coral}" stroke-width="${lw("back")}" fill="none" stroke-linecap="round" opacity="${op("back")}"${glow(f.hl === "back")}/>`;
    s += `<path d="${curve(rc, HAND.front, frontSag)}" stroke="${C.blue}" stroke-width="${lw("front")}" fill="none" stroke-linecap="round" opacity="${op("front")}"${glow(f.hl === "front")}/>`;
    s += hand(HAND.back) + hand(HAND.front, true);
  }
  if (f.labels) { const tb = L("leđna kopča: nosi", "back clip: carries"), tc = L("prsna kopča: signal", "chest clip: signals"), wb = 16 + tb.length * 6.6, wc = 16 + tc.length * 6.6, xc = 296 - wc;
    s += `<g font-size="11" font-weight="800"><rect x="84" y="6" width="${wb}" height="19" rx="9.5" fill="${C.coral}"/><text x="92" y="19" fill="#fff">${tb}</text>
    <path d="M104 25L104 74" stroke="${C.coral}" stroke-width="2"/>
    <rect x="${xc}" y="194" width="${wc}" height="19" rx="9.5" fill="${C.blue}"/><text x="${xc + 8}" y="207" fill="#fff">${tc}</text>
    <path d="M${xc + 14} 194L166 128" stroke="${C.blue}" stroke-width="2"/></g>`; }
  if (f.arrow) s += `<path d="M${186 + dx} 132q-12 20 -40 16" stroke="${C.blue}" stroke-width="2.6" fill="none" marker-end="url(#hvArr)"/>`;
  if (f.treat) s += `<g><circle cx="${214 + dx}" cy="92" r="4.2" fill="#b5651d" stroke="${C.ink}" stroke-width="1.2"/></g>`;
  if (f.say) s += `<g><rect x="62" y="4" width="44" height="24" rx="12" fill="${C.lime}" stroke="${C.ink}" stroke-width="1.6"/><text x="84" y="21" text-anchor="middle" font-size="14" font-weight="900" fill="${C.ink}">${f.say}</text></g>`;
  if (f.wrong || f.jerk) s += `<g stroke="${C.red}" stroke-width="5" stroke-linecap="round"><path d="M${200 + dx} 118l22 22M${222 + dx} 118l-22 22"/></g>`;
  return `<svg viewBox="0 0 300 220" role="img" aria-label="${L("Ham s dvije kopče i dvostruki povodac", "Harness with two clips and a double-ended lead")}">${s}</svg>`;
}

export function harnessViz(kind = "lead") {
  const F = FRAMES()[kind] || FRAMES().lead;
  return `<div class="hviz" data-hviz="${kind}"><div class="hstage">${scene(F[0], kind)}</div>
   <div class="cap"><span class="num">1</span><p aria-live="polite">${F[0].cap}</p><span class="ctl"><button data-h="prev" aria-label="${L("Prethodni korak", "Previous step")}">‹</button><button data-h="play" aria-label="${L("Pauza", "Pause")}">❚❚</button><button data-h="next" aria-label="${L("Sljedeći korak", "Next step")}">›</button></span></div>
   <div class="fdots">${F.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div></div>`;
}
const TIMERS = new Set();
export function stopHarnessViz() { TIMERS.forEach(t => clearInterval(t)); TIMERS.clear(); }
export function initHarnessViz(root) {
  (root || document).querySelectorAll(".hviz").forEach(el => {
    if (el._hv) return; el._hv = true;
    const kind = el.dataset.hviz, F = FRAMES()[kind] || FRAMES().lead, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = 0, timer = null;
    const show = n => { i = (n + F.length) % F.length; el.querySelector(".hstage").innerHTML = scene(F[i], kind); el.querySelector(".cap p").textContent = F[i].cap; el.querySelector(".num").textContent = i + 1;
      el.querySelectorAll(".fdots i").forEach((d, k) => d.className = k === i ? "on" : ""); };
    const stop = () => { if (timer) { clearInterval(timer); TIMERS.delete(timer); timer = null; } };
    const play = on => { stop(); if (on) { timer = setInterval(() => { if (!el.isConnected || !el.getClientRects().length) return stop(); show(i + 1); }, 3800); TIMERS.add(timer); }
      const b = el.querySelector('[data-h="play"]'); b.textContent = on ? "❚❚" : "▶"; b.setAttribute("aria-label", on ? L("Pauza", "Pause") : L("Pokreni", "Play")); };
    el.querySelector('[data-h="prev"]').onclick = () => { play(false); show(i - 1); };
    el.querySelector('[data-h="next"]').onclick = () => { play(false); show(i + 1); };
    el.querySelector('[data-h="play"]').onclick = () => play(!timer);
    play(!reduce);
  });
}
