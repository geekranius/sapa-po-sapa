// Znak „Šapa po šapa” / „Paw to Paw” (viewBox 0 0 120 120). Generator ikona: node tools/brand/build.mjs [--png]
export const N = "#1B2541", C = "#FF684F", W = "#FFFDF7";
const HEART = "M0 9.2C-1.7 7.8-10.4 2.3-10.4-3.7-10.4-7.3-7.7-9.8-4.7-9.8-2.7-9.8-.9-8.6 0-6.9.9-8.6 2.7-9.8 4.7-9.8 7.7-9.8 10.4-7.3 10.4-3.7 10.4 2.3 1.7 7.8 0 9.2Z";
/* Znak: šapa sa četiri prsta, jastučić je koraljno srce s otkucajem i svijetlim rubom (ljubav, zdravlje).
   ink = prsti, rub srca i otkucaj na tamnoj podlozi; na svijetloj je rub iste boje kao prsti. */
export function mark(o = {}) {
  const k = Object.assign({ink: N, heart: C, hi: W}, o);
  const toe = (x, y, rx, ry, r) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="${k.ink}"></ellipse>`;
  return toe(14, 47, 10, 13, -24) + toe(42, 21, 11.5, 15, -7) + toe(78, 21, 11.5, 15, 7) + toe(106, 47, 10, 13, 24)
    + `<path d="${HEART}" transform="translate(60 79) scale(3)" fill="${k.ink}" stroke="${k.ink}" stroke-width="3.4" stroke-linejoin="round"></path>`
    + `<path d="${HEART}" transform="translate(60 79) scale(3)" fill="${k.heart}"></path>`
    + `<path d="M33 76H48L54 65L63 90L70 71L74 76H87" fill="none" stroke="${k.hi}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"></path>`;
}
export function lockup(name, o = {}) {
  const k = Object.assign({ink: N, hi: W, text: N, w: 560}, o);
  return `<svg width="${k.w}" height="130" viewBox="0 0 ${k.w} 130" role="img" aria-label="${name}">
  <g transform="translate(4 5)">${mark(k)}</g>
  <text x="142" y="86" font-family="Nunito, sans-serif" font-weight="900" font-size="60" letter-spacing="-1.4" fill="${k.text}">${name}</text></svg>`;
}
