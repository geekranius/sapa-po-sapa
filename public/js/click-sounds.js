/* Zvukovi klikera, izračunati (bez snimki i tuđih datoteka). Čist modul: isti kod koristi aplikacija (clicker.js)
   i tools/clicker-sounds.mjs, koji od njega radi WAV datoteke za Android (res/raw/click_*.wav). */
export const RATE = 44100;
/* id, hrvatski, engleski, opis HR, opis EN, skupina (GROUPS). Redoslijed je isti u clk_sounds (Android), novi idu na kraj. */
export const SOUNDS = [
  ["box", "Klasični kliker", "Classic clicker", "Oštar klik-klak kao metalna kutijica", "A crisp click-clack, like a metal box clicker"],
  ["button", "Kliker s gumbom", "Button clicker", "Kraći i mekši od klasičnog", "Shorter and softer than the classic"],
  ["soft", "Tihi kliker", "Soft clicker", "Prigušen, za plašljive pse", "Muffled, for sensitive dogs"],
  ["pen", "Kemijska olovka", "Ballpoint pen", "Sasvim sitan klik", "A tiny little click"],
  ["tongue", "Coktanje", "Tongue click", "Topao zvuk, kao jezikom", "A warm sound, like clicking your tongue"],
  ["wood", "Drveni klik", "Wood click", "Kao dva drvena štapića", "Like two wooden sticks"],
  ["low", "Duboki ton", "Low tone", "Za starije pse koji slabije čuju visoke tonove", "For older dogs who hear high notes less well"],
  ["bell", "Zvonce", "Bell", "Čist, kratak ton", "A clear, short note"],
  ["whistle", "Kratki zvižduk", "Short whistle", "Čuje se dalje, za vani", "Carries further, for outdoors"],
  ["high", "Visoki klik", "High click", "Oštar i visok, reže kroz buku", "Sharp and high, cuts through noise"],
  ["chirp", "Cvrkut", "Chirp", "Visok ton koji naglo raste", "A high note that rises quickly"],
  ["squeak", "Pištava igračka", "Squeaky toy", "Jako uzbuđuje pse koji vole pištalice", "Very exciting for dogs who love squeaky toys"],
  ["peep", "Prodorni pisak", "Piercing peep", "Najintenzivniji: visok i ravan ton", "The most intense: a high, steady note"],
  ["trill", "Treperavi zvižduk", "Trilling whistle", "Brzo treperi, budi pažnju", "Flutters quickly and grabs attention"],
  ["twice", "Dva visoka tona", "Two high notes", "Kratko „bip-bip”", "A short “beep-beep”"],
  ["kiss", "Cmok", "Kissing sound", "Kao kad cmokneš psu", "Like making a kissing noise to your dog"],
  ["drop", "Kap vode", "Water drop", "Mekan i okrugao", "Soft and round"],
  ["marimba", "Drveni ton", "Marimba", "Topao, kratak ton", "A warm, short note"],
  ["nope", "Duboki „ne-ne”", "Low “uh-uh”", "Dva mekana tona prema dolje", "Two soft notes going down"],
  ["knock", "Tupo kucanje", "Dull knock", "Tiho i duboko, bez oštrine", "Quiet and low, nothing sharp"],
  ["hum", "Kratki bruj", "Short hum", "Dubok i ravan, ne plaši", "Low and steady, not scary"]
];
/* skupine za prikaz: klikovi, visoki i prodorni, mekani, duboki (dobri za NE) */
export const GROUPS = [
  ["Klikovi", "Clicks", ["box", "button", "pen", "wood", "tongue", "kiss"]],
  ["Visoki i prodorni", "High and piercing", ["high", "whistle", "chirp", "twice", "trill", "squeak", "peep"]],
  ["Mekani", "Soft", ["soft", "bell", "drop", "marimba"]],
  ["Duboki, dobri za NE", "Low, good for NO", ["nope", "knock", "hum", "low"]]
];
export const SOUND_IDS = SOUNDS.map(s => s[0]);

/* šum koji je uvijek isti: pas uči točno jedan zvuk */
const noise = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
export function synth(id) {
  const N = s => Math.round(s * RATE), out = new Float32Array(N({bell: .42, low: .2, whistle: .2, chirp: .16, squeak: .2, peep: .2, trill: .24, twice: .18, marimba: .32, nope: .3, hum: .22}[id] || .14)), TAU = Math.PI * 2;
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
  else if (id === "high") hit(0, 1, [[5400, .008, .8], [7900, .005, .5], [3900, .006, .5]], .5, .0012, 29), hit(.05, .7, [[6100, .007, .8], [8600, .004, .4]], .4, .001, 31);
  else if (id === "chirp") tone(.13, t => 2600 + 2600 * Math.min(1, t / .1), t => Math.min(1, t / .005) * Math.min(1, Math.max(0, (.13 - t) / .03)));
  else if (id === "squeak") { const f = t => 1900 + 1100 * Math.sin(Math.PI * Math.min(1, t / .18)), e = t => Math.min(1, t / .008) * Math.min(1, Math.max(0, (.19 - t) / .04)); [[1, 1], [2, .6], [3, .35]].forEach(([k, a]) => tone(.19, t => f(t) * k, t => a * e(t))); }
  else if (id === "peep") { const e = t => Math.min(1, t / .004) * Math.min(1, Math.max(0, (.18 - t) / .02)); tone(.18, () => 3900, e); tone(.18, () => 7800, t => .25 * e(t)); }
  else if (id === "trill") tone(.23, t => 3200 + 500 * Math.sin(TAU * 28 * t), t => Math.min(1, t / .006) * Math.min(1, Math.max(0, (.23 - t) / .04)));
  else if (id === "twice") { const p = (t, a) => t < a ? 0 : Math.min(1, (t - a) / .004) * Math.min(1, Math.max(0, (a + .06 - t) / .015)); tone(.17, () => 3300, t => p(t, 0) + p(t, .1)); }
  else if (id === "kiss") tone(.09, t => 1100 + 2300 * Math.min(1, t / .07), t => .5 * Math.min(1, t / .015) * Math.min(1, Math.max(0, (.09 - t) / .015))), hit(.075, 1, [[2600, .003, .5]], -.9, .003, 37);
  else if (id === "drop") tone(.1, t => 620 + 900 * Math.min(1, t / .05), t => Math.min(1, t / .004) * Math.exp(-t / .025));
  else if (id === "marimba") tone(.32, () => 784, t => Math.min(1, t / .003) * Math.exp(-t / .07)), tone(.1, () => 3080, t => .25 * Math.exp(-t / .015));
  else if (id === "nope") { const p = (t, a) => t < a ? 0 : Math.min(1, (t - a) / .01) * Math.min(1, Math.max(0, (a + .12 - t) / .04)); [[1, 1], [2, .5], [3, .25]].forEach(([k, a]) => { tone(.13, () => 392 * k, t => a * p(t, 0)); tone(.29, () => 294 * k, t => a * p(t, .16)); }); }
  else if (id === "knock") hit(0, 1, [[310, .018, .9], [620, .01, .5]], -.5, .004, 41);
  else if (id === "hum") [[1, 1], [2, .55], [3, .3]].forEach(([k, a]) => tone(.21, () => 220 * k, t => a * Math.min(1, t / .015) * Math.min(1, Math.max(0, (.21 - t) / .05))));
  else hit(0, 1, [[3150, .0075, .8], [4650, .005, .6], [6900, .003, .35], [1500, .006, .3]], .6, .0016, 1), hit(.058, .7, [[2750, .007, .8], [4200, .005, .5], [6200, .003, .3]], .5, .0014, 2);
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); const top = {soft: .5, pen: .6, tongue: .75, drop: .7, nope: .7, knock: .7, hum: .7}[id] || .95, fade = N(.004);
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
