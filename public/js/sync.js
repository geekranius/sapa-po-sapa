/* Google: prijava, Drive sinkronizacija kućanstva, mediji, dijeljenje (Google kalendar: gcal.js) */
import * as REG from "./reg.js";
import { S, local, merge, list, get, save, blobs, bus } from "./core.js";
import { APP_NAME, L, lang } from "./i18n.js";

const FOLDER = APP_NAME, FOLDERS = ["Paw to Paw", "Šapa po šapa"];   // mape iz ranijih inačica zovu se „Šapa po šapa”
const DRIVE = "https://www.googleapis.com/auth/drive.file";
const BASE = ["openid", "email", "profile", DRIVE];
const NO_DRIVE = "Google Drive dozvola nije dana. Prijavi se ponovno i u Googleovom prozoru označi kućicu za Google Drive (ili „Odaberi sve”).";
const NO_SCOPE = "Google nije dao potrebnu dozvolu. Prijavi se ponovno i u Googleovom prozoru označi sve tražene kućice.";
/* samo neosjetljive dozvole (Drive: datoteke aplikacije, kalendar: kalendar aplikacije) — bez Googleove provjere aplikacije */
export const SC = {
  cal: "https://www.googleapis.com/auth/calendar.app.created"
};
let cfg = null, tok = local.get("gtok", null), gisReady = null, pullT = null, pushT = null, busy = false;
let granted = local.get("gscopes", []);
export const status = { state: "off", msg: "", last: local.get("lastSync", 0), email: local.get("gmail", "") };
const setStatus = (state, msg) => { status.state = state; status.msg = msg || ""; bus.dispatchEvent(new CustomEvent("sync-status")); };

export async function config() {
  if (cfg) return cfg;
  try { const r = await fetch("/api/config", {cache:"no-store"}); if (r.ok) cfg = await r.json(); } catch (e) {}
  cfg = Object.assign({googleClientId:"", serverAuth:false, googleApiKey:"", googleAppId:""}, cfg || {});
  const own = local.get("gclient", "");
  if (own) { cfg.googleClientId = own; cfg.serverAuth = false; cfg.googleApiKey = local.get("gapikey", "") || cfg.googleApiKey; cfg.googleAppId = local.get("gappid", "") || cfg.googleAppId; cfg.own = true; }
  return cfg;
}
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = res; s.onerror = () => rej(new Error("Ne mogu učitati " + src)); document.head.appendChild(s); }); }
function loadGis() { if (!gisReady) gisReady = (window.google && google.accounts) ? Promise.resolve() : loadScript("https://accounts.google.com/gsi/client"); return gisReady; }
export const connected = () => !!(local.get("grefresh", "") || tok);
export const household = () => local.get("folder", null);
export const hasScope = s => granted.includes(s);
function addScopes(str) { if (!str) return; granted = [...new Set(granted.concat(String(str).split(/\s+/).filter(Boolean)))]; local.set("gscopes", granted); }

const popupError = e => new Error(e.type === "popup_failed_to_open" ? L("Preglednik je blokirao Googleov prozor za prijavu. Dopusti skočne prozore za ovu stranicu i pokušaj ponovno.", "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.") : "Prijava otkazana");
/* ---------- prijava (svaki korisnik svojim Google računom; podaci idu u njegov Drive) ---------- */
export async function signIn(extra = []) {
  const c = await config(); if (!c.googleClientId) throw new Error("Nedostaje Google Client ID (vidi upute u postavkama).");
  await loadGis();
  const scope = BASE.concat(extra).join(" ");
  if (c.serverAuth) {
    const code = await new Promise((res, rej) => { const cl = google.accounts.oauth2.initCodeClient({client_id:c.googleClientId, scope, ux_mode:"popup", include_granted_scopes:true, callback: r => r.code ? res(r.code) : rej(new Error(r.error || "Prijava otkazana")), error_callback: e => rej(popupError(e))}); cl.requestCode(); });
    const r = await fetch("/api/google/token", {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({code, invite: local.get("invite", ""), uid: REG.uid(), reg: REG.regConsent() === true, lang, pwa: REG.pwa()})});
    const j = await r.json();
    if (r.status === 403 && /^beta_/.test(j.error || "")) { const e = new Error(j.error === "beta_full" ? L("Trenutno je popunjen broj testnih korisnika. Pokušaj ponovno kasnije.", "All tester places are currently taken. Please try again later.") : L("Aplikacija je trenutno u zatvorenoj beti: prijava je moguća samo uz pozivnicu.", "The app is currently in closed beta: you can only sign in with an invitation.")); e.beta = j.error; throw e; }
    if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || "Zamjena tokena nije uspjela");
    requireDrive(j);
    if (j.refresh_token) local.set("grefresh", j.refresh_token);
    setTok(j);
  } else {
    const j = await new Promise((res, rej) => { const cl = google.accounts.oauth2.initTokenClient({client_id:c.googleClientId, scope, include_granted_scopes:true, callback: r => r.access_token ? res(r) : rej(new Error(r.error || "Prijava otkazana")), error_callback: e => rej(popupError(e))}); cl.requestAccessToken({prompt: tok ? "" : "consent"}); });
    requireDrive(j);
    setTok(j);
  }
  try { const me = await (await api("https://www.googleapis.com/oauth2/v3/userinfo")).json(); status.email = me.email || ""; local.set("gmail", status.email); local.set("gname", me.given_name || me.name || ""); } catch (e) {}
  setStatus("ok", "Povezano"); REG.useFeat("google"); REG.regSync(true);
  return status.email;
}
/* dodatna dozvola tek kad zatreba (kalendar) */
export async function ensureScope(s) {
  if (hasScope(s) && connected()) return;
  await signIn([s]);
  if (!hasScope(s)) throw new Error("Dozvola nije dana. Pokušaj ponovno i označi traženu dozvolu.");
}
/* Google dopušta da korisnik odznači pojedinu dozvolu; bez Drivea aplikacija ne radi */
function requireDrive(j) {
  if (!j.scope || String(j.scope).split(/\s+/).includes(DRIVE)) return;
  local.set("grefresh", ""); local.set("gtok", null); tok = null;
  throw new Error(NO_DRIVE);
}
function setTok(j) { tok = {t: j.access_token, exp: Date.now() + (j.expires_in || 3500) * 1000 - 60000}; local.set("gtok", tok); addScopes(j.scope); }
export function signOut() { local.set("ytok", null); local.set("grefresh", ""); local.set("gtok", null); local.set("gscopes", []); granted = []; tok = null; status.email = ""; local.set("gmail", ""); setStatus("off"); }
export async function token(interactive) {
  if (tok && tok.exp > Date.now()) return tok.t;
  const rt = local.get("grefresh", "");
  if (rt) {
    const r = await fetch("/api/google/refresh", {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({refresh_token: rt})});
    if (r.ok) { setTok(await r.json()); return tok.t; }
    if (r.status === 400 || r.status === 401) local.set("grefresh", "");
  }
  if (interactive) { await signIn(); return tok.t; }
  setStatus("auth", "Potrebna je ponovna prijava u Google"); throw new Error("auth");
}
export async function api(url, opts = {}, interactive) {
  const t = await token(interactive);
  const r = await fetch(url, Object.assign({}, opts, {headers: Object.assign({Authorization: "Bearer " + t}, opts.headers || {})}));
  if (r.status === 401) { tok = null; local.set("gtok", null); if (!interactive) throw new Error("auth"); }
  if (!r.ok && r.status !== 204) { let m = r.status + ""; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) {} if (r.status === 403 && /insufficient authentication scopes/i.test(m)) m = NO_SCOPE; throw Object.assign(new Error(m), {status: r.status}); }
  return r;
}
const DRV = "https://www.googleapis.com/drive/v3/files";
const q = s => encodeURIComponent(s);
async function findOrCreateFolder(name, parent) {
  const query = `mimeType='application/vnd.google-apps.folder' and name='${name.replace(/'/g,"\\'")}' and trashed=false` + (parent ? ` and '${parent}' in parents` : "");
  const j = await (await api(`${DRV}?q=${q(query)}&fields=files(id,name)&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true`)).json();
  if (j.files && j.files[0]) return j.files[0].id;
  const body = {name, mimeType:"application/vnd.google-apps.folder"}; if (parent) body.parents = [parent];
  return (await (await api(DRV + "?fields=id&supportsAllDrives=true", {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify(body)})).json()).id;
}
async function subfolders(root) {
  const f = local.get("subs", {}); if (f.root === root && f.sync && f.media && f.ok > Date.now() - 600000) return f;
  /* podmape su možda ručno obrisane (u otpadu): provjeri ih svakih 10 min i napravi nove ako treba */
  if (f.root === root && f.sync && f.media && (await folderAlive(f.sync)) && (await folderAlive(f.media))) { f.ok = Date.now(); local.set("subs", f); return f; }
  const n = {root, sync: await findOrCreateFolder("sync", root), media: await findOrCreateFolder("media", root), ok: Date.now()};
  if (f.sync && f.sync !== n.sync) local.set("myFile", "");
  if (f.media !== n.media) local.set("mediaCheck", 0);
  local.set("subs", n); return n;
}

/* ---------- kućanstvo ---------- */
export async function createHousehold() {
  const id = await findOrCreateFolderTop();
  local.set("folder", {id, name: FOLDER}); local.set("seen", {}); local.set("myFile", "");
  await subfolders(id); await syncNow(); return id;
}
async function findOrCreateFolderTop() {
  const body = {name: FOLDER, mimeType:"application/vnd.google-apps.folder", description: L("Podaci aplikacije Šapa po šapa (trening, šetnje, hrana, zdravlje psa)", "Paw to Paw app data (training, walks, food, dog health)")};
  return (await (await api(DRV + "?fields=id", {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify(body)}, true)).json()).id;
}
export async function listHouseholds() {
  const query = `mimeType='application/vnd.google-apps.folder' and (${FOLDERS.map(n => `name='${n}'`).join(" or ")}) and trashed=false`;
  const j = await (await api(`${DRV}?q=${q(query)}&fields=files(id,name,modifiedTime,owners(displayName,emailAddress),shared)&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true`, {}, true)).json();
  return j.files || [];
}
/* pridruživanje: pričeka sinkronizaciju koja je možda već u tijeku i javi grešku (da korisnik ne ostane bez podataka i bez poruke) */
export async function joinHousehold(id) {
  local.set("folder", {id, name: FOLDER}); local.set("seen", {}); local.set("myFile", ""); local.set("subs", {});
  await subfolders(id);
  for (let i = 0; busy && i < 200; i++) await new Promise(r => setTimeout(r, 150));
  await syncNow();
  if (!household()) throw new Error(status.msg || L("Mapa kućanstva nije dostupna.", "The household folder isn’t available."));
  if (status.state === "err" || status.state === "auth") throw new Error(status.msg);
}
/* brzi pregled mape kućanstva (bez stvaranja podmapa): koliko uređaja sinkronizira i kad je zadnja promjena */
export async function peekHousehold(id) {
  const sq = `mimeType='application/vnd.google-apps.folder' and name='sync' and '${id}' in parents and trashed=false`;
  const sf = ((await (await api(`${DRV}?q=${q(sq)}&fields=files(id)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`)).json()).files || [])[0];
  if (!sf) return {devices: 0, last: 0};
  const fs = (await (await api(`${DRV}?q=${q(`'${sf.id}' in parents and trashed=false`)}&fields=files(id,modifiedTime)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`)).json()).files || [];
  return {devices: fs.length, last: fs.reduce((m, f) => Math.max(m, Date.parse(f.modifiedTime) || 0), 0)};
}
export function leaveHousehold() { local.set("folder", null); local.set("subs", {}); local.set("seen", {}); local.set("myFile", ""); }
export async function shareWith(email, msg) {
  const h = household(); if (!h) throw new Error("Prvo napravi ili odaberi kućanstvo");
  await api(`${DRV}/${h.id}/permissions?sendNotificationEmail=true&emailMessage=${q(msg || L("Pozivam te u Šapa po šapa: zajednički trening i briga o psu.", "Join me in Paw to Paw: training and caring for our dog together."))}&supportsAllDrives=true`, {method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({role:"writer", type:"user", emailAddress: email})}, true);
  /* zatvorena beta: ukućanin kojeg pozoveš može se prijaviti i bez pozivnice (ne troši mjesto) */
  try { const t = await token(false); if (t) await fetch("/api/beta/household", {method:"POST", headers:{"content-type":"application/json", authorization: "Bearer " + t}, body: JSON.stringify({email})}); } catch (e) {}
}
export async function listShares() {
  const h = household(); if (!h) return [];
  const j = await (await api(`${DRV}/${h.id}/permissions?fields=permissions(id,emailAddress,role,displayName)&supportsAllDrives=true`, {}, true)).json();
  return j.permissions || [];
}
/* ukidanje pristupa mapi kućanstva (može samo vlasnik mape) */
export async function unshare(permId) {
  const h = household(); if (!h) throw new Error("Nema kućanstva");
  await api(`${DRV}/${h.id}/permissions/${encodeURIComponent(permId)}?supportsAllDrives=true`, {method:"DELETE"}, true);
}
export const folderLink = () => household() ? "https://drive.google.com/drive/folders/" + household().id : "";

/* ---------- sinkronizacija ---------- */
/* mapa kućanstva obrisana na Driveu (u otpadu ili nestala): ne pišemo više u nju */
async function folderAlive(id) {
  try { const j = await (await api(`${DRV}/${id}?fields=id,trashed&supportsAllDrives=true`)).json(); return !j.trashed; }
  catch (e) { if (/404|not found|File not found/i.test(e.message)) return false; throw e; }
}
export async function pull() {
  const h = household(); if (!h) return 0;
  const f = await subfolders(h.id);
  const seen = local.get("seen", {}), devs = []; let n = 0, pageToken = "", mineFound = false;
  do {
    const j = await (await api(`${DRV}?q=${q(`'${f.sync}' in parents and trashed=false`)}&fields=nextPageToken,files(id,name,modifiedTime)&pageSize=200${pageToken ? "&pageToken=" + pageToken : ""}&supportsAllDrives=true&includeItemsFromAllDrives=true`)).json();
    for (const file of j.files || []) {
      devs.push(String(file.name).replace(/\.json$/, ""));
      if (file.name === S.dev + ".json") { local.set("myFile", file.id); mineFound = true; continue; }
      if (seen[file.id] === file.modifiedTime) continue;
      const data = await (await api(`${DRV}/${file.id}?alt=media&supportsAllDrives=true`)).json();
      n += merge(data.recs || []); seen[file.id] = file.modifiedTime;
    }
    pageToken = j.nextPageToken || "";
  } while (pageToken);
  /* vlastita datoteka je ručno obrisana (ili je u otpadu): push napravi novu sa svim zapisima, ne piše u otpad */
  if (!mineFound) local.set("myFile", "");
  local.set("seen", seen); local.set("devs", devs); return n;
}
/* zapisi koje ovaj uređaj šalje: svoji, i „siročad” čiji uređaj više nema datoteku u mapi kućanstva
   (npr. obrisani podaci preglednika ili stara adresa aplikacije), da ne nestanu ukućanima */
function outbox() { const devs = new Set(local.get("devs", [])); return [...S.recs.values()].filter(r => r.d === S.dev || (devs.size && !devs.has(r.d))); }
export async function push() {
  const h = household(); if (!h) return;
  const f = await subfolders(h.id);
  await uploadPendingMedia(f.media);
  const body = JSON.stringify({app:"sapa-po-sapa", v:1, device:S.dev, person:S.me, at:Date.now(), recs: outbox()});
  let id = local.get("myFile", "");
  if (id) {
    try { await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media&supportsAllDrives=true`, {method:"PATCH", headers:{"content-type":"application/json"}, body}); return; }
    catch (e) { if (!/404|not found/i.test(e.message)) throw e; }
  }
  id = (await (await multipart({name: S.dev + ".json", parents:[f.sync], mimeType:"application/json"}, new Blob([body], {type:"application/json"}))).json()).id;
  local.set("myFile", id);
}
async function multipart(meta, blob) {
  const fd = new FormData();
  fd.append("metadata", new Blob([JSON.stringify(meta)], {type:"application/json"}));
  fd.append("file", blob);
  return api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id&supportsAllDrives=true", {method:"POST", body: fd});
}
/* slike i dokumenti koji su na Driveu obrisani, a ovaj uređaj ih još ima: ponovno ih pošalji (provjera najviše svakih 30 min) */
async function restoreMissingMedia(folder) {
  if (local.get("mediaCheck", 0) > Date.now() - 1800000) return;
  const have = new Set(); let pageToken = "";
  do {
    const j = await (await api(`${DRV}?q=${q(`'${folder}' in parents and trashed=false`)}&fields=nextPageToken,files(id)&pageSize=1000${pageToken ? "&pageToken=" + pageToken : ""}&supportsAllDrives=true&includeItemsFromAllDrives=true`)).json();
    (j.files || []).forEach(x => have.add(x.id)); pageToken = j.nextPageToken || "";
  } while (pageToken);
  for (const m of list("media", r => r.drive && !have.has(r.drive))) if (await blobs.get(m.id)) save(Object.assign({}, m, {drive: null, pending: true}), true);
  local.set("mediaCheck", Date.now());
}
async function uploadPendingMedia(folder) {
  await restoreMissingMedia(folder);
  for (const m of list("media", r => r.pending && !r.drive)) {
    const b = await blobs.get(m.id); if (!b) continue;
    const ext = m.kind === "img" ? "jpg" : (m.mime.split("/")[1] || "bin");
    const id = (await (await multipart({name: m.id + "." + ext, parents:[folder]}, b)).json()).id;
    save(Object.assign({}, m, {drive:id, pending:false}), true);
  }
}
export async function fetchMedia(id) {
  const m = get(id); if (!m || !m.drive || !household()) return null;
  try { const b = await (await api(`${DRV}/${m.drive}?alt=media&supportsAllDrives=true`)).blob(); await blobs.put(id, b); return b; } catch (e) { return null; }
}
export async function syncNow(interactive) {
  if (!household() || busy) return;
  busy = true; setStatus("busy", "Sinkronizacija…");
  try {
    if (interactive) await token(true);
    if (!(await folderAlive(household().id))) { leaveHousehold(); setStatus("err", "Mapa kućanstva je obrisana na Google Driveu. Napravi novo kućanstvo ili se pridruži postojećem."); busy = false; bus.dispatchEvent(new CustomEvent("change", {detail: {remote: true}})); return; }
    await pull(); await push();
    status.last = Date.now(); local.set("lastSync", status.last); setStatus("ok", "Sinkronizirano");
  } catch (e) { setStatus(e.message === "auth" ? "auth" : "err", e.message === "auth" ? "Prijavi se ponovno u Google" : "Greška: " + e.message); }
  busy = false;
}
export function startAuto() {
  bus.addEventListener("saved", () => { if (!household()) return; clearTimeout(pushT); pushT = setTimeout(() => syncNow(), 4000); });
  clearInterval(pullT); pullT = setInterval(() => { if (document.visibilityState === "visible" && household()) syncNow(); }, 90000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && household()) syncNow(); });
  if (household() && connected()) syncNow();
}

/* ---------- Google Picker: odabir dijeljene mape kućanstva ---------- */
let pickerReady = null;
async function loadPicker() {
  if (!pickerReady) pickerReady = (async () => { if (!window.gapi) await loadScript("https://apis.google.com/js/api.js"); await new Promise(r => gapi.load("picker", r)); })();
  return pickerReady;
}
export async function pickFolder() {
  const c = await config(); const t = await token(true); await loadPicker();
  if (!c.googleApiKey) throw new Error("Nedostaje Google API ključ za odabir mape (GOOGLE_API_KEY).");
  return new Promise((res, rej) => {
    const shared = new google.picker.DocsView(google.picker.ViewId.FOLDERS).setSelectFolderEnabled(true).setIncludeFolders(true).setOwnedByMe(false).setMimeTypes("application/vnd.google-apps.folder");
    const mine = new google.picker.DocsView(google.picker.ViewId.FOLDERS).setSelectFolderEnabled(true).setIncludeFolders(true).setMimeTypes("application/vnd.google-apps.folder");
    const b = new google.picker.PickerBuilder().addView(shared).addView(mine).setOAuthToken(t).setDeveloperKey(c.googleApiKey).setLocale(L("hr", "en")).setTitle(L("Odaberi mapu „Šapa po šapa”", "Pick the “Paw to Paw” or “Šapa po šapa” folder"))
      .setCallback(d => { if (d.action === google.picker.Action.PICKED) res(d.docs[0].id); else if (d.action === google.picker.Action.CANCEL) rej(new Error("Odabir otkazan")); });
    if (c.googleAppId) b.setAppId(c.googleAppId);
    b.build().setVisible(true);
  });
}

window.SYNC = { fetchMedia, connected };
