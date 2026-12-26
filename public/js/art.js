/* Ilustracije: geometrijski pas u pozama + rekviziti + ikone */
{
let uid = 0;
const hex = h => { h = (h||"#b07a45").replace("#",""); if (h.length===3) h=h.split("").map(x=>x+x).join(""); const n=parseInt(h,16); return [n>>16&255,n>>8&255,n&255]; };
const mix = (h, t, a) => { const c=hex(h), d=hex(t); return "rgb("+c.map((v,i)=>Math.round(v+(d[i]-v)*a)).join(",")+")"; };
const isLight = h => { const [r,g,b]=hex(h); return (r*299+g*587+b*114)/1000 > 200; };

function ear(type, x, y, d) {
  if (type==="prick") return `<path d="M${x-12} ${y-12} L${x-6} ${y-40} L${x+6} ${y-16} Z" fill="${d}"/>`;
  if (type==="half") return `<path d="M${x-12} ${y-12} L${x-5} ${y-34} L${x+4} ${y-30} L${x+6} ${y-16} Z" fill="${d}"/>`;
  if (type==="fold") return `<path d="M${x-12} ${y-14} Q${x-2} ${y-34} ${x+10} ${y-16} Q${x} ${y-12} ${x-4} ${y-4} Z" fill="${d}"/>`;
  if (type==="long") return `<ellipse cx="${x-10}" cy="${y+12}" rx="8" ry="22" transform="rotate(12 ${x-10} ${y+12})" fill="${d}"/>`;
  return `<ellipse cx="${x-9}" cy="${y+5}" rx="8" ry="15" transform="rotate(18 ${x-9} ${y+5})" fill="${d}"/>`;
}
function head(x, y, c, l, d, earT, down) {
  const sx = x+20, sy = y+(down?10:8);
  return `${ear(earT,x,y,d)}<circle cx="${x}" cy="${y}" r="20" fill="${c}"/>
  <path d="M${x-16} ${y-8} A20 20 0 0 1 ${x+12} ${y-16}" stroke="${l}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
  <ellipse cx="${sx}" cy="${sy}" rx="14" ry="10" fill="${l}"/>
  <circle cx="${sx+12}" cy="${sy-4}" r="4.6" fill="#1b1b22"/>
  <path d="M${sx-2} ${sy+5} q5 4 10 0" stroke="#1b1b22" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <circle cx="${x+6}" cy="${y-6}" r="3.2" fill="#1b1b22"/><circle cx="${x+7}" cy="${y-7}" r="1" fill="#fff"/>`;
}
function tail(type, x, y, c) {
  const p = type==="curl" ? `M${x} ${y} Q${x-22} ${y-30} ${x+2} ${y-32} Q${x+22} ${y-30} ${x+14} ${y-10}`
          : type==="up" ? `M${x} ${y} Q${x-10} ${y-24} ${x-4} ${y-40}`
          : `M${x} ${y} Q${x-20} ${y+10} ${x-24} ${y+34}`;
  return `<g class="tail" style="transform-origin:${x}px ${y}px"><path d="${p}" stroke="${c}" stroke-width="10" fill="none" stroke-linecap="round"/></g>`;
}
function leg(x, y, h, c, ang, paw) {
  return `<g transform="rotate(${ang} ${x+7} ${y})"><rect x="${x}" y="${y}" width="14" height="${h}" rx="7" fill="${c}"/><ellipse cx="${x+8}" cy="${y+h-3}" rx="9" ry="5" fill="${paw}"/></g>`;
}
function prop(p, pose) {
  const R = window.PROPS, hx = pose==="down" ? 192 : pose==="sit" ? 178 : 200;
  const arm = (T, g) => { const S = [262, 20], W = R.sub(T, R.gripOffset(g, Math.atan2(T[1] - S[1], T[0] - S[0]))), E = R.lerp(S, W, .55), ang = Math.atan2(W[1] - E[1], W[0] - E[0]);
    return `<path d="M${S[0]} ${S[1]} L${W[0].toFixed(1)} ${W[1].toFixed(1)}" stroke="${R.C.shirtD}" stroke-width="10.6" stroke-linecap="round"/><path d="M${S[0]} ${S[1]} L${R.lerp(S, W, .8).map(v => v.toFixed(1)).join(" ")}" stroke="${R.C.shirt}" stroke-width="9" stroke-linecap="round"/><path d="M${R.lerp(S, W, .78).map(v => v.toFixed(1)).join(" ")} L${W[0].toFixed(1)} ${W[1].toFixed(1)}" stroke="${R.C.skin}" stroke-width="6.4" stroke-linecap="round"/>` + R.hand(g, W, ang); };
  switch (p) {
    case "treat": return R.treat(204, 139, .95, 10) + R.treat(217, 140, .9, -16) + R.treat(210, 134.5, .85, 28);
    case "hand": return arm(pose==="down" ? [206, 100] : pose==="sit" ? [190, 50] : [204, 56], "lure");
    case "mat": return R.BACK.mat();
    case "bowl": return R.BACK.bowl();
    case "door": return R.BACK.door();
    case "ball": return R.ball(218, 135, 7);
    case "leash": { const nx = pose==="sit"?146:pose==="down"?158:166, ny = pose==="sit"?66:pose==="down"?104:70; return R.leash([nx, ny], [238, 14], 28); }
    case "person": return R.person({x: 214, c: 0}).svg;
    case "muzzle": { const sx = pose==="sit"?176:pose==="down"?190:198, sy = pose==="sit"?58:pose==="down"?100:60;
      return `<g stroke="var(--ink2)" stroke-width="2.2" fill="none"><ellipse cx="${sx+4}" cy="${sy}" rx="17" ry="12"/><path d="M${sx-8} ${sy-10}v20M${sx+4} ${sy-12}v24M${sx+15} ${sy-8}v16M${sx-12} ${sy-6} L${sx-30} ${sy-22}"/></g>`; }
    case "car": return R.BACK.car();
    case "rope": return R.rope([hx + 10, pose==="sit"?64:68], [238, 78], 14);
    case "grass": return R.BACK.grass();
    case "crate": return R.BACK.crate();
  }
  return "";
}
const BACK = {mat:1,door:1,car:1,crate:1};
window.dogProp = prop; window.dogPropBack = BACK;

window.dogSVG = window.dogSVGv1 = function (o) {
  o = o || {}; const pose = o.pose||"stand", c = o.coat||"#b07a45";
  const light = isLight(c);
  const d = mix(c, light?"#7d7a72":"#000", light?.35:.32), l = mix(c, "#fff", light?.6:.28), far = mix(c, light?"#8a867c":"#000", light?.45:.42);
  const earT = o.ears||"flop", tailT = o.tail||"low", id = "dg"+(++uid);
  const sc = o.scale||1, ang = pose==="run"?26:pose==="walk"?12:0;
  let body = "";
  if (pose==="sit") {
    body = `${tail("low",86,130,c)}
    ${leg(150,104,38,far,0,d)}
    <circle cx="106" cy="112" r="30" fill="${c}"/><ellipse cx="96" cy="140" rx="18" ry="6" fill="${d}"/>
    <ellipse cx="136" cy="94" rx="22" ry="36" transform="rotate(-14 136 94)" fill="${c}"/>
    <path d="M120 66 Q130 58 146 62" stroke="${l}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="112" cy="122" rx="22" ry="12" fill="${d}" opacity=".45"/>
    ${leg(136,104,38,c,0,l)}
    ${head(156,48,c,l,d,earT)}`;
  } else if (pose==="down") {
    body = `${tail("low",64,118,c)}
    <rect x="150" y="122" width="52" height="12" rx="6" fill="${far}"/>
    <ellipse cx="118" cy="116" rx="58" ry="22" fill="${c}"/><circle cx="82" cy="116" r="24" fill="${c}"/>
    <ellipse cx="114" cy="130" rx="50" ry="8" fill="${d}" opacity=".45"/>
    <path d="M70 98 Q114 84 156 98" stroke="${l}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    <rect x="146" y="130" width="56" height="12" rx="6" fill="${c}"/><ellipse cx="198" cy="136" rx="9" ry="6" fill="${l}"/>
    <ellipse cx="160" cy="104" rx="15" ry="20" transform="rotate(30 160 104)" fill="${c}"/>
    ${head(170,88,c,l,d,earT)}`;
  } else {
    const sniff = pose==="sniff";
    const hx = sniff?184:178, hy = sniff?98:50;
    body = `${tail(tailT,68,86,c)}
    ${leg(82,94,46,far,-ang,d)}${leg(146,94,46,far,ang,d)}
    <ellipse cx="116" cy="92" rx="54" ry="27" fill="${c}"/>
    <clipPath id="${id}"><ellipse cx="116" cy="92" rx="54" ry="27"/></clipPath>
    <ellipse cx="116" cy="114" rx="56" ry="14" fill="${d}" opacity=".45" clip-path="url(#${id})"/>
    <path d="M74 78 Q116 60 158 76" stroke="${l}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
    ${leg(92,98,44,c,ang,l)}${leg(154,98,44,c,-ang,l)}
    <ellipse cx="${sniff?166:162}" cy="${sniff?92:72}" rx="16" ry="24" transform="rotate(${sniff?-50:30} ${sniff?166:162} ${sniff?92:72})" fill="${c}"/>
    ${head(hx,hy,c,l,d,earT,sniff)}`;
  }
  const p = o.prop ? prop(o.prop, pose) : "";
  const g = `<g transform="translate(${120*(1-sc)} ${142*(1-sc)}) scale(${sc})">${body}</g>`;
  return `<svg viewBox="0 0 240 156" class="dog ${o.cls||""}" role="img" aria-label="${o.label||"Ilustracija psa"}" preserveAspectRatio="xMidYMax meet">
  <ellipse cx="124" cy="143" rx="${78*sc}" ry="6" fill="#000" opacity=".1"/>
  ${BACK[o.prop]?p:""}${g}${BACK[o.prop]?"":p}</svg>`;
};

const IC = {
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
  map:'<path d="M9 4l-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  battery:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3"/><path d="M6 10v4M9 10v4" />',
  share:'<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  wifi:'<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
  bt:'<path d="M7 7l10 10-5 4V3l5 4L7 17"/>',
  usb:'<path d="M12 3v14M9 6l3-3 3 3M7 11v3l5 3M17 9v3l-5 3"/><circle cx="12" cy="19" r="2"/>',
  sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  download:'<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  paste:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  key:'<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 6l3 3M14 8l2 2"/>',
  plug:'<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  home:'<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>',
  train:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1 1-1.1 1.9M12 16.6v.4"/>',
  book:'<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zM4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
  chart:'<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', back:'<path d="M15 5l-7 7 7 7"/>', next:'<path d="M9 5l7 7-7 7"/>',
  star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  flame:'<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.7-8.3.6 1.9 1.6 3 2.9 3.7.3-2.6 1.4-4.8 3.4-6.7-.1 3.3 3 5.6 3 10.6 0 4-2.6 6.9-6.5 6.9z"/>',
  filter:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  tag:'<path d="M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.3"/>',
  speaker:'<path d="M4 9.5h4l5-4.5v14l-5-4.5H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  mute:'<path d="M4 9.5h4l5-4.5v14l-5-4.5H4zM17 9.5l4 5M21 9.5l-4 5"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9.5 2.5h5"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  paw:'<ellipse cx="12" cy="16" rx="4.5" ry="3.6"/><circle cx="6.3" cy="10.5" r="1.9"/><circle cx="10" cy="6.8" r="1.9"/><circle cx="14" cy="6.8" r="1.9"/><circle cx="17.7" cy="10.5" r="1.9"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  alert:'<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  qr:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M20 18v2h-6v-2M18 17v1"/>',
  phone:'<path d="M6 3h3l2 5-2.5 1.6a11 11 0 0 0 5.9 5.9L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  steth:'<path d="M6 3H4v6a5 5 0 0 0 10 0V3h-2M9 14v2a5 5 0 0 0 10 0v-3"/><circle cx="19" cy="11" r="2"/>',
  send:'<path d="M4 12l16-7-6 16-3-7z"/>',
  news:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',
  play:'<path d="M8 5v14l11-7z" fill="currentColor"/>', pause:'<path d="M8 5v14M16 5v14"/>',
  yt:'<path d="M9.5 8v8l7-4z" fill="currentColor" stroke="none"/>',
  ext:'<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  dl:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  walk:'<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6 3 3v3M9 10l3-2 3 3 3 1M12 8l-1.5 5"/>',
  food:'<path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-2 2-2 2-4M12 7c0-2 2-2 2-4"/>',
  drop:'<path d="M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/>', heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>',
  cloud:'<path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
  cart:'<path d="M3 4h2.5l2.2 11h10l2-8H6.3"/><circle cx="9" cy="19" r="1.6"/><circle cx="16.5" cy="19" r="1.6"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>',
  scale:'<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 9a5 5 0 0 1 8 0l-3 3"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>',
  doc:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
  pin:'<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  sync:'<path d="M20 11a8 8 0 0 0-14-5l-2 2M4 13a8 8 0 0 0 14 5l2-2M4 4v4h4M20 20v-4h-4"/>', gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5"/>'
};
/* Ikone odjeljaka u stilu identiteta (Više, brze radnje): .a koraljni obris, .f koraljna ispuna, .w bijela ispuna.
   Ključ je adresa stranice; bez vlastite ikone crta se obična (window.ic). */
const BIC = {
  pratitelj:'<path d="M5 9.5C5 6 8 4 12 4s7 2 7 5.5V14c0 3.7-3 6-7 6s-7-2.3-7-6z"/><path class="a" d="M5.2 8C3 8.5 2.5 11 3 13.5M18.8 8c2.2.5 2.700 3 2.2 5.5"/><path d="M9 10.5v.2M15 10.5v.2"/><path class="f" d="M10 13.5h4l-2 2.3z"/>',
  vodic:'<circle cx="12" cy="12" r="9"/><path class="a" d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z"/>',
  favoriti:'<path class="f" d="M12 20.5S3.50 15.50 3.50 9.3C3.50 6.40 5.70 4.50 8 4.5c1.70 0 3.2.9 4 2.4.8-1.50 2.3-2.40 4-2.40 2.30 0 4.50 1.90 4.50 4.80 0 6.2-8.50 11.2-8.50 11.2z"/><path d="M12 20.5S3.50 15.50 3.50 9.3C3.50 6.40 5.70 4.50 8 4.5c1.70 0 3.2.9 4 2.4.8-1.50 2.3-2.40 4-2.40 2.30 0 4.50 1.90 4.50 4.80 0 6.2-8.50 11.2-8.50 11.2z"/>',
  pracenje:'<path d="M12 21s-7-6.3-7-11.5a7 7 0 0 1 14 0C19 14.7 12 21 12 21z"/><circle class="f" cx="12" cy="9.5" r="2.8"/>',
  igra:'<circle cx="12" cy="12" r="9"/><path class="f" d="M9.8 7.8v8.4l6.7-4.2z"/>',
  hrana:'<path d="M3.5 11.5h17l-2 8h-13z"/><circle class="f" cx="8.5" cy="8.3" r="1.7"/><circle class="f" cx="12" cy="5.8" r="1.7"/><circle class="f" cx="15.5" cy="8.3" r="1.7"/>',
  kupnja:'<path d="M3 4h2.5l2.3 11h10l2.2-8H6.2"/><circle class="f" cx="9" cy="19.3" r="1.9"/><circle class="f" cx="16.5" cy="19.3" r="1.9"/>',
  kartice:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path class="a" d="M3.9 10h16.2"/><path d="M7 14.7h4"/>',
  kliker:'<g transform="rotate(35 11 13.5)"><rect x="6.8" y="6" width="8.4" height="15" rx="4.2"/><circle class="f" cx="11" cy="10.3" r="2.3"/><path d="M11 16.3v1"/></g><path class="a" d="M16.5 2.5l.3 2M20.7 4.5l-1.5 1.6M22 9l-2-.2"/>',
  pucnjava:'<path class="a" d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/><circle class="w" cx="12" cy="12" r="1.5"/>',
  higijena:'<path d="M12 3.5s6.5 6.8 6.5 11a6.5 6.5 0 0 1-13 0c0-4.2 6.5-11 6.5-11z"/><path class="a" d="M12 17.7a3.3 3.3 0 0 0 3.3-3.3"/>',
  strahovi:'<path d="M12 3l7.5 2.8v5.7c0 4.6-3.1 7.7-7.5 9.5-4.4-1.8-7.5-4.9-7.5-9.5V5.8z"/><path class="f" d="M12 16.2s-4-2.4-4-5.2c0-1.5 1-2.4 2.1-2.4.8 0 1.5.4 1.9 1.1.4-.7 1.1-1.1 1.9-1.1 1.1 0 2.1.9 2.1 2.4 0 2.8-4 5.2-4 5.2z"/>',
  zdravlje:'<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 7.5V6A2 2 0 0 1 10.5 4h3a2 2 0 0 1 2 2v1.5"/><path class="f" d="M10.6 10.3h2.8V12.4h2.1v2.8h-2.1v2.1h-2.8v-2.1H8.5v-2.8h2.1z"/>',
  veterinari:'<path d="M6 3H4v6a5 5 0 0 0 10 0V3h-2M9 14v2a5 5 0 0 0 10 0v-2.5"/><circle class="f" cx="19" cy="11" r="2.6"/>',
  podsjetnici:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4"/><path class="a" d="M8.3 13.3l2.6 2.6 4.8-5"/>',
  problemi:'<circle cx="12" cy="12" r="9"/><path class="a" d="M9.5 9.3a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1 1-1.1 1.9M12 16.7v.2"/>',
  znanje:'<path d="M12 6.5C10 4.8 7 4.3 3 4.5v14c4-.2 7 .3 9 2 2-1.7 5-2.2 9-2v-14c-4-.2-7 .3-9 2z"/><path class="a" d="M12 6.5v14"/>',
  novosti:'<rect x="3" y="4.5" width="18" height="15.5" rx="2.5"/><path class="f" d="M6.5 8h5v5h-5z"/><path d="M14.5 8.5h3M14.5 12.5h3M6.8 16.5h10.7"/>',
  napredak:'<path d="M3.5 20.5h17"/><path d="M6 17v-3.5M12 17V9.5"/><path class="a" d="M18 17V4.5"/>',
  trener:'<path d="M4 4.5h16v12H10.5l-5 4v-4H4z"/><path class="a" d="M12 7l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>',
  mcp:'<path class="a" d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  ukucani:'<circle cx="8.5" cy="8" r="3.3"/><path d="M2.5 19.5c0-3.6 2.5-6 6-6s6 2.4 6 6"/><circle class="f" cx="17" cy="9.5" r="2.6"/><path class="a" d="M16.5 14.5c2.9-.2 5 1.7 5 4.7"/>',
  dijeljenje:'<path d="M4 12l16-7.5-5.5 16.5-3.5-7z"/><path class="a" d="M11 14l4.5-4.8"/>',
  postavke:'<path d="M4 7h7M19 7h1M4 17h1M13 17h7"/><circle class="a" cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/>',
  izvori:'<path d="M6 3h8.5L19 7.5V21H6z"/><path class="a" d="M9.3 12h6.4M9.3 16h4.5"/>',
  setnja:'<ellipse class="f" cx="12" cy="16" rx="4.7" ry="3.9"/><circle class="w" cx="6" cy="10.8" r="2"/><circle class="w" cx="9.9" cy="7" r="2.1"/><circle class="w" cx="14.1" cy="7" r="2.1"/><circle class="w" cx="18" cy="10.8" r="2"/>',
  trening:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle class="f" cx="12" cy="12" r="2"/>',
  stanje:'<circle cx="12" cy="12" r="9"/><path class="a" d="M8 14a4.5 4.5 0 0 0 8 0"/><path d="M9 9.5v.2M15 9.5v.2"/>',
  foto:'<path d="M4 8h3l2-3h6l2 3h3v11.5H4z"/><circle class="f" cx="12" cy="13.3" r="3.2"/>'
};
window.bic = (k, n) => `<span class="bic"><svg viewBox="0 0 24 24" aria-hidden="true">${BIC[k] || IC[n] || ""}</svg></span>`;
window.ic = (n, cls) => `<svg class="ic ${cls||""}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]||""}</svg>`;
}
