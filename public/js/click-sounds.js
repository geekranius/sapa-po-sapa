/* Zvukovi klikera, izračunati (bez snimki i tuđih datoteka). Čist modul: isti kod koristi aplikacija (clicker.js)
   i tools/clicker-sounds.mjs, koji od njega radi WAV datoteke za Android (res/raw/click_*.wav). */
export const RATE = 44100;
/* id, hrvatski, engleski, opis HR, opis EN */
export const SOUNDS = [
  ["box", "Klasični kliker", "Classic clicker", "Oštar klik-klak kao metalna kutijica", "A crisp click-clack, like a metal box clicker"],
  ["button", "Kliker s gumbom", "Button clicker", "Kraći i mekši od klasičnog", "Shorter and softer than the classic"],
  ["soft", "Tihi kliker", "Soft clicker", "Prigušen, za plašljive pse", "Muffled, for sensitive dogs"],
  ["pen", "Kemijska olovka", "Ballpoint pen", "Sasvim sitan klik", "A tiny little click"],
  ["tongue", "Coktanje", "Tongue click", "Topao zvuk, kao jezikom", "A warm sound, like clicking your tongue"],
  ["wood", "Drveni klik", "Wood click", "Kao dva drvena štapića", "Like two wooden sticks"],
  ["low", "Duboki ton", "Low tone", "Za starije pse koji slabije čuju visoke tonove", "For older dogs who hear high notes less well"],
  ["bell", "Zvonce", "Bell", "Čist, kratak ton", "A clear, short note"],
  ["whistle", "Kratki zvižduk", "Short whistle", "Čuje se dalje, za vani", "Carries further, for outdoors"]
];
export const SOUND_IDS = SOUNDS.map(s => s[0]);

/* šum koji je uvijek isti: pas uči točno jedan zvuk */
const noise = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
export function synth(id) {
  const N = s => Math.round(s * RATE), out = new Float32Array(N({bell: .42, low: .2, whistle: .2}[id] || .14)), TAU = Math.PI * 2;
  /* tijelo klika: nekoliko prigušenih rezonancija i sitni šum udarca */
  const hit = (at, amp, modes, nz, ndec, seed) => { const o = N(at), r = noise(seed); let lp = 0;
    for (let i = 0; o + i < out.length; i++) { const t = i / RATE, att = Math.min(1, i / 12); let v = 0;
      for (const [f, d, a] of modes) v += Math.sin(TAU * f * t) * Math.exp(-t / d) * a;
      lp += (r() - lp) * (nz > 0 ? 1 : .18); v += lp * Math.abs(nz) * Math.exp(-t / ndec); out[o + i] += v * amp * att; } };
  const tone = (len, f, env) => { let p = 0; for (let i = 0; i < Math.min(N(len), out.length); i++) { const t = i / RATE; p += TAU * f(t) / RATE; out[i] += Math.sin(p) * env(t); } };
  if (id === "button") hit(0, 1, [[2300, .004, .7], [4100, .0025, .5], [950, .006, .35]], .45, .0014, 7), hit(.052, .45, [[2900, .003, .7], [5200, .002, .4]], .4, .001, 9);
  else if (id === "soft") hit(0, 1, [[1150, .007, .8], [2100, .004, .3]], -.5, .003, 3), hit(.06, .4, [[1350, .006, .8]], -.4, .003, 5);
  else if (id === "pen") hit(0, 1, [[5200, .0016, .7], [7600, .001, .4], [2600, .002, .3]], .5, .0008, 11), hit(.045, .6, [[4300, .0018, .7]], .4, .0008, 13);
  else if (id === "tongue") { let p = 0; for (let i = 0; i < N(.06); i++) { const t = i / RATE; p += TAU * (1500 - 900 * Math.min(1, t / .025)) / RATE; out[i] += Math.sin(p) * Math.exp(-t / .011) * Math.min(1, i / 20); } hit(0, .35, [[2400, .003, .5]], -.8, .002, 17); }
  else if (id === "wood") hit(0, 1, [[1750, .012, .8], [2650, .008, .45], [4300, .003, .25]], .25, .001, 19);
  else if (id === "low") tone(.18, () => 420, t => Math.min(1, t / .003) * Math.exp(-t / .045)), hit(0, .3, [[840, .02, .6]], -.4, .003, 23);
  else if (id === "bell") tone(.42, () => 1568, t => Math.min(1, t / .002) * Math.exp(-t / .09)), tone(.3, () => 3950, t => .3 * Math.exp(-t / .04)), tone(.42, () => 2350, t => .25 * Math.exp(-t / .07));
  else if (id === "whistle") tone(.17, t => 2850 + 450 * Math.min(1, t / .06), t => Math.min(1, t / .008) * Math.min(1, Math.max(0, (.17 - t) / .03)));
  else hit(0, 1, [[3150, .0075, .8], [4650, .005, .6], [6900, .003, .35], [1500, .006, .3]], .6, .0016, 1), hit(.058, .7, [[2750, .007, .8], [4200, .005, .5], [6200, .003, .3]], .5, .0014, 2);
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); const top = {soft: .5, pen: .6, tongue: .75}[id] || .95, fade = N(.004);
  for (let i = 0; i < out.length; i++) out[i] = out[i] / m * top * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}
/* 16-bitni mono WAV */
export function wav(f, rate = RATE) {
  const b = new ArrayBuffer(44 + f.length * 2), v = new DataView(b), s = (o, x) => { for (let i = 0; i < x.length; i++) v.setUint8(o + i, x.charCodeAt(i)); };
  s(0, "RIFF"); v.setUint32(4, 36 + f.length * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, f.length * 2, true);
  for (let i = 0; i < f.length; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, f[i])) * 32767), true);
  return b;
}
