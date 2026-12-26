/* Zajednički UI: obavijesti, donji listić (sheet), ilustracije, mediji */
import { $, esc, uid, save, get, blobs, dog, grp, bus, S, dHR } from "./core.js";
import { L } from "./i18n.js";
import { thumbSVG } from "./scene.js";
import { favSheet } from "./favs.js";
export const ic = (n, c) => window.ic(n, c);
export const bic = (k, n) => window.bic(k, n);

export function toast(icon, txt, ms) {
  const el = document.createElement("div"); el.className = "toast"; el.innerHTML = ic(icon);
  const sp = document.createElement("span"); sp.textContent = txt; el.appendChild(sp);
  const box = $("#toasts"); while (box.children.length > 2) box.firstChild.remove();   // najviše tri odjednom, da ne prekriju zaslon
  box.appendChild(el); setTimeout(() => el.remove(), ms || (txt.length > 90 ? 7000 : 3400));
}
export function dogPic(o) {
  const d = dog(), look = o.look || window.D.lookFor(d), opts = Object.assign({look}, o);
  if (o.live) return `<div class="rigbox ${o.cls || ""}" data-rig="${esc(JSON.stringify({look, pose: o.pose, prop: o.prop || "", scale: o.scale, cls: o.cls, label: o.label}))}">${window.dogSVG(opts)}</div>`;
  /* Vježba: sličica iz stvarnog koraka animacije (vlasnik, ruka, rekvizit, oblačić), ne samo poza psa. */
  const sk = o.skill && window.CORE && window.CORE.animOf ? window.CORE.animOf(o.skill) : null;
  if (o.flat) return sk ? thumbSVG(sk, look) : window.dogSVG(opts);
  if (sk) return `<span class="d3t" data-d3t="${esc(JSON.stringify({look, pose: sk.pose || "stand", cls: o.cls, label: o.label || sk.name, k: sk.id, w: o.w || 360}))}">${thumbSVG(sk, look)}</span>`;
  return `<span class="d3t" data-d3t="${esc(JSON.stringify({look, pose: o.pose || "stand", cls: o.cls, label: o.label}))}">${window.dogSVG(opts)}</span>`;
}
/* fotografija psa ili avatar u krugu */
export function dogFace(d, cls = "") { d = d || dog(); if (!d) return "";
  if (d.photoThumb && d.showPhoto !== false) return `<img class="${cls}" src="${esc(d.photoThumb)}" alt="${esc(d.name)}">`;
  const look = window.D.lookFor(d);
  return `<span class="d3t" data-d3t="${esc(JSON.stringify({look, pose: "sit", w: 200, label: d.name}))}">${window.dogSVG({look, pose: "sit", label: d.name})}</span>`; }

/* ---------- fokus i pristupačnost (tipkovnica, čitači zaslona) ---------- */
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const focusStack = [];
function focusables(root) { return root ? [...root.querySelectorAll(FOCUSABLE)].filter(el => el.getClientRects().length) : []; }
function focusFirst(root) { const f = focusables(root); if (f.length) { try { f[0].focus({preventScroll: true}); } catch (e) {} } }
function saveFocus() { const a = document.activeElement; if (a && a !== document.body && !a.closest(".lightbox")) focusStack.push(a); }
function restoreFocus() { const a = focusStack.pop(); if (a && a.isConnected && typeof a.focus === "function") { try { a.focus({preventScroll: true}); return; } catch (e) {} } if (sheetOpen()) focusFirst($("#sheet")); }
function syncInert() {
  const modal = sheetOpen() || !!document.querySelector(".lightbox");
  [document.querySelector(".top"), $("#nav"), $("#main"), $("#dogChip")].forEach(el => { if (el) el.inert = modal; });
}
/* Datoteke: <label> s hidden inputom ne može dobiti fokus tipkovnicom, pa ga pretvaramo u gumb (Enter/Space otvara odabir). */
function upgradeFileLabel(l) {
  if (l.dataset.fileBtn) return; const inp = l.querySelector('input[type="file"]'); if (!inp) return;
  l.dataset.fileBtn = "1"; if (!l.hasAttribute("tabindex")) l.tabIndex = 0; if (!l.hasAttribute("role")) l.setAttribute("role", "button");
  l.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inp.click(); } });
}
function upgradeFileLabels(root) {
  if (!root || !root.querySelectorAll) return;
  if (root.tagName === "LABEL" && root.querySelector('input[type="file"]')) upgradeFileLabel(root);
  root.querySelectorAll("label").forEach(l => { if (l.querySelector('input[type="file"]')) upgradeFileLabel(l); });
}
/* Fokus ostaje unutar otvorenog lista/prozora dok se ne zatvori (Tab / Shift+Tab). */
document.addEventListener("keydown", e => {
  if (e.key !== "Tab") return;
  const root = [...document.querySelectorAll(".lightbox")].pop() || (sheetOpen() ? $("#sheet") : document.querySelector("#tour"));
  if (!root) return;
  const f = focusables(root); if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey) { if (i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } }
  else if (i < 0 || i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});

/* ---------- sheet ---------- */
let onClose = null;
export function openSheet(title, html, opts = {}) {
  window.stopAnims && window.stopAnims();
  const sh = $("#sheet"), wasOpen = sh.classList.contains("open");
  if (!wasOpen) saveFocus();
  $("#sheetTitle").textContent = title; favSheet(opts.fav); $("#sheetBody").innerHTML = html; $("#sheetBack").innerHTML = ic("back");
  if (!wasOpen) { sh.classList.add("open"); document.body.style.overflow = "hidden"; history.pushState({sheet:1}, ""); }
  if (!opts.keep) sh.scrollTop = 0;
  onClose = opts.onClose || null;
  window.initAnims && window.initAnims($("#sheetBody"));
  hydrate($("#sheetBody"));
  if (!wasOpen) focusFirst(sh);
  syncInert();
}
export function closeSheet(fromPop) {
  const sh = $("#sheet"); if (!sh.classList.contains("open")) return;
  if (onClose && onClose() === false) { if (fromPop) history.pushState({sheet:1}, ""); return; }
  onClose = null; window.stopAnims && window.stopAnims();
  sh.classList.remove("open"); document.body.style.overflow = "";
  if (!fromPop && history.state && (history.state.sheet || history.state.lb)) history.back();
  syncInert(); if (!document.querySelector(".lightbox")) restoreFocus();
  bus.dispatchEvent(new CustomEvent("change", {detail:{}}));
}
export const sheetOpen = () => $("#sheet").classList.contains("open");

/* ---------- prozori preko svega (lightbox): tipka/gesta Natrag ih zatvara ---------- */
let skipPop = 0;
export function showBox(box, cancel) { saveFocus(); document.body.appendChild(box); box._cancel = cancel || null; history.pushState({lb:1}, ""); focusFirst(box); syncInert(); }
export function hideBox(box) { if (!box.isConnected) return; box.remove(); if (history.state && history.state.lb) { skipPop++; history.back(); } syncInert(); restoreFocus(); }
/* zatvara gornji prozor (Esc ili Natrag); vraća true ako je nešto zatvoreno */
export function closeTopBox(fromPop) {
  const box = [...document.querySelectorAll(".lightbox")].pop(); if (!box) return false;
  if (fromPop) { box.remove(); syncInert(); restoreFocus(); } else hideBox(box);
  box._cancel && box._cancel(); return true;
}
/* popstate: prvo prozor, pa sheet; preskače korake koje smo sami pokrenuli */
export function onBack() {
  if (skipPop) { skipPop--; return; }
  if (closeTopBox(true)) return;
  if (sheetOpen()) closeSheet(true);
}

/* ---------- mediji (fotografije i video) ---------- */
const urls = new Map();
export async function compressImage(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .85));
    const t = document.createElement("canvas"); const tk = Math.min(1, 240 / Math.max(c.width, c.height)); t.width = Math.round(c.width*tk); t.height = Math.round(c.height*tk);
    t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
    return {blob, w:c.width, h:c.height, thumb: t.toDataURL("image/jpeg", .7)};
  } catch (e) { return {blob:file, w:0, h:0, thumb:""}; }
}
export async function addMedia(file, meta = {}) {
  const isImg = /^image\//.test(file.type), isVid = /^video\//.test(file.type);
  let blob = file, w = 0, h = 0, thumb = "";
  if (isImg) ({blob, w, h, thumb} = await compressImage(file));
  const id = uid("m-");
  await blobs.put(id, blob);
  const rec = save(Object.assign({id, c:"media", mime: isImg ? "image/jpeg" : file.type || "application/octet-stream", kind: isImg ? "img" : isVid ? "vid" : "file", name: file.name || id, size: blob.size, w, h, thumb, at: Date.now(), dog: S.dogId, pending: true}, meta));
  bus.dispatchEvent(new CustomEvent("media-added", {detail: rec}));
  return rec;
}
export async function mediaUrl(id) {
  if (urls.has(id)) return urls.get(id);
  let b = await blobs.get(id);
  if (!b && window.SYNC) b = await window.SYNC.fetchMedia(id);
  if (!b) return "";
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
export const ytThumb = id => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
export function mediaThumbs(ids) {
  return `<div class="thumbs">${(ids||[]).map(id => { const m = get(id); if (!m) return "";
    if (m.kind === "yt") return `<button class="thumb vid" data-view="${esc(id)}" aria-label="YouTube video" style="background-image:url('${ytThumb(m.yt)}')">${ic("play")}</button>`;
    if (m.kind === "file") return `<button class="thumb file" data-view="${esc(id)}" title="${esc(m.name||"")}" aria-label="${esc(L("Dokument", "Document") + " " + (m.name||""))}">${ic("doc")}<span>${esc(/pdf/.test(m.mime||"") ? "PDF" : (String(m.name||"").split(".").pop() || "").slice(0, 4).toUpperCase())}</span></button>`;
    return m.kind === "vid"
    ? `<button class="thumb vid" data-view="${esc(id)}" aria-label="Video"${m.yt ? ` style="background-image:url('${ytThumb(m.yt)}')"` : ""}>${ic("play")}</button>`
    : `<button class="thumb" data-view="${esc(id)}" aria-label="Fotografija" style="background-image:url('${esc(m.thumb||"")}')"></button>`; }).join("")}</div>`;
}
export async function hydrate(root) {
  upgradeFileLabels(root);
  root.querySelectorAll("[data-media]").forEach(async el => { const u = await mediaUrl(el.dataset.media); if (u) el.src = u; });
}
export const ytId = u => { const m = String(u||"").trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/) || String(u||"").trim().match(/^([A-Za-z0-9_-]{11})$/); return m ? m[1] : ""; };
export function ytEmbed(id, title) {
  const box = document.createElement("div"); box.className = "lightbox"; box.setAttribute("role","dialog");
  box.innerHTML = `<button class="iconbtn lbx" aria-label="Zatvori">${ic("x")}</button><div class="ytwrap"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1" title="${esc(title||"YouTube video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
   <div class="lbbar"><a class="btn sm ghost" style="color:#fff;border-color:#fff6" href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}" target="_blank" rel="noopener">${ic("ext")}Otvori u YouTubeu</a></div>`;
  showBox(box);
  box.querySelector(".lbx").onclick = () => hideBox(box);
  box.onclick = e => { if (e.target === box) hideBox(box); };
}
export function viewMedia(id) {
  const m = get(id); if (!m) return;
  if (m.kind === "yt") { ytEmbed(m.yt, m.note); return; }
  if (m.kind === "file") { viewDoc(m); return; }
  const box = document.createElement("div"); box.className = "lightbox"; box.setAttribute("role","dialog");
  box.innerHTML = `<button class="iconbtn lbx" aria-label="Zatvori">${ic("x")}</button>${m.kind === "vid" ? `<video controls playsinline data-media="${esc(id)}"></video>` : `<img alt="" data-media="${esc(id)}">`}
   <div class="lbbar"><button class="btn sm" data-share-media="${esc(id)}">${ic("send")}Podijeli</button>${m.yt ? `<button class="btn sm ghost" style="color:#fff;border-color:#fff6" data-yt="${esc(m.yt)}">${ic("yt")}Na YouTubeu</button>` : ""}<span class="small">${esc(m.note||"")}</span></div>`;
  showBox(box); hydrate(box);
  box.querySelector(".lbx").onclick = () => hideBox(box);
  box.onclick = e => { if (e.target === box) hideBox(box); };
}
/* PDF i ostali dokumenti: PDF se prikazuje u pregledniku (gdje ga preglednik zna prikazati), uvijek se može otvoriti ili preuzeti */
async function viewDoc(m) {
  const u = await mediaUrl(m.id); if (!u) { toast("alert", L("Dokument nije dostupan na ovom uređaju", "The document isn't available on this device")); return; }
  const pdf = /pdf/.test(m.mime || ""), mobile = matchMedia("(pointer:coarse)").matches;
  const box = document.createElement("div"); box.className = "lightbox doc"; box.setAttribute("role","dialog");
  box.innerHTML = `<button class="iconbtn lbx" aria-label="${esc(L("Zatvori", "Close"))}">${ic("x")}</button>
   ${pdf && !mobile ? `<iframe class="docframe" title="${esc(m.name || "PDF")}"></iframe>` : `<div class="card docbig">${ic("doc")}<b></b><span class="small mute">${pdf ? "PDF" : esc(m.mime || "")}${m.size ? " · " + Math.max(1, Math.round(m.size / 1024)) + " KB" : ""}</span></div>`}
   <div class="lbbar"><a class="btn sm" target="_blank" rel="noopener">${ic("ext")}${L("Otvori", "Open")}</a><a class="btn sm ghost" style="color:#fff;border-color:#fff6">${ic("download")}${L("Preuzmi", "Download")}</a><button class="btn sm ghost" style="color:#fff;border-color:#fff6" data-share-media="${esc(m.id)}">${ic("send")}${L("Podijeli", "Share")}</button><span class="small">${esc(m.note||"")}</span></div>`;
  const fr = box.querySelector("iframe"); if (fr) fr.src = u;
  const nm = box.querySelector(".docbig b"); if (nm) nm.textContent = m.name || "";
  const [open, dl] = box.querySelectorAll(".lbbar a"); open.href = u; dl.href = u; dl.download = m.name || (pdf ? "document.pdf" : "document");
  showBox(box);
  box.querySelector(".lbx").onclick = () => hideBox(box);
  box.onclick = e => { if (e.target === box) hideBox(box); };
}
/* jednostavan prikaz Markdowna (naslovi, popisi, odlomci) kao čisti tekst, bez HTML-a iz odgovora */
export function fillMsg(el, text) {
  el.textContent = ""; let ul = null;
  String(text).replace(/```(?:sapa|json)[\s\S]*?```/g, "").replace(/\*\*/g,"").split("\n").forEach(line => { const l = line.trim(); if (!l || /^```/.test(l)) { ul = null; return; }
    if (/^([-*•]|\d+[.)])\s+/.test(l)) { if (!ul) { ul = document.createElement("ul"); el.appendChild(ul); } const li = document.createElement("li"); li.textContent = l.replace(/^([-*•]|\d+[.)])\s+/,""); ul.appendChild(li); return; }
    ul = null; const p = document.createElement(l.startsWith("#") ? "h3" : "p"); p.textContent = l.replace(/^#+\s*/,""); el.appendChild(p); });
}
/* mali obrazac preko svega (ne zatvara otvoreni sheet) */
export function formBox(title, html) {
  return new Promise(res => {
    const box = document.createElement("div"); box.className = "lightbox"; box.innerHTML = `<form class="card" style="max-width:460px;width:100%;margin:auto"><h3>${esc(title)}</h3>${html}<div class="row wrapr" style="margin-top:14px"><button class="btn" type="submit">U redu</button><button class="btn ghost" type="button" data-no>Odustani</button></div></form>`;
    showBox(box, () => res(null)); const f = box.querySelector("form"); const first = f.querySelector("input,select,textarea"); first && first.focus();
    f.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); hideBox(box); res(v); };
    box.querySelector("[data-no]").onclick = () => { hideBox(box); res(null); };
  });
}
/* gumb za dodavanje fotografije ili videa */
export function attachBtn(key, label, accept = "image/*,video/*") {
  return `<span class="attachgrp"><label class="btn ghost sm attach">${ic("camera")}${label || "Foto / video"}<input type="file" accept="${esc(accept)}" multiple data-attach="${esc(key)}" hidden></label><button type="button" class="btn ghost sm" data-ytlink="${esc(key)}">${ic("yt")}YouTube link</button></span>`;
}
export function readFiles(input) { return [...(input.files || [])]; }

/* ---------- dijalog potvrde unutar stranice ---------- */
export function confirmBox(text, okLabel = "Da") {
  return new Promise(res => {
    const box = document.createElement("div"); box.className = "lightbox"; box.innerHTML = `<div class="card" style="max-width:420px;margin:auto"><p></p><div class="row" style="margin-top:12px"><button class="btn" data-ok>${esc(okLabel)}</button><button class="btn ghost" data-no>Odustani</button></div></div>`;
    box.querySelector("p").textContent = text; showBox(box, () => res(false));
    box.querySelector("[data-ok]").onclick = () => { hideBox(box); res(true); };
    box.querySelector("[data-no]").onclick = () => { hideBox(box); res(false); };
  });
}
