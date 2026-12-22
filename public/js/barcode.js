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
/* v: <video> element; done(kod) se pozove jednom; vraća funkciju za prekid */
export function scanBarcode(v, done) {
  let found = false, stop = () => {};
  const finish = code => { if (found) return; found = true; stop(); v.style.display = "none"; if (code) done(code); };
  v.style.display = "block";
  const timer = setTimeout(() => { if (!found) { finish(null); toast("alert", L("Barkod nije pronađen, upiši ga ručno", "Barcode not found, type it in")); } }, 25000);
  const fail = () => { clearTimeout(timer); found = true; stop(); v.style.display = "none"; toast("alert", L("Kamera nije dostupna", "Camera unavailable")); };
  if ("BarcodeDetector" in window) {
    navigator.mediaDevices.getUserMedia({video: {facingMode: "environment"}}).then(async stream => {
      stop = () => { clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); };
      v.srcObject = stream; await v.play();
      const det = new BarcodeDetector({formats: ["ean_13", "ean_8", "upc_a", "upc_e"]});
      const loop = async () => { if (found) return; if (!v.isConnected) { finish(null); return; } try { const r = await det.detect(v); if (r[0]) { finish(r[0].rawValue); return; } } catch (e) {} requestAnimationFrame(loop); };
      loop();
    }).catch(fail);
  } else {
    loadZxing().then(Z => {
      const hints = new Map(); hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
      const reader = new Z.BrowserMultiFormatReader(hints);
      stop = () => { clearTimeout(timer); try { reader.reset(); } catch (e) {} };
      return reader.decodeFromConstraints({video: {facingMode: "environment"}}, v, r => { if (r && !found) finish(r.getText()); if (!v.isConnected) finish(null); });
    }).catch(fail);
  }
  return () => finish(null);
}
