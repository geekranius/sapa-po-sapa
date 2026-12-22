/* Kartica postignuća za društvene mreže (1080×1350, PNG). Crta se u pregledniku, bez servera. */
import { dog, list, blobs, D } from "./core.js";
import { t as tr } from "./i18n.js";
import { toast } from "./ui.js";

const C = {bg:"#16213a", band:"#d4ee3c", ink:"#16213a", light:"#eef2e2", coral:"#ff6b4a", leaf:"#7bbf6a"};
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

async function dogImage(d) {
  const pid = d.photo || (list("media", r => r.dog === d.id && r.kind === "img" && r.ctx === "avatar").sort((a,b) => b.at - a.at)[0] || {}).id;
  if (pid) { const b = await blobs.get(pid); if (b) { try { return {img: await loadImg(URL.createObjectURL(b)), photo: true}; } catch (e) {} } }
  const m3 = window.dog3dReady ? await window.dog3dReady() : null;
  if (m3) { const u = await m3.thumb(D.lookFor(d), "sit", 960); if (u) return {img: await loadImg(u), photo: false}; }
  const host = document.createElement("div"), rig = new window.DogRig(host, {look: D.lookFor(d), pose: "sit", prop: "ball"}); rig.stop();
  return {img: await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(rig.svgAt(performance.now() + 2000, 960))), photo: false};
}
function wrap(ctx, text, x, y, maxW, lh, maxLines = 3) {
  const words = String(text).split(/\s+/); let line = "", n = 0;
  for (const w of words) { const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) { /* zadnji red */ } } else line = t; }
  if (line) ctx.fillText(line, x, y); return y + lh;
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r); ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); }

/* kicker: mali naslov (npr. „Postignuće”), title: glavni tekst, sub: opis, tags: hashtagovi u podnožju */
export async function makeCard({kicker, title, sub, tags}) {
  const d = dog(); await document.fonts.ready.catch(() => {});
  const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d"), F = "Nunito, 'Segoe UI', Roboto, Arial, sans-serif";
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  /* slika */
  const {img, photo} = await dogImage(d);
  ctx.save(); rrect(ctx, 60, 60, W-120, 700, 48); ctx.clip();
  ctx.fillStyle = C.band; ctx.fillRect(60, 60, W-120, 700);
  if (photo) { const s = Math.max((W-120)/img.width, 700/img.height), iw = img.width*s, ih = img.height*s; ctx.drawImage(img, 60 + (W-120-iw)/2, 60 + (700-ih)/2, iw, ih); }
  else ctx.drawImage(img, 60, 120, W-120, (W-120) * 624/960);
  ctx.restore();
  /* bedž */
  ctx.fillStyle = C.coral; ctx.beginPath(); ctx.arc(W-150, 760, 80, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `900 84px ${F}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("★", W-150, 764);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  /* tekst */
  ctx.fillStyle = C.band; ctx.font = `900 40px ${F}`; ctx.fillText(String(kicker || tr("Postignuće")).toUpperCase(), 80, 860);
  ctx.fillStyle = C.light; ctx.font = `900 76px ${F}`; let y = wrap(ctx, title, 80, 950, W-160, 86, 2);
  ctx.font = `600 40px ${F}`; ctx.fillStyle = "#c9d0dc"; y = wrap(ctx, sub || "", 80, y + 6, W-160, 52, 3);
  /* podnožje */
  ctx.fillStyle = C.band; ctx.fillRect(0, H-130, W, 130);
  ctx.fillStyle = C.ink; ctx.font = `900 44px ${F}`; ctx.fillText("🐾 " + (d ? d.name : ""), 80, H-52);
  ctx.font = `800 30px ${F}`; ctx.textAlign = "right"; ctx.fillText(tags || tr("#SapaPoSapa · trening bez sile"), W-80, H-54);
  return new Promise(res => cv.toBlob(res, "image/png"));
}

/* podijeli karticu (mobitel: izbornik dijeljenja; računalo: preuzimanje) */
export async function shareCard(opts, text) {
  try {
    const b = await makeCard(opts), f = new File([b], "sapa-po-sapa.png", {type: "image/png"});
    if (navigator.canShare && navigator.canShare({files: [f]})) { await navigator.share({files: [f], text}); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = f.name; a.click();
    if (text && navigator.clipboard) await navigator.clipboard.writeText(text).catch(() => {});
    toast("check", "Kartica preuzeta, tekst kopiran");
  } catch (e) { if (e && e.name !== "AbortError") toast("alert", "Dijeljenje nije uspjelo"); }
}
