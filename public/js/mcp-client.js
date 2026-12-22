/* MCP link za vlastiti AI: aplikacija šifrira sažetak podataka na uređaju i šalje ga na /api/mcp (Cloudflare Worker),
   a AI (Claude, ChatGPT…) ga čita preko tajnog linka i predlaže upise koje vlasnik potvrđuje. Postavka se sinkronizira u kućanstvu. */
import { S, get, save, dogs, local, bus, ageTxt } from "./core.js";
import { isEn, breedName, L } from "./i18n.js";
import { dossierSections } from "./actions.js";

const B = "/api/mcp/", CFG = "mcp_cfg";
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const aes = key => crypto.subtle.importKey("raw", unb64u(key), "AES-GCM", false, ["encrypt", "decrypt"]);
async function seal(key, obj) { const iv = rand(12); return {iv: b64u(iv), data: b64u(await crypto.subtle.encrypt({name: "AES-GCM", iv}, await aes(key), new TextEncoder().encode(JSON.stringify(obj))))}; }
async function unseal(key, iv, data) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: unb64u(iv)}, await aes(key), unb64u(data)))); }

export const cfg = () => { const r = get(CFG); return r && r.sid && r.key ? r : null; };
export const mcpUrl = (c = cfg()) => c ? `${location.origin}${B}${c.sid}.${c.key}` : "";
async function api(path, opt = {}, key) {
  const r = await fetch(B + path, Object.assign({}, opt, {headers: {"content-type": "application/json", authorization: "Bearer " + key}}));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

export function snapshot() {
  return {v: 1, lang: isEn ? "en" : "hr", at: Date.now(), dogs: dogs().map(d => ({id: d.id, name: d.name, current: d.id === S.dogId,
    summary: [breedName(d.breed), ageTxt(d), d.sex === "f" ? L("ženka", "female") : L("mužjak", "male")].filter(Boolean).join(", "), sections: dossierSections(d)}))};
}
export async function upload() {
  const c = cfg(); if (!c) return false;
  await api(`${c.sid}/snapshot`, {method: "PUT", body: JSON.stringify(Object.assign(await seal(c.key, snapshot()), {lang: isEn ? "en" : "hr"}))}, c.key);
  local.set("mcpUp", Date.now()); return true;
}
export async function enable() {
  const c = save({id: CFG, c: "mcp", sid: b64u(rand(18)), key: b64u(rand(32)), created: Date.now()});
  try { await upload(); } catch (e) { save(Object.assign({}, c, {x: true})); throw e; }
  start(); return c;
}
export async function disable() {
  const c = cfg(); if (!c) return;
  try { await api(c.sid, {method: "DELETE"}, c.key); } catch (e) {}
  save(Object.assign({}, get(CFG), {x: true})); local.set("mcpPending", 0); local.set("mcpUp", 0);
}
export async function rotate() { await disable(); return enable(); }
export async function status() { const c = cfg(); return c ? api(c.sid, {}, c.key) : null; }
export async function proposals() {
  const c = cfg(); if (!c) return [];
  const {proposals: ps} = await api(`${c.sid}/proposals`, {}, c.key), out = [];
  for (const p of ps || []) { try { out.push(Object.assign({id: p.id, at: p.at}, await unseal(c.key, p.iv, p.data))); } catch (e) {} }
  local.set("mcpPending", out.length); return out;
}
export async function drop(id) { const c = cfg(); if (c) { await api(`${c.sid}/proposals/${encodeURIComponent(id)}`, {method: "DELETE"}, c.key); local.set("mcpPending", Math.max(0, local.get("mcpPending", 0) - 1)); } }

/* automatski: osvježi podatke nakon promjena (60 s mirovanja), provjeri prijedloge kad se aplikacija otvori i svakih 5 min */
let started = false, upT = null, pollT = null;
export function start() {
  if (started) return; started = true;
  bus.addEventListener("change", () => { if (!cfg()) return; clearTimeout(upT); upT = setTimeout(() => upload().catch(() => {}), 60000); });
  let last = 0;
  const poll = async () => { if (!cfg() || document.hidden) return; last = Date.now(); const before = local.get("mcpPending", 0);
    try { const n = (await proposals()).length; if (n !== before && /^#?(danas)?$/.test(location.hash.replace("#", "")) && window.APP) window.APP.render(); } catch (e) {} };
  if (cfg() && Date.now() - local.get("mcpUp", 0) > 3600e3) upload().catch(() => {});
  poll(); pollT = setInterval(poll, 300000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  window.addEventListener("hashchange", () => { if (/^#?(danas|mcp)?$/.test(location.hash) && Date.now() - last > 20000) poll(); });
}
