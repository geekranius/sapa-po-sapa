/* Maskota „Šapa po šapa”: ravna ilustracija psa (sjedi, stoji, leži) za velike prikaze bez određenog psa (dobrodošlica).
   window.mascotSVG(poza, {coat, dark, light, cls, label}) → <svg>. viewBox 240×220, pas gleda udesno. */
(() => {
const DOGC = {coat: "#C98B4E", dark: "#9A6234", light: "#F3DFC2", ink: "#1B2541", coral: "#FF6A47", lime: "#D4EE3C"};
const head = (c, x, y) => `<g transform="translate(${x} ${y})">
  <path d="M-30 4c0-20 14-34 32-34 16 0 28 10 31 24l3 8c10 0 20 4 24 10 4 8 0 18-8 21-6 2-14 2-22 1-6 8-16 12-28 11C-20 44-30 26-30 4z" fill="${c.coat}"></path>
  <path d="M8 24c8-4 20-6 30-5 10 1 18 5 21 9 3 7-1 14-8 16-12 3-30 1-40-4-6-3-8-12-3-16z" fill="${c.light}"></path>
  <ellipse cx="55" cy="21" rx="7.5" ry="6" fill="${c.ink}"></ellipse><ellipse cx="53" cy="19" rx="2.2" ry="1.4" fill="#fff" opacity=".7"></ellipse>
  <path d="M30 40c6 4 16 4 22-2" fill="none" stroke="${c.ink}" stroke-width="3" stroke-linecap="round"></path>
  <path d="M40 42c0 8 3 13 8 13s7-6 5-13" fill="${c.coral}"></path>
  <circle cx="16" cy="6" r="4.6" fill="${c.ink}"></circle><circle cx="17.4" cy="4.6" r="1.4" fill="#fff"></circle>
  <path d="M8-6c4-3 10-3 14 0" fill="none" stroke="${c.dark}" stroke-width="2.6" stroke-linecap="round"></path>
  <path d="M-14-26c-14-2-24 12-23 32 1 18 8 30 17 30 8 0 12-10 12-24 0-16-1-34-6-38z" fill="${c.dark}"></path></g>`;
const collar = (c, x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-16-6c8 10 24 12 34 2" fill="none" stroke="${c.coral}" stroke-width="8" stroke-linecap="round"></path><circle cx="4" cy="9" r="5.5" fill="${c.lime}" stroke="${c.ink}" stroke-width="1.6"></circle></g>`;
const DOG = {
  sit: (c = DOGC) => `<ellipse cx="118" cy="206" rx="80" ry="7" fill="${c.ink}" opacity=".1"></ellipse>
  <path class="tail" d="M76 200c-34 4-50-8-42-22" fill="none" stroke="${c.dark}" stroke-width="11" stroke-linecap="round"></path>
  <path d="M60 186c-6-44 18-86 58-104 16-7 32 0 36 14 6 22 6 60-2 102l-86 2c-4-4-6-8-6-14z" fill="${c.coat}"></path>
  <ellipse cx="88" cy="170" rx="38" ry="33" fill="${c.coat}"></ellipse>
  <path d="M68 160c4-18 18-28 34-26" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" opacity=".35"></path>
  <ellipse cx="112" cy="200" rx="22" ry="7.5" fill="${c.coat}"></ellipse><path d="M122 196v8M128 196v7" stroke="${c.dark}" stroke-width="2" stroke-linecap="round" opacity=".5"></path>
  <rect x="128" y="136" width="15" height="66" rx="7.5" fill="${c.dark}"></rect><ellipse cx="139" cy="201" rx="11" ry="6" fill="${c.dark}"></ellipse>
  <path d="M136 98c14 6 18 40 10 66-8-14-14-44-10-66z" fill="${c.light}"></path>
  <rect x="144" y="132" width="16" height="70" rx="8" fill="${c.coat}"></rect><ellipse cx="156" cy="201" rx="12" ry="6.5" fill="${c.coat}"></ellipse>
  <path d="M152 197v7M158 197v7" stroke="${c.dark}" stroke-width="2" stroke-linecap="round" opacity=".5"></path>
  ${head(c, 150, 58)}${collar(c, 138, 106, -12)}`,
  stand: (c = DOGC) => `<g transform="translate(-14 0)"><ellipse cx="120" cy="206" rx="92" ry="7" fill="${c.ink}" opacity=".1"></ellipse>
  <path class="tail" d="M54 104c-20-6-28-26-22-40" fill="none" stroke="${c.dark}" stroke-width="11" stroke-linecap="round"></path>
  <rect x="64" y="128" width="15" height="74" rx="7.5" fill="${c.dark}"></rect><rect x="150" y="128" width="15" height="74" rx="7.5" fill="${c.dark}"></rect>
  <ellipse cx="74" cy="201" rx="10" ry="5.5" fill="${c.dark}"></ellipse><ellipse cx="161" cy="201" rx="10" ry="5.5" fill="${c.dark}"></ellipse>
  <path d="M50 120c0-22 18-34 46-34h52c18 0 30 14 30 34 0 18-12 30-30 30H86c-22 0-36-10-36-30z" fill="${c.coat}"></path>
  <path d="M60 116c6 18 20 30 30 34-8 4-24 2-32-8-6-8-4-20 2-26z" fill="${c.coat}"></path>
  <path d="M168 104c10 8 12 30 2 44-6-14-8-30-2-44z" fill="${c.light}"></path>
  <rect x="78" y="126" width="16" height="76" rx="8" fill="${c.coat}"></rect><rect x="164" y="126" width="16" height="76" rx="8" fill="${c.coat}"></rect>
  <ellipse cx="89" cy="201" rx="11" ry="6" fill="${c.coat}"></ellipse><ellipse cx="176" cy="201" rx="11" ry="6" fill="${c.coat}"></ellipse>
  <path d="M158 112c4-22 14-34 28-34l6 30c-6 10-16 16-34 18z" fill="${c.coat}"></path>${head(c, 180, 58)}${collar(c, 168, 106, -24)}</g>`,
  down: (c = DOGC) => `<ellipse cx="124" cy="206" rx="100" ry="7" fill="${c.ink}" opacity=".1"></ellipse>
  <path class="tail" d="M46 196c-26 2-36-10-28-20" fill="none" stroke="${c.dark}" stroke-width="11" stroke-linecap="round"></path>
  <path d="M40 186c0-26 24-46 60-46h44c22 0 36 14 36 32v28H48c-6 0-8-6-8-14z" fill="${c.coat}"></path>
  <ellipse cx="74" cy="178" rx="34" ry="26" fill="${c.coat}"></ellipse>
  <ellipse cx="100" cy="200" rx="24" ry="7" fill="${c.coat}"></ellipse>
  <rect x="150" y="184" width="68" height="15" rx="7.5" fill="${c.dark}"></rect><ellipse cx="214" cy="192" rx="10" ry="7" fill="${c.dark}"></ellipse>
  <rect x="158" y="191" width="72" height="15" rx="7.5" fill="${c.coat}"></rect><ellipse cx="226" cy="199" rx="11" ry="7.5" fill="${c.coat}"></ellipse>
  <path d="M164 130c12 8 14 34 4 50-6-16-8-34-4-50z" fill="${c.light}"></path>
  <path d="M150 150c2-20 12-32 28-34l8 28c-8 10-18 14-36 16z" fill="${c.coat}"></path>${head(c, 172, 88)}${collar(c, 160, 136, -22)}`
};

window.mascotSVG = (pose = "sit", o = {}) => {
  const c = Object.assign({}, DOGC, o.coat ? {coat: o.coat} : {}, o.dark ? {dark: o.dark} : {}, o.light ? {light: o.light} : {});
  return `<svg viewBox="0 0 240 220" class="mascot ${o.cls || ""}" role="img" aria-label="${o.label || "Pas"}">${(DOG[pose] || DOG.sit)(c)}</svg>`;
};
})();
