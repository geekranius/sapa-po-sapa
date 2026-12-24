/* Crtanje barkoda za „Moje kartice”: EAN-13, EAN-8, Code 128, Code 39 i ITF (čiste funkcije, bez DOM-a i mreže).
   QR crta ZXing (barcode.js). Ispravnost: tests/foods.mjs svaki nacrtani kod ponovno očita. */
export const FORMATS = {ean_13: "EAN-13", ean_8: "EAN-8", code_128: "Code 128", code_39: "Code 39", itf: "ITF (2 of 5)", qr_code: "QR"};

const L7 = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const R7 = L7.map(s => s.replace(/./g, b => b === "1" ? "0" : "1")), G7 = R7.map(s => [...s].reverse().join(""));
const PAR = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
/* kontrolna znamenka EAN/UPC: težine 3 i 1 zdesna */
export const checkDigit = s => (10 - [...s].reverse().reduce((a, c, i) => a + c * (i % 2 ? 1 : 3), 0) % 10) % 10;
export const eanOk = s => /^(\d{8}|\d{12,13})$/.test(s) && checkDigit(s.slice(0, -1)) === +s.slice(-1);
function ean13(s) {
  const p = PAR[+s[0]]; let o = "101";
  for (let i = 1; i < 7; i++) o += (p[i - 1] === "L" ? L7 : G7)[+s[i]];
  o += "01010"; for (let i = 7; i < 13; i++) o += R7[+s[i]];
  return o + "101";
}
const ean8 = s => "101" + [...s.slice(0, 4)].map(c => L7[+c]).join("") + "01010" + [...s.slice(4)].map(c => R7[+c]).join("") + "101";

/* širine crta i razmaka, naizmjence */
const bars = w => [...w].map((n, i) => (i % 2 ? "0" : "1").repeat(+n)).join("");
const C128 = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232").split(" ");
function code128(s) {
  if (!/^[\x20-\x7e]+$/.test(s)) return null;
  const out = []; let set = "", i = 0;
  while (i < s.length) {
    const run = (s.slice(i).match(/^\d+/) || [""])[0].length;
    /* skup C (dvije znamenke po znaku) samo kad skraćuje kod; neparna prva znamenka ide u skup B */
    const useC = set === "C" ? run >= 2 : run % 2 === 0 && (run >= 6 || (run >= 4 && (i === 0 || i + run === s.length)) || (run >= 2 && run === s.length));
    if (useC) { if (set !== "C") out.push(set ? 99 : 105); set = "C"; out.push(+s.substr(i, 2)); i += 2; }
    else { if (set !== "B") out.push(set ? 100 : 104); set = "B"; out.push(s.charCodeAt(i) - 32); i++; }
  }
  const sum = out.reduce((a, v, k) => a + v * (k || 1), 0) % 103;
  return out.concat(sum).map(v => bars(C128[v])).join("") + bars("2331112");
}
const C39 = {0: "000110100", 1: "100100001", 2: "001100001", 3: "101100000", 4: "000110001", 5: "100110000", 6: "001110000", 7: "000100101", 8: "100100100", 9: "001100100", A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000", G: "000001101", H: "100001100", I: "001001100", J: "000011100", K: "100000011", L: "001000011", M: "101000010", N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110", S: "001000110", T: "000010110", U: "110000001", V: "011000001", W: "111000000", X: "010010001", Y: "110010000", Z: "011010000", "-": "010000101", ".": "110000100", " ": "011000100", "*": "010010100", $: "010101000", "/": "010100010", "+": "010001010", "%": "000101010"};
const code39 = s => /^[0-9A-Z\-. $/+%]+$/.test(s) ? [..."*" + s + "*"].map(c => bars([...C39[c]].map(b => b === "1" ? 3 : 1).join(""))).join("0") : null;
const I25 = ["00110", "10001", "01001", "11000", "00101", "10100", "01100", "00011", "10010", "01010"].map(s => [...s].map(b => b === "1" ? 3 : 1));
function itf(s) {
  if (!/^(\d\d)+$/.test(s)) return null; let w = "1111";
  for (let i = 0; i < s.length; i += 2) for (let k = 0; k < 5; k++) w += "" + I25[+s[i]][k] + I25[+s[i + 1]][k];
  return bars(w + "311");
}
/* niz 0/1 (jedan znak = jedan modul, bez bijelog ruba) ili null ako se broj ne može tako zapisati */
export function encode(fmt, s) {
  s = String(s || "");
  if (fmt === "ean_13") return /^\d{13}$/.test(s) && eanOk(s) ? ean13(s) : null;
  if (fmt === "ean_8") return /^\d{8}$/.test(s) && eanOk(s) ? ean8(s) : null;
  return fmt === "code_128" && s ? code128(s) : fmt === "code_39" && s ? code39(s) : fmt === "itf" ? itf(s) : null;
}
/* očitani ili upisani broj → {code, fmt}; UPC-A je EAN-13 s vodećom nulom */
export function normCard(code, fmt) {
  code = String(code || "").trim(); if (/^(ean_|upc_|itf)/.test(fmt || "")) code = code.replace(/[\s-]/g, "");
  if (fmt === "upc_a" || (!fmt && /^\d{12}$/.test(code) && eanOk(code))) return {code: code.length === 12 ? "0" + code : code, fmt: "ean_13"};
  if (!fmt) { const d = code.replace(/[\s-]/g, ""); if (/^\d+$/.test(d)) code = d; fmt = /^\d{13}$/.test(code) && eanOk(code) ? "ean_13" : /^\d{8}$/.test(code) && eanOk(code) ? "ean_8" : /^[\x20-\x7e]*$/.test(code) && !/^https?:/i.test(code) ? "code_128" : "qr_code"; }
  return {code, fmt};
}
/* SVG crta za niz modula */
export const barsPath = b => { let d = ""; for (const m of b.matchAll(/1+/g)) d += `M${m.index} 0h${m[0].length}v1h-${m[0].length}z`; return d; };
