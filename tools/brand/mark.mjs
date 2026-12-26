// Znak „Šapa po šapa” / „Paw to Paw” (viewBox 0 0 120 120). Generator ikona: node tools/brand/build.mjs [--png]
export const N = "#1B2541", C = "#FF684F", W = "#FFFDF7", L = "#D4EE3C";
const f = n => +n.toFixed(2);
const HEART = "M0 9.2C-1.7 7.8-10.4 2.3-10.4-3.7-10.4-7.3-7.7-9.8-4.7-9.8-2.7-9.8-.9-8.6 0-6.9.9-8.6 2.7-9.8 4.7-9.8 7.7-9.8 10.4-7.3 10.4-3.7 10.4 2.3 1.7 7.8 0 9.2Z";
const STAR = r => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .5 : r; d += (i ? "L" : "M") + f(rr * Math.cos(a)) + " " + f(rr * Math.sin(a)); } return d + "Z"; };
const pinD = (r, tip) => { const k = .5523 * r; return `M0 ${tip}C${f(-r * .3)} ${f(tip * .7)} ${-r} ${f(r * .62)} ${-r} 0C${-r} ${f(-k)} ${f(-k)} ${-r} 0 ${-r}C${f(k)} ${-r} ${r} ${f(-k)} ${r} 0C${r} ${f(r * .62)} ${f(r * .3)} ${f(tip * .7)} 0 ${tip}Z`; };
const ICON = {
  pin: (s, ink, hole) => `<path d="${pinD(8.6 * s, 13.4 * s)}" transform="translate(0 ${-2.4 * s})" fill="${ink}"></path><circle cx="0" cy="${-2.4 * s}" r="${3.3 * s}" fill="${hole}"></circle>`,
  kost: (s, ink) => `<g fill="${ink}"><rect x="${-3.6 * s}" y="${-9 * s}" width="${7.2 * s}" height="${18 * s}" rx="${2 * s}"></rect>${[[-3.9, -9.6], [3.9, -9.6], [-3.9, 9.6], [3.9, 9.6]].map(([x, y]) => `<circle cx="${f(x * s)}" cy="${f(y * s)}" r="${f(4.6 * s)}"></circle>`).join("")}</g>`,
  loptica: (s, ink, hole) => `<circle r="${f(10.6 * s)}" fill="${ink}"></circle><path d="M${f(-7.6 * s)} ${f(-7.4 * s)}C${f(-2.4 * s)} ${f(-3 * s)} ${f(-2.4 * s)} ${f(3 * s)} ${f(-7.6 * s)} ${f(7.4 * s)}M${f(7.6 * s)} ${f(-7.4 * s)}C${f(2.4 * s)} ${f(-3 * s)} ${f(2.4 * s)} ${f(3 * s)} ${f(7.6 * s)} ${f(7.4 * s)}" fill="none" stroke="${hole}" stroke-width="${f(2.1 * s)}" stroke-linecap="round"></path>`,
  zvjezdica: (s, ink) => `<path d="${STAR(11 * s)}" fill="${ink}" stroke="${ink}" stroke-width="${f(5 * s)}" stroke-linejoin="round"></path>`
};
/* Znak: srce-jastučić s otkucajem (ljubav, zdravlje), u prstima pin (praćenje), kost (hrana), loptica (igra, šetnja), zvjezdica (dresura).
   Obris je uvijek šapa; ikone se vide kad je znak veći. */
export function mark(o = {}) {
  const k = Object.assign({ink: N, acc: C, hi: W, heart: C, ox: 0, oy: 0}, o), cx = 60 + k.ox, cy = 71 + k.oy, R = 44;
  const toes = [["pin", 206, 10.6, 13.2, -30, .62], ["kost", 247, 11.4, 14.2, -12, .6], ["loptica", 293, 12.2, 15.2, 12, .66], ["zvjezdica", 334, 13, 16.2, 30, .7]].map(([n, a, rx, ry, rot, sc]) => {
    const t = a * Math.PI / 180, x = f(cx + R * Math.cos(t)), y = f(cy + R * Math.sin(t)), last = n === "zvjezdica";
    const bean = k.mono ? k.ink : last ? k.acc : k.ink, ic = k.mono ? k.hi : k.hi;
    return `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="${bean}"></ellipse><g transform="rotate(${-rot * .6})">${ICON[n](sc, ic, bean)}</g></g>`; }).join("");
  const hc = k.mono ? k.ink : k.heart;
  const heart = `<path d="${HEART}" transform="translate(${cx} ${cy + 16}) scale(2.62)" fill="${hc}"></path>`;
  const pulse = `<path d="M${cx - 19} ${cy + 14}h8.6l3.4-7.2 5.2 14 4.4-10.2 2.6 3.2h13.8" fill="none" stroke="${k.hi}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"></path>`;
  return toes + heart + pulse;
}
export function lockup(name, o = {}) {
  const k = Object.assign({ink: N, acc: C, hi: W, text: N, w: 560}, o), tw = k.w - 150;
  return `<svg width="${k.w}" height="150" viewBox="0 0 ${k.w} 150" role="img" aria-label="${name}">
  <g transform="translate(4 2)">${mark(k)}</g>
  <text x="140" y="86" font-family="Nunito, sans-serif" font-weight="900" font-size="56" letter-spacing="-1.4" fill="${k.text}">${name}</text>
  <path d="M64 114c6 15 30 20 54 18 60-5 180-4 ${tw - 40} -2" fill="none" stroke="${k.ink}" stroke-width="4.5" stroke-linecap="round"></path>
  <ellipse cx="${118 + tw - 26}" cy="128" rx="13" ry="7.5" fill="none" stroke="${k.ink}" stroke-width="4.5"></ellipse></svg>`;
}
