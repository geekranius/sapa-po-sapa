/* Skeniranje barkoda kamerom: BarcodeDetector (Chrome, Android) ili, gdje ga nema (iPhone Safari, Firefox),
   ZXing (Apache-2.0, public/vendor/zxing/) koji se učita tek kad zatreba. */
import { L } from "./i18n.js";
import { toast } from "./ui.js";

export const canScan = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
let zx = null;
function loadZxing() {
  if (window.ZXing) return Promise.resolve(window.ZXing);
  return zx || (zx = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/vendor/zxing/zxing.min.js"; s.onload = () => res(window.ZXing); s.onerror = () => { zx = null; rej(new Error("zxing")); }; document.head.appendChild(s); }));
}
/* barkodovi proizvoda i kodovi na karticama vjernosti; nazivi su iz BarcodeDetectora, u ZXingu su isti velikim slovima */
const PRODUCT = ["ean_13", "ean_8", "upc_a", "upc_e"];
export const CARD_FORMATS = ["ean_13", "ean_8", "upc_a", "code_128", "code_39", "itf", "qr_code"];
const zxHints = (Z, formats) => new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, formats.map(f => Z.BarcodeFormat[f.toUpperCase()])]]);
const zxFmt = (Z, r) => String(Z.BarcodeFormat[r.getBarcodeFormat()]).toLowerCase();
/* v: <video> element; done(kod, vrsta) se pozove jednom; vraća funkciju za prekid */
export function scanBarcode(v, done, formats = PRODUCT) {
  let found = false, stop = () => {};
  const finish = (code, fmt) => { if (found) return; found = true; stop(); v.style.display = "none"; if (code) done(code, fmt); };
  v.style.display = "block";
  const timer = setTimeout(() => { if (!found) { finish(null); toast("alert", L("Barkod nije pronađen, upiši ga ručno", "Barcode not found, type it in")); } }, 25000);
  const fail = () => { clearTimeout(timer); found = true; stop(); v.style.display = "none"; toast("alert", L("Kamera nije dostupna", "Camera unavailable")); };
  if ("BarcodeDetector" in window) {
    navigator.mediaDevices.getUserMedia({video: {facingMode: "environment"}}).then(async stream => {
      stop = () => { clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); };
      v.srcObject = stream; await v.play();
      const det = new BarcodeDetector({formats});
      const loop = async () => { if (found) return; if (!v.isConnected) { finish(null); return; } try { const r = await det.detect(v); if (r[0]) { finish(r[0].rawValue, r[0].format); return; } } catch (e) {} requestAnimationFrame(loop); };
      loop();
    }).catch(fail);
  } else {
    loadZxing().then(Z => {
      const reader = new Z.BrowserMultiFormatReader(zxHints(Z, formats));
      stop = () => { clearTimeout(timer); try { reader.reset(); } catch (e) {} };
      return reader.decodeFromConstraints({video: {facingMode: "environment"}}, v, r => { if (r && !found) finish(r.getText(), zxFmt(Z, r)); if (!v.isConnected) finish(null); });
    }).catch(fail);
  }
  return () => finish(null);
}

/* kod s fotografije ili snimke zaslona: {code, fmt} ili null; slika ostaje na uređaju */
export async function readBarcodeImage(file, formats = CARD_FORMATS) {
  if ("BarcodeDetector" in window) try { const r = await new BarcodeDetector({formats}).detect(await createImageBitmap(file)); if (r[0]) return {code: r[0].rawValue, fmt: r[0].format}; } catch (e) {}
  const Z = await loadZxing(), u = URL.createObjectURL(file), hints = zxHints(Z, formats); hints.set(Z.DecodeHintType.TRY_HARDER, true);
  try { const r = await new Z.BrowserMultiFormatReader(hints).decodeFromImageUrl(u); return {code: r.getText(), fmt: zxFmt(Z, r)}; } catch (e) { return null; } finally { URL.revokeObjectURL(u); }
}
/* QR kao redovi 0/1 (bez bijelog ruba) */
export async function qrRows(text) {
  const Z = await loadZxing(), h = new Map([[Z.EncodeHintType.MARGIN, 0]]); if (/[^\x00-\x7f]/.test(text)) h.set(Z.EncodeHintType.CHARACTER_SET, "UTF-8");
  const m = new Z.QRCodeWriter().encode(text, Z.BarcodeFormat.QR_CODE, 0, 0, h), n = m.getWidth();
  return Array.from({length: n}, (_, y) => Array.from({length: n}, (_, x) => m.get(x, y) ? "1" : "0").join(""));
}
