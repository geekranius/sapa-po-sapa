// Integracijski test API-ja za praćenje: lokalni Cloudflare Worker (wrangler dev, D1 lokalno),
// lažni Telegram i Web Push poslužitelj. Provjerava prijem, zone, upozorenja, VAPID potpis, link uživo, cron.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const PORT = 8790, B = `http://localhost:${PORT}/api/track`;
const got = {tg: [], push: []};
const fake = createServer((q, s) => { let b = ""; q.on("data", d => b += d); q.on("end", () => {
  if (q.url.startsWith("/tg")) got.tg.push({url: q.url, body: b}); else got.push.push({url: q.url, auth: q.headers.authorization, ttl: q.headers.ttl});
  s.writeHead(q.url.includes("/gone") ? 410 : 201, {"content-type": "application/json"}); s.end('{"ok":true}'); }); }).listen(8791);
const wr = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["wrangler", "dev", "-c", "tests/wrangler.test.toml", "--local", "--port", String(PORT), "--test-scheduled", "--persist-to", mkdtempSync(join(tmpdir(), "d1-"))], {stdio: ["ignore", "pipe", "pipe"]});
let log = ""; wr.stdout.on("data", d => log += d); wr.stderr.on("data", d => log += d);
const errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function up() { for (let i = 0; i < 90; i++) { try { const r = await fetch(`http://localhost:${PORT}/api/config`); if (r.ok) return; } catch (e) {} await wait(1000); } throw new Error("wrangler se nije pokrenuo\n" + log); }
const api = async (path, opt = {}, key) => { const r = await fetch(B + path, Object.assign({headers: Object.assign({"content-type": "application/json"}, key ? {authorization: "Bearer " + key} : {})}, opt)); let j = null; try { j = await r.json(); } catch (e) {} return {s: r.status, j}; };
try {
  await up();
  const home = {lat: 45.8, lon: 15.95};
  const n = await api("/new", {method: "POST", body: JSON.stringify({name: "Ogrlica", dog: "Roxy"})});
  ok(n.s === 200 && n.j.id && n.j.key && n.j.ingest, "novi tragač");
  const {id, key, ingest} = n.j;
  ok((await api("/" + id, {}, "krivi")).s === 401, "krivi ključ odbijen");
  const f = await api(`/${id}/fences`, {method: "PUT", body: JSON.stringify({fences: [{id: "dom", name: "Dvorište", kind: "circle", lat: home.lat, lon: home.lon, r: 100, mode: "safe"}, {id: "bad", kind: "circle", lat: 1, lon: 1, r: 1}]})}, key);
  ok(f.j && f.j.fences === 1, "zone spremljene, neispravna odbijena");
  await api(`/${id}/settings`, {method: "PUT", body: JSON.stringify({battLow: 20, staleMin: 5, tg: {token: "123:ABC", chat: "-100"}})}, key);
  const vk = (await api("/vapid")).j.key; ok(vk && vk.length > 80, "VAPID javni ključ");
  const sub = await api("/sub", {method: "POST", body: JSON.stringify({endpoint: "http://localhost:8791/push/abc", keys: {}, trackers: [{id, key}]})});
  ok(sub.j && sub.j.sid && sub.j.trackers.length === 1, "pretplata na obavijesti");
  // OsmAnd: unutra, pa vani
  const t0 = Date.now() - 600000;
  let r = await fetch(`${B}/osmand?id=${ingest}&lat=${home.lat}&lon=${home.lon}&timestamp=${Math.round(t0 / 1000)}&batt=80&accuracy=6`);
  ok(r.status === 200 && (await r.text()) === "OK", "OsmAnd prijem");
  ok((await fetch(`${B}/osmand?id=krivi&lat=1&lon=1`)).status === 401, "krivi token za slanje odbijen");
  r = await fetch(`${B}/osmand?id=${ingest}&lat=${home.lat + 0.002}&lon=${home.lon}&timestamp=${Math.round((t0 + 60000) / 1000)}&batt=79&accuracy=6`);
  await wait(1500);
  let st = await api("/" + id, {}, key);
  ok(st.j.alerts.some(a => a.type === "exit" && /izašao/.test(a.msg)), "upozorenje: izlazak iz zone");
  ok(got.tg.some(x => x.url.includes("/sendMessage") && x.body.includes("izašao")) && got.tg.some(x => x.url.includes("/sendLocation")), "Telegram poruka i lokacija");
  ok(got.push.length >= 1 && /^vapid t=/.test(got.push[0].auth || ""), "Web Push poslan s VAPID zaglavljem");
  // provjera potpisa JWT-a javnim ključem
  if (got.push[0]) { const [, t, k] = got.push[0].auth.match(/t=([^,]+), k=(.+)$/); const [h, p, sg] = t.split(".");
    const b64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
    const pub = await crypto.subtle.importKey("raw", b64(k), {name: "ECDSA", namedCurve: "P-256"}, false, ["verify"]);
    ok(await crypto.subtle.verify({name: "ECDSA", hash: "SHA-256"}, pub, b64(sg), new TextEncoder().encode(h + "." + p)), "VAPID potpis valjan");
    ok(JSON.parse(new TextDecoder().decode(b64(p))).aud === "http://localhost:8791", "VAPID aud"); }
  const inbox = await fetch(`${B}/inbox?sid=${sub.j.sid}&k=${sub.j.secret}`).then(x => x.json());
  ok(inbox.alerts && inbox.alerts[0] && inbox.alerts[0].type === "exit", "service worker dohvaća upozorenje");
  // serija iz aplikacije (Meshtastic/most): baterija niska, povratak u zonu
  const batch = await api("/ingest", {method: "POST", body: JSON.stringify({fixes: [{lat: home.lat, lon: home.lon, t: t0 + 90000, batt: 12, src: "mesh"}]})}, ingest);
  ok(batch.j && batch.j.alerts.includes("back") && batch.j.alerts.includes("battery"), "povratak u zonu i niska baterija");
  // Traccar Client JSON
  r = await fetch(`${B}/osmand`, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({device_id: ingest, location: {timestamp: new Date(t0 + 100000).toISOString(), coords: {latitude: home.lat, longitude: home.lon + 0.0001, accuracy: 9}, battery: {level: 0.11}}})});
  ok(r.status === 200, "Traccar JSON prijem");
  const pos = await api(`/${id}/pos?from=${t0 - 1000}`, {}, key);
  ok(pos.j.pos.length === 4 && pos.j.pos[0].t < pos.j.pos[3].t, "vremenska crta: 4 točke redom");
  // link uživo
  const sh = await api(`/${id}/share`, {method: "POST", body: JSON.stringify({hours: 2})}, key);
  const pub = await api(`/share/${sh.j.token}`);
  ok(pub.s === 200 && pub.j.dog === "Roxy" && pub.j.last && Array.isArray(pub.j.track) && pub.j.track.length === 0, "javni link ne otkriva ranije lokacije");
  await api(`/${id}/share`, {method: "DELETE"}, key); ok((await api(`/share/${sh.j.token}`)).s === 404, "link ukinut");
  // cron: tragač se ne javlja (zadnja točka je stara > 5 min)
  await api(`/${id}/settings`, {method: "PUT", body: JSON.stringify({staleMin: 1})}, key);
  await fetch(`http://localhost:${PORT}/__scheduled?cron=*/15+*+*+*+*`); await wait(1500);
  st = await api("/" + id, {}, key); ok(st.j.alerts.some(a => a.type === "stale"), "cron: upozorenje da se tragač ne javlja");
  // rotacija tokena i brisanje
  const rot = await api(`/${id}/rotate`, {method: "POST"}, key); ok(rot.j.ingest && rot.j.ingest !== ingest, "novi token za slanje");
  ok((await fetch(`${B}/osmand?id=${ingest}&lat=1&lon=1`)).status === 401, "stari token više ne radi");
  ok((await api("/" + id, {method: "DELETE"}, key)).s === 200 && (await api("/" + id, {}, key)).s === 401, "brisanje tragača");
  // stare lokacije (starije od 30 dana) se ne prihvaćaju
  const n2 = await api("/new", {method: "POST", body: JSON.stringify({name: "Ogrlica 2", dog: "Roxy"})});
  const {id: id2, key: key2, ingest: ing2} = n2.j, old = Date.now() - 40 * 864e5;
  await fetch(`${B}/osmand?id=${ing2}&lat=${home.lat}&lon=${home.lon}&timestamp=${Math.round(old / 1000)}`);
  const p2 = await api(`/${id2}/pos?from=${old - 3600e3}&to=${old + 3600e3}`, {}, key2);
  ok(p2.s === 200 && p2.j.pos.length === 0, "stara lokacija (40 dana) se ne spremi");
  // promjena geometrije zone resetira stanje: nema lažne obavijesti o izlasku
  await api(`/${id2}/fences`, {method: "PUT", body: JSON.stringify({fences: [{id: "z1", name: "Dom", kind: "circle", lat: home.lat, lon: home.lon, r: 100, mode: "safe"}]})}, key2);
  const tn = Date.now() - 120000;
  await api("/ingest", {method: "POST", body: JSON.stringify({fixes: [{lat: home.lat, lon: home.lon, t: tn}]})}, ing2);
  await api(`/${id2}/fences`, {method: "PUT", body: JSON.stringify({fences: [{id: "z1", name: "Dom", kind: "circle", lat: home.lat + 0.01, lon: home.lon, r: 100, mode: "safe"}]})}, key2);
  await api("/ingest", {method: "POST", body: JSON.stringify({fixes: [{lat: home.lat, lon: home.lon, t: tn + 10000}]})}, ing2);
  const a2 = await api(`/${id2}/alerts`, {}, key2);
  ok(!a2.j.alerts.some(a => a.type === "exit"), "promjena geometrije zone ne stvara lažni izlazak");
  await api(`/${id2}`, {method: "DELETE"}, key2);
  // FindHub Guard bridge: uparivanje kodom, popis tagova, odabir po psu, uvoz lokacija
  const bkey = "owner-bridge-key-abcdefghijklmnopqrstuvwxyz";
  const bs = await api("/findhub/start", {method: "POST", body: JSON.stringify({key: bkey, name: "Test kućanstvo"})});
  ok(bs.s === 200 && bs.j.id && bs.j.code && bs.j.exp, "bridge: početak povezivanja");
  const bid = bs.j.id, code = bs.j.code;
  const pr = await api("/findhub/pair", {method: "POST", body: JSON.stringify({code, name: "FindHub Guard test"})});
  ok(pr.s === 200 && pr.j.bridgeId === bid && pr.j.token, "bridge: FindHub Guard upisao kod");
  const btok = pr.j.token;
  ok((await api("/findhub/pair", {method: "POST", body: JSON.stringify({code})})).s === 404, "bridge: kod je jednokratni");
  const authO = {authorization: "Bearer " + bkey, "content-type": "application/json"};
  let jr = await fetch(`${B}/findhub/${bid}`, {headers: authO}); let jj = await jr.json();
  ok(jr.status === 200 && jj.ok && jj.paired && jj.tags.length === 0, "bridge: vlasnik vidi povezano bez tagova");
  let rr = await fetch(`${B}/findhub/devices`, {method: "POST", headers: {authorization: "Bearer " + btok, "content-type": "application/json"}, body: JSON.stringify({tags: [{id: "can-1", name: "Roxy ogrlica"}, {id: "can-2", name: "Kljucevi"}]})});
  jj = await rr.json();
  ok(rr.status === 200 && jj.ok && jj.selected.length === 0, "bridge: popis tagova s računa");
  jj = await (await fetch(`${B}/findhub/${bid}`, {headers: authO})).json();
  ok(jj.tags.length === 2 && jj.tags.every(x => !x.selected), "bridge: vlasnik vidi sve tagove s računa");
  const trkA = (await api("/new", {method: "POST", body: JSON.stringify({name: "Roxy ogrlica", dog: "Roxy"})})).j;
  rr = await fetch(`${B}/findhub/${bid}/selection`, {method: "PUT", headers: authO, body: JSON.stringify({tags: [{tag: "can-1", name: "Roxy ogrlica", selected: true, dogName: "Roxy", trkId: trkA.id}, {tag: "can-2", name: "Kljucevi", selected: false}]})});
  jj = await rr.json();
  ok(rr.status === 200 && jj.ok && jj.tags.find(x => x.tag === "can-1").selected && !jj.tags.find(x => x.tag === "can-2").selected, "bridge: odabir taga po psu");
  rr = await fetch(`${B}/findhub/status`, {headers: {authorization: "Bearer " + btok}}); jj = await rr.json();
  ok(rr.status === 200 && jj.selected.length === 1 && jj.selected[0] === "can-1", "bridge: FindHub Guard dobiva odabrane tagove");
  const tf = Date.now() - 20000;
  rr = await fetch(`${B}/findhub/ingest`, {method: "POST", headers: {authorization: "Bearer " + btok, "content-type": "application/json"}, body: JSON.stringify({fixes: [{tag: "can-1", lat: home.lat, lon: home.lon, t: tf, acc: 6}, {tag: "can-2", lat: 1, lon: 1, t: tf, acc: 5}]})});
  jj = await rr.json();
  ok(rr.status === 200 && jj.ok && jj.stored === 1, "bridge: lokacija odabranog taga spremljena, neodabrani se ignorira");
  // Find Hub obavijest (mirror iz Find Hub aplikacije) -> vidljiva vlasniku u Paw to Pawu
  rr = await fetch(`${B}/findhub/notif`, {method: "POST", headers: {authorization: "Bearer " + btok, "content-type": "application/json"}, body: JSON.stringify({events: [{t: Date.now(), title: "Roxy ogrlica", body: "Oznaka je ostavljena iza tebe."}]})});
  jj = await rr.json();
  ok(rr.status === 200 && jj.ok && jj.stored === 1, "bridge: Find Hub obavijest spremljena");
  jj = await (await fetch(`${B}/findhub/${bid}`, {headers: authO})).json();
  ok(Array.isArray(jj.events) && jj.events.some(e => e.title === "Roxy ogrlica" && /ostavljena/.test(e.body)), "bridge: vlasnik vidi Find Hub obavijest");
  const tp = await api(`/${trkA.id}/pos?from=${tf - 1000}`, {}, trkA.key), tt = await api(`/${trkA.id}`, {}, trkA.key);
  ok(tp.j.pos.length === 1 && tt.j.last && Math.abs(tt.j.last.lat - home.lat) < 1e-6 && tt.j.dog === "Roxy", "bridge: lokacija stiže u Paw to Paw tracker psa");
  ok((await fetch(`${B}/findhub/devices`, {method: "POST", headers: {authorization: "Bearer krivi", "content-type": "application/json"}, body: "{}"})).status === 401, "bridge: krivi bridge token odbijen");
  rr = await fetch(`${B}/findhub/${bid}/code`, {method: "PUT", headers: authO, body: "{}"}); jj = await rr.json();
  ok(rr.status === 200 && /^[A-Z0-9]{8}$/.test(jj.code), "bridge: novi kod");
  ok((await fetch(`${B}/findhub/${bid}`, {method: "DELETE", headers: {authorization: "Bearer krivi-kljuc"}})).status === 401, "bridge: tuđi ključ ne može odspojiti");
  rr = await fetch(`${B}/findhub/${bid}`, {method: "DELETE", headers: authO});
  ok(rr.status === 200 && (await fetch(`${B}/findhub/${bid}`, {headers: authO})).status === 401 && (await fetch(`${B}/findhub/status`, {headers: {authorization: "Bearer " + btok}})).status === 401, "bridge: odspajanje poništava oba ključa");
  ok((await api(`/${trkA.id}`, {}, trkA.key)).j.last, "bridge: nakon odspajanja lokacije tragača ostaju");
  await api(`/${trkA.id}`, {method: "DELETE"}, trkA.key);
  // ograničenje broja novih tragača po IP-u
  let limited = false;
  for (let i = 0; i < 25 && !limited; i++) { const rr = await api("/new", {method: "POST", body: JSON.stringify({name: "T" + i, dog: "Roxy"})}); if (rr.s === 429) limited = true; }
  ok(limited, "rate limit za nove tragače");
} catch (e) { errs.push(String(e.stack || e)); }
wr.kill(); fake.close();
if (errs.length) { console.error(errs.join("\n")); if (process.env.DEBUG) console.error(log); process.exit(1); }
console.log("API test praćenja OK"); process.exit(0);
