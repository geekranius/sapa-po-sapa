/* Video vježbe: animacija psa korak po korak, s opisima, snima se u pregledniku (MediaRecorder).
   Kvadrat 1080×1080, za Instagram, WhatsApp i TikTok. */
import { dog } from "./core.js";
import { t as tr } from "./i18n.js";
import { toast } from "./ui.js";
import { Scene, DX, SCALE } from "./scene.js";

const PER = 4000, W = 1080, H = 1080, ST = {x: 60, y: 210, w: 960, h: 624};
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function pickMime() {
  const c = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return c.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrap(ctx, text, x, y, maxW, lh) {
  const words = String(text || "").split(/\s+/); let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; }
  if (line) ctx.fillText(line, x, y);
}
export async function recordSkill(skill, frames, look, onStatus) {
  const mime = pickMime();
  if (!mime || !HTMLCanvasElement.prototype.captureStream) throw new Error("Ovaj preglednik ne može snimati video");
  const d = dog(), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d"), F = "Nunito, 'Segoe UI', Roboto, Arial, sans-serif";
  await document.fonts.ready.catch(() => {});
  const host = document.createElement("div"), m3 = window.dog3dReady ? await window.dog3dReady() : null;
  let rig, stage = null;
  if (m3) { try { const g = await import("./stage3d.js"); stage = new g.Stage3D(null, {skill, frames, look, offscreen: true, who: JSON.parse(localStorage.getItem("sapa.trainer") || "0") || 0}); await stage.ready; stage.reduce = false; stage.size(ST.w, ST.h, 1); } catch (e) { stage = null; } }
  if (stage) rig = null; else if (m3) { rig = new m3.Dog3D(host, {look, pose: frames[0][0], offscreen: true, keep: true, scale: SCALE}); await rig.loadP; rig.renderer.setSize(ST.w, ST.h, false); }
  else { rig = new window.DogRig(host, {look, pose: frames[0][0], prop: "", scale: SCALE}); rig.stop(); }
  const scene = stage || new Scene(skill, frames, look, rig);
  const svgImg = inner => loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 156" width="${ST.w}" height="${ST.h}">${inner}</svg>`));
  let lastT = performance.now();
  const stream = cv.captureStream(30), rec = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 5e6}), chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const total = frames.length * PER + 900, t0 = performance.now();
  let fi = -1;
  rec.start(250);
  while (true) {
    const now = performance.now(), t = now - t0; if (t > total) break;
    const i = Math.min(frames.length - 1, Math.floor(t / PER)), f = frames[i];
    if (i !== fi) { fi = i; scene.show(i, now); }
    onStatus && onStatus(`Snimam… ${Math.min(100, Math.round(t / total * 100))} %`);
    const img = stage || rig.isD3 ? null : await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(rig.svgAt(now, ST.w)));
    // pozadina
    ctx.fillStyle = "#16213a"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#d4ee3c"; ctx.font = `900 34px ${F}`; ctx.fillText(tr("ŠAPA PO ŠAPA · VJEŽBA"), 60, 88);
    ctx.fillStyle = "#eef2e2"; ctx.font = `900 66px ${F}`; ctx.fillText(skill.name, 60, 160);
    ctx.save(); rr(ctx, ST.x, ST.y, ST.w, ST.h, 40); ctx.clip(); ctx.fillStyle = "#d4ee3c"; ctx.fillRect(ST.x, ST.y, ST.w, ST.h);
    const k = ST.w / 240, dx = DX * k;
    if (stage) { stage.drawTo(ctx, ST.x, ST.y, ST.w, ST.h, Math.min(.1, (now - lastT) / 1000)); lastT = now; }
    else {
    // scena: vlasnik, ruka, poslastica, predmeti, oblačić (iza i ispred psa)
    ctx.drawImage(await svgImg(scene.render(now).back), ST.x, ST.y, ST.w, ST.h);
    if (rig.isD3) { rig.drawTo(ctx, ST.x + dx, ST.y, ST.w, ST.h, Math.min(.05, (now - lastT) / 1000)); lastT = now; } else ctx.drawImage(img, ST.x + dx, ST.y, ST.w, ST.h);
    ctx.drawImage(await svgImg(scene.render(now).front), ST.x, ST.y, ST.w, ST.h);
    }
    ctx.restore();
    // opis koraka
    ctx.fillStyle = "#ff6b4a"; ctx.beginPath(); ctx.arc(100, 910, 40, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `900 44px ${F}`; ctx.textAlign = "center"; ctx.fillText(String(i + 1), 100, 926); ctx.textAlign = "left";
    ctx.fillStyle = "#eef2e2"; ctx.font = `800 40px ${F}`; wrap(ctx, f[4], 160, 902, 860, 48);
    // napredak
    ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(60, 1010, 960, 8); ctx.fillStyle = "#d4ee3c"; ctx.fillRect(60, 1010, 960 * Math.min(1, t / total), 8);
    ctx.fillStyle = "#a7afc0"; ctx.font = `700 26px ${F}`; ctx.fillText((d ? d.name + " · " : "") + tr("trening nagrađivanjem, bez sile"), 60, 1056);
    await new Promise(r => requestAnimationFrame(r));
  }
  rec.stop(); await done; if (stage) stage.stop(); else if (rig.isD3) rig.stop();
  const ext = mime.includes("mp4") ? "mp4" : "webm", type = mime.split(";")[0];
  const file = new File([new Blob(chunks, {type})], `${skill.id}-${(d && d.name || "pas").toLowerCase()}.${ext}`, {type});
  onStatus && onStatus("Gotovo");
  if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], text: skill.name + tr(": vježba korak po korak. #SapaPoSapa")}); return file; } catch (e) { if (e.name === "AbortError") return file; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); toast("check", "Video spremljen");
  return file;
}
