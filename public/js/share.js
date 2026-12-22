/* Dijeljenje: Telegram grupa (bot) i WhatsApp / sustavno dijeljenje */
import { list, save, get, blobs, local } from "./core.js";

export const tgCfg = () => (list("settings", r => r.id === "settings_tg")[0]) || {id:"settings_tg", c:"settings", token:"", chat:"", chatName:"", auto:{ach:true, walk:true, ses:false, vet:true, mood:false, photo:false}};
export const setTg = v => save(Object.assign({}, tgCfg(), v, {id:"settings_tg", c:"settings"}));
export const tgReady = () => { const c = tgCfg(); return !!(c.token && c.chat); };

async function tgCall(method, body, isForm) {
  const c = tgCfg(); if (!c.token) throw new Error("Telegram bot nije postavljen");
  const url = `https://api.telegram.org/bot${c.token}/${method}`;
  const init = isForm ? {method:"POST", body} : {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify(body)};
  let r; try { r = await fetch(url, init); } catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(url), init); }
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || "Telegram greška");
  return j.result;
}
export async function tgFindChats(token) {
  const old = tgCfg(); if (token) setTg({token});
  const res = await tgCall("getUpdates", {limit: 100, allowed_updates: ["message","my_chat_member"]});
  const m = new Map();
  res.forEach(u => { const ch = (u.message && u.message.chat) || (u.my_chat_member && u.my_chat_member.chat); if (ch) m.set(ch.id, ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(" ") || String(ch.id)); });
  if (!token) setTg(old);
  return [...m.entries()].map(([id, name]) => ({id, name}));
}
export async function tgSend(text, mediaIds = []) {
  const c = tgCfg();
  const ids = (mediaIds || []).filter(id => get(id));
  if (!ids.length) return tgCall("sendMessage", {chat_id: c.chat, text, disable_web_page_preview: true});
  const first = get(ids[0]); const b = await blobs.get(ids[0]) || (window.SYNC && await window.SYNC.fetchMedia(ids[0]));
  if (!b) return tgCall("sendMessage", {chat_id: c.chat, text});
  const fd = new FormData(); fd.append("chat_id", c.chat); fd.append("caption", text.slice(0, 1000));
  fd.append(first.kind === "vid" ? "video" : "photo", b, first.kind === "vid" ? "video.mp4" : "foto.jpg");
  return tgCall(first.kind === "vid" ? "sendVideo" : "sendPhoto", fd, true);
}
/* automatsko slanje u grupu ako je uključeno */
export async function autoShare(kind, text, media) {
  const c = tgCfg(); if (!tgReady() || !c.auto || !c.auto[kind]) return;
  try { await tgSend(text, media); } catch (e) { console.warn("Telegram", e); }
}
/* WhatsApp i ostale aplikacije: sustavno dijeljenje s fotografijom ako postoji */
export async function sysShare(text, mediaIds = []) {
  const files = [];
  for (const id of (mediaIds || []).slice(0, 4)) { const m = get(id); const b = await blobs.get(id); if (m && b) files.push(new File([b], m.kind === "vid" ? id + ".mp4" : id + ".jpg", {type: b.type || m.mime})); }
  if (navigator.canShare && files.length && navigator.canShare({files})) { await navigator.share({text, files}); return "shared"; }
  if (navigator.share) { await navigator.share({text}); return "shared"; }
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
  return "wa";
}
export const waLink = text => "https://wa.me/?text=" + encodeURIComponent(text);
