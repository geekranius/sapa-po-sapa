/* Zvukovi za vježbu (#strahovi), izračunati u pregledniku, bez snimki i tuđih datoteka. Uvijek krenu jako tiho, glasnoću bira vlasnik.
   samples() je čist (bez Web Audija), pa ga test može provjeriti. */
export const KINDS = {
  petarda: ["Petarde i vatromet", "Firecrackers and fireworks"], grmljavina: ["Grmljavina", "Thunder"], usisavac: ["Usisavač", "Vacuum cleaner"], zvono: ["Zvono na vratima", "Doorbell"], promet: ["Promet", "Traffic"]
};
export const START = 5;
export const gainOf = v => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.7);
const DUR = {petarda: 12, grmljavina: 16, usisavac: 5, zvono: 9, promet: 14};
export function samples(kind, rate) {
  const N = Math.round(DUR[kind] * rate), o = new Float32Array(N); let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }, lp = f => { const a = 1 - Math.exp(-2 * Math.PI * f / rate); let y = 0; return x => y += a * (x - y); };
  /* prasak: kratak širokopojasni udar, tijelo i odjek */
  const bang = (at, amp, cut, tail) => { const f = lp(cut), g = lp(170), i0 = Math.round(at * rate), n = Math.min(N - i0, Math.round(tail * 5 * rate)); for (let i = 0; i < n; i++) { const t = i / rate, w = rnd(); o[i0 + i] += amp * (f(w) * Math.exp(-t / .028) * 2.2 + g(w) * Math.exp(-t / tail) * 5) * Math.min(1, t / .0012); } };
  if (kind === "petarda") { [[.6, 1, 6500, .22], [3.4, .55, 2600, .3], [3.75, .5, 2600, .3], [6.2, .9, 7000, .2], [8.6, .4, 1600, .4], [8.8, .45, 1800, .4], [9.05, .4, 1600, .4]].forEach(b => bang(...b)); }
  if (kind === "grmljavina") { const a = lp(90), b = lp(260), ev = [[.4, 1, .5, 2.2], [1.7, .7, .3, 1.8], [8.2, .85, .7, 2.6], [9.9, .5, .4, 1.6]]; for (let i = 0; i < N; i++) { const t = i / rate, w = rnd(); let e = 0; for (const [s, k, up, dn] of ev) if (t > s) { const u = t - s; e += k * (1 - Math.exp(-u / (up * .3))) * Math.exp(-u / dn); } e *= .75 + .25 * Math.sin(t * 9 + Math.sin(t * 3.1) * 2); o[i] = (a(w) * 5 + b(w) * 1.4) * e * Math.min(1, (DUR.grmljavina - t) / .8); } }
  if (kind === "usisavac") { const a = lp(2600), b = lp(300); for (let i = 0; i < N; i++) { const t = i / rate, w = rnd(); let h = 0; for (let k = 1; k < 7; k++) h += Math.sin(2 * Math.PI * 112 * k * t + k) / (k + 1); o[i] = (a(w) - b(w)) * .9 + h * .22; } }
  if (kind === "zvono") { for (const [s, f] of [[.4, 659.26], [1.05, 523.25]]) for (let i = Math.round(s * rate); i < N; i++) { const t = i / rate - s; if (t > 2.6) break; o[i] += Math.min(1, t / .004) * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / .55) + .35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / .2) + .2 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t / .07)); } }
  if (kind === "promet") { const a = lp(500), b = lp(1900), c = lp(110); for (let i = 0; i < N; i++) { const t = i / rate, w = rnd(); let e = 0; for (const [s, k, d] of [[3, 1, 1], [7.4, .7, 1.4], [11, .95, .9]]) e += k * Math.exp(-Math.pow((t - s) / d, 2)); o[i] = (a(w) * 1.4 + b(w) * .5) * (.08 + e) + c(w) * 1.6 * (.12 + e); } }
  /* neprekidni zvukovi: kraj se pretopi u početak da se petlja ne čuje */
  if (kind === "usisavac" || kind === "promet") { const x = Math.round(.4 * rate), M = N - x, r = o.slice(0, M); for (let i = 0; i < x; i++) { const u = i / x; r[i] = o[i] * Math.sqrt(u) + o[M + i] * Math.sqrt(1 - u); } return norm(r); }
  return norm(o);
}
const norm = o => { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < o.length; i++) o[i] *= .9 / m; return o; };

let ctx = null, cur = null; const bufs = {};
export const playing = () => !!cur;
export function stop() { if (!cur) return; const {src, gain} = cur, t = ctx.currentTime; cur = null; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, .03); try { src.stop(t + .2); } catch (e) {} }
export async function play(kind, v) {
  stop(); ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") await ctx.resume();
  if (!bufs[kind]) { const s = samples(kind, ctx.sampleRate), b = ctx.createBuffer(1, s.length, ctx.sampleRate); b.copyToChannel(s, 0); bufs[kind] = b; }
  stop(); const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = bufs[kind]; src.loop = true; gain.gain.value = gainOf(v); src.connect(gain).connect(ctx.destination); src.start(); cur = {src, gain};
}
export function volume(v) { if (cur) cur.gain.gain.setTargetAtTime(gainOf(v), ctx.currentTime, .06); }
if (typeof document !== "undefined") { document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); }); addEventListener("hashchange", stop); }
