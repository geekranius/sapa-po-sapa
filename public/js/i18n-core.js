/* Čiste pomoćne funkcije za prijevod baze znanja (bez nuspojava: koriste ih aplikacija, alati i testovi). */
/* baza znanja: stabilna putanja (elementi s id-em → [id]) */
export function walkData(o, fn, p = "") {
  if (typeof o === "string") return fn(o, p);
  if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const el = o[i], seg = el && typeof el === "object" && !Array.isArray(el) && el.id ? "[" + el.id + "]" : "." + i; const r = walkData(el, fn, p + seg); if (r !== undefined) o[i] = r; } return; }
  if (o && typeof o === "object") for (const k of Object.keys(o)) { const r = walkData(o[k], fn, p + "." + k); if (r !== undefined) o[k] = r; }
}
// polja koja su ključevi ili kodovi (ne prevode se u podacima; prikaz prevodi sučelje)
export const DATA_SKIP = [/^\.(webSkill|trust|pen|breeds|breedLook|cats|skillTags|skillPlace|skillAlso|skillActive|skillGear)(\b|\.|\[)/, /^\.(vid|pvid)\.[^.]+\.\d+\.[12]$/, /\.(id|en|area|viz2|snd|care|prob|pose|prop|ears|tail|yt|url|src|cat|color|group|size|coat|query)$/, /\.(req|plan|skills)\.\d+$/, /^\.groups\.[^.]+\.focus\.\d+$/, /\.vid\.\d+\.[12]$/, /^\.(care|fears)\[\w+\]\.(tags|skills\.\d+|web\.\d+\.1|o\.\d+\.\w+)$/];
export const isText = s => typeof s === "string" && s.trim().length > 1 && !/^\[viz:[a-z]+\]$/.test(s) && !/^[a-z0-9_.\-]+$/.test(s) && !/^#[0-9a-f]{3,8}$/i.test(s) && !/^https?:\/\//.test(s) && /[A-Za-zČĆŽŠĐčćžšđ]{2}/.test(s);
export const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
export function translateData(D, dict) {
  walkData(D, (s, p) => { if (DATA_SKIP.some(r => r.test(p)) || !isText(s)) return; const e = dict[p]; if (e) return e[0]; });
}

