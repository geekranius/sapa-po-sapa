/* Crteži za strahove (#strahovi): ljestve stresa, prag udaljenosti i pojačavanje zvuka. Isti stil kao care-art.js. */
import { L } from "./i18n.js";
import { esc } from "./core.js";
import { arrow, cross, tick, artFigure } from "./care-art.js";

const INK = "#16213a", OK = "#2fa36b", AMB = "#f0a63c", RED = "#e0413f", MID = "#e8743b";
const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 11.5}" font-weight="800" fill="${o.c || INK}" text-anchor="${o.a || "start"}">${esc(s)}</text>`;
/* pas odozgo: glava prema desno */
const dog = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="17" ry="8.5" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M-16 0q-9-1-12-7" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="19" rx="9" ry="7.5" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M14-6l-3-5M14 6l-3 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="28" r="2.2" fill="${INK}"/></g>`;
const STAIR = [[OK, "Miran: meko tijelo, jede, njuška", "Calm: soft body, eats, sniffs"], ["#8bb54a", "Okrene glavu, obliže se, zijevne", "Looks away, licks lips, yawns"], [AMB, "Uši natrag, spušten, podvijen rep", "Ears back, crouching, tail tucked"], [MID, "Ukoči se, skriva se, ne uzima hranu", "Freezes, hides, refuses food"], [RED, "Reži, škljocne ili bježi u panici", "Growls, snaps or bolts in panic"]];

const ART = {
  ljestve: {cap: ["Ljestve stresa: pomozi dok je pas na prve dvije stepenice. Na gornjima više ne može učiti, samo se spašava.", "The ladder of stress: help while your dog is on the first two rungs. Higher up they can’t learn, only try to stay safe."],
    svg: () => STAIR.map(([c, hr, en], i) => `<rect x="${12 + i * 13}" y="${160 - i * 36}" width="${296 - i * 13}" height="30" rx="9" fill="${c}"/>${txt(24 + i * 13, 179.5 - i * 36, L(hr, en), {c: i === 2 || i === 1 ? INK : "#fff", s: 12})}`).join("") + `<g class="cpulse">${tick(298, 175, 8)}${tick(298, 139, 8)}</g>${cross(298, 31, 8)}`, tags: []},
  prag: {cap: ["Radi u zelenoj zoni: pas okidač vidi, ali može jesti i slušati te. U žutoj se napne, u crvenoj više ne uči.", "Work in the green zone: your dog sees the trigger but can eat and listen. In the amber zone they tense up, in the red one they stop learning."],
    svg: () => `<circle cx="284" cy="96" r="268" fill="#d8efd9"/><circle cx="284" cy="96" r="158" fill="#fbe3b4"/><circle cx="284" cy="96" r="80" fill="#f6b9ac"/><g class="cpulse"><circle cx="284" cy="96" r="15" fill="${RED}"/></g><text x="284" y="102" text-anchor="middle" font-size="18" font-weight="900" fill="#fff">!</text>${dog(62, 96, "#d9a35c")}${dog(158, 96, "#d9a35c", .92)}${dog(222, 96, "#d9a35c", .84)}${tick(62, 70)}${cross(222, 70)}${arrow("M22 150H104", OK)}`,
    tags: [[14, 30, 60, 62, "Miran, jede", "Calm, eats", "start", OK], [104, 184, 158, 108, "Napet, ukočen", "Tense, stiff", "start", "#8a5300"], [308, 30, 226, 62, "Preblizu", "Too close", "end", RED]]},
  glasnoca: {cap: ["Zvuk pojačavaj sitnim koracima, tek nakon tri mirna puta. Ako se pas napne, vrati se korak natrag i ondje ostani neko vrijeme.", "Turn the sound up in tiny steps, only after three calm goes. If your dog tenses up, go back a step and stay there for a while."],
    svg: () => { const h = [16, 30, 46, 62, 46, 62, 82, 104], c = i => i === 3 ? RED : i === 4 ? AMB : OK; return h.map((v, i) => `<rect x="${22 + i * 36}" y="${164 - v}" width="26" height="${v}" rx="7" fill="${c(i)}"/>${txt(35 + i * 36, 184, String(i + 1) + ".", {a: "middle"})}`).join("") + arrow("M140 88C152 76 166 80 176 104", "#ff6b4a"); },
    tags: [[12, 104, 34, 146, "Jedva čujno", "Barely audible"], [96, 58, 142, 100, "Napeo se", "Tensed up", "start", RED], [196, 34, 178, 116, "Korak natrag", "One step back", "start", "#8a5300"]]}
};
export const fearArt = id => ART[id] ? artFigure(id, ART[id]) : "";
