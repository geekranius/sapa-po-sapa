/* Paw to Paw Meshtastic konektor · GPL-3.0-or-later (vidi /mesh/LICENSE)
   Meshtastic u pregledniku: spajanje (Bluetooth ili USB), automatsko postavljanje vlasnikovog uređaja i ogrlice,
   praćenje uživo preko vlasnikovog uređaja (samo se ponovno spaja kad veza pukne), zvono i daljinski profil potrage.
   Biblioteka @meshtastic/core (GPL-3.0) učitava se tek kad zatreba. */
import { L } from "./l10n.js";
import { makePlan, applyPlan, applyRegion, needsRegion, alreadySet, positionToFix, describeDevice, channelUrl, remoteSetProfile, ring, b64, nodeAliases, addContact, presetOk, PROFILES } from "./mesh-config.js";

let lib = null;
/* Biblioteka za zapisnik u paketu očekuje Node (process, Buffer): bez ove zamjene se u pregledniku uopće ne učita */
function nodeShim() { const g = globalThis; g.process = g.process || {env: {}, version: "", cwd: () => "/"}; g.Buffer = g.Buffer || {isBuffer: () => false}; }
export async function meshLib() { if (!lib) { nodeShim(); lib = await import("./vendor/meshtastic.js"); } return lib; }
export const meshSupport = () => ({bt: !!navigator.bluetooth, usb: !!navigator.serial});
export const meshHint = () => L("Meshtastic se spaja preko Bluetootha ili USB kabela u Chromeu ili Edgeu (Android, Windows, macOS, Linux). Safari na iPhoneu to ne podržava.",
  "Meshtastic connects over Bluetooth or a USB cable in Chrome or Edge (Android, Windows, macOS, Linux). Safari on iPhone doesn’t support it.");

const wait = ms => new Promise(r => setTimeout(r, ms));
const within = (p, ms, err) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(err), ms); })]).finally(() => clearTimeout(t)); };
const fail = (code, msg) => Object.assign(new Error(msg), {code});
const noAnswer = kind => fail("silent", kind === "usb"
  ? L("Uređaj ne odgovara. Provjeri USB kabel (mora prenositi podatke, ne samo puniti) i zatvori druge programe koji ga koriste.", "The device isn’t answering. Check the USB cable (it must carry data, not just charge) and close other programs that use it.")
  : L("Uređaj ne odgovara. Približi ga, provjeri je li upaljen i odspojen u Meshtastic aplikaciji. Ako te preglednik pita za PIN, upiši onaj sa zaslona uređaja (bez zaslona: 123456).", "The device isn’t answering. Bring it closer, check that it’s on and disconnected in the Meshtastic app. If the browser asks for a PIN, enter the one on the device screen (no screen: 123456)."));
const lost = () => fail("lost", L("Veza s uređajem je prekinuta. Drži ga blizu i pokušaj ponovno.", "The connection to the device was lost. Keep it close and try again."));

/* poruka preglednika → što korisnik može napraviti (null = sam je zatvorio prozor za odabir) */
export function explain(e, kind) {
  if (e && typeof e.code === "string") return e.message;   // naša poruka (DOMException ima brojčani code)
  const n = (e && e.name) || "", m = (e && e.message) || String(e);
  if (n === "NotFoundError" && !/adapter/i.test(m)) return null;
  if (/adapter/i.test(m)) return L("Bluetooth je isključen. Uključi ga na mobitelu ili računalu pa pokušaj ponovno.", "Bluetooth is off. Turn it on on your phone or computer and try again.");
  if (n === "NotAllowedError" || n === "SecurityError") return L("Preglednik nema dopuštenje. Dopusti Chromeu „Uređaji u blizini” (Android: Postavke → Aplikacije → Chrome → Dopuštenja) i upiši ispravan PIN.", "The browser doesn’t have permission. Allow Chrome “Nearby devices” (Android: Settings → Apps → Chrome → Permissions) and enter the correct PIN.");
  if (kind === "usb" && (n === "InvalidStateError" || n === "NetworkError")) return L("USB uređaj koristi drugi program ili kartica. Zatvori ga pa pokušaj ponovno.", "Another program or tab is using the USB device. Close it and try again.");
  if (n === "NetworkError" || n === "NotSupportedError" || /gatt/i.test(m)) return L("Spajanje nije uspjelo. Najčešće je uređaj već spojen u Meshtastic aplikaciji: ondje ga odspoji, približi ga i pokušaj ponovno.", "Couldn’t connect. Most often the device is already connected in the Meshtastic app: disconnect it there, bring it closer and try again.");
  return m;
}

/* odabir uređaja (prozor preglednika, treba dodir korisnika). Rezultat vrijedi do zatvaranja stranice, pa se na isti uređaj može spojiti opet bez pitanja. */
export async function pick(kind) {
  if (kind === "usb") return {kind, port: await navigator.serial.requestPort()};
  const M = await meshLib();
  return {kind, device: await navigator.bluetooth.requestDevice({filters: [{services: [M.TransportWebBluetooth.ServiceUuid]}]})};
}
/* spajanje: vraća {dev, st, handle, gone, close()} kad uređaj pošalje sve postavke */
export async function connect(handle, onStatus = () => {}) {
  const M = await meshLib(), {kind} = handle;
  onStatus(L("Spajam se…", "Connecting…"));
  let late = false;
  const opening = kind === "usb" ? M.TransportWebSerial.createFromPort(handle.port, 115200) : M.TransportWebBluetooth.createFromDevice(handle.device);
  opening.then(t => { if (late) t.disconnect(); }, () => {});   // spojilo se nakon isteka: ne ostavljaj uređaj zauzetim
  let transport;
  try { transport = await within(opening, 30000, noAnswer(kind)); }
  catch (e) { late = true; if (kind === "bt") { try { handle.device.gatt.disconnect(); } catch (x) {} } throw e; }
  const dev = new M.MeshDevice(transport), S = M.Types.DeviceStatusEnum;
  try { dev.log.settings.minLevel = 7; } catch (e) {}
  const st = {cfg: {}, mod: {}, chans: {}, nodes: {}, my: null};
  let heard = Date.now(), n = 0;
  dev.events.onFromRadio.subscribe(() => { heard = Date.now(); if (++n % 10 === 0) onStatus(L(`Čitam postavke uređaja… (${n})`, `Reading the device settings… (${n})`)); });
  dev.events.onMyNodeInfo.subscribe(m => st.my = m.myNodeNum);
  dev.events.onConfigPacket.subscribe(c => st.cfg[c.payloadVariant.case] = c.payloadVariant.value);
  dev.events.onModuleConfigPacket.subscribe(c => st.mod[c.payloadVariant.case] = c.payloadVariant.value);
  dev.events.onChannelPacket.subscribe(c => st.chans[c.index] = c);
  dev.events.onNodeInfoPacket.subscribe(x => st.nodes[x.num] = x);
  let configured, dropped, closing = false;
  const done = new Promise(r => configured = r), gone = new Promise(r => dropped = r);
  dev.events.onDeviceStatus.subscribe(s => { if (s === S.DeviceConfigured) configured(true); if (s === S.DeviceDisconnected) dropped(closing); });
  const c = {dev, st, lib: M, kind, handle, gone,
    async close() { closing = true; dropped(true); try { await Promise.race([dev.disconnect(), wait(2500)]); } catch (e) {}
      if (kind === "bt") { try { handle.device.gatt.disconnect(); } catch (e) {} } }};
  onStatus(L("Čitam postavke uređaja…", "Reading the device settings…"));
  dev.configure().catch(() => {});
  /* čeka dok podaci stižu (uređaj s puno čvorova šalje dugo); 15 s tišine = uređaj ne odgovara */
  let state; do { state = await Promise.race([done, gone.then(() => "gone"), wait(1000)]); } while (!state && Date.now() - heard < 15000);
  if (state !== true || !st.my || !st.cfg.lora) { await c.close(); throw state === "gone" ? lost() : noAnswer(kind); }
  const me = st.nodes[st.my], hw = me && me.user ? me.user.hwModel : null;
  return Object.assign(c, {info: describeDevice(M, st.cfg), user: me && me.user, name: (me && me.user && me.user.longName) || (handle.device && handle.device.name) || "", hw: hw != null ? enumName(M.Protobuf.Mesh.HardwareModel, hw) : ""});
}
const enumName = (E, v) => { for (const k in E) if (E[k] === v && isNaN(+k)) return k; return String(v); };

/* ponovno spajanje na isti uređaj (npr. dok se ponovno pokreće); stop() → true prekida */
export async function reconnect(handle, {ms = 90000, first = 0, onStatus = () => {}, stop = () => false} = {}) {
  const end = Date.now() + ms; let err = lost(), gap = 2000; await wait(first);
  while (!stop() && Date.now() < end) {
    try { const c = await connect(handle, onStatus); if (stop()) { await c.close(); break; } return c; } catch (e) { err = e; }
    await wait(gap); gap = Math.min(gap * 1.5, 15000);
  }
  throw err;
}

export const ownerKey = c => c.st.cfg.security && c.st.cfg.security.publicKey && c.st.cfg.security.publicKey.length === 32 ? b64(c.st.cfg.security.publicKey) : null;
/* nov uređaj: najprije regija (tada nastaju ključ i konačan broj čvora), pa ponovno čitanje postavki */
export async function prepare(c, plan, log, onStatus) {
  if (!needsRegion(c.st)) return c;
  log(L("Nov uređaj: postavljam regiju, zatim se ponovno pokreće…", "New device: setting the region, then it restarts…"));
  await Promise.race([applyRegion(c.lib, c.dev, plan, c.st.cfg), c.gone]); await c.close();
  c = await reconnect(c.handle, {first: 6000, onStatus});
  if (needsRegion(c.st)) { await c.close(); throw fail("region", L("Uređaj nije prihvatio regiju. Provjeri je u naprednim postavkama i pokušaj ponovno.", "The device didn’t accept the region. Check it in the advanced settings and try again.")); }
  return c;
}
/* zapisivanje traje; ako veza pukne, biblioteka bi zauvijek čekala potvrdu */
const guard = (c, p) => Promise.race([p.catch(e => { throw e instanceof Error ? e : lost(); }), c.gone.then(() => { throw lost(); })]);
/* postavljanje jednog uređaja; plan iz mesh-config.makePlan */
export async function provision(c, plan, log) {
  plan.cur = {cfg: c.st.cfg, mod: c.st.mod, chans: c.st.chans, user: c.user};
  await guard(c, applyPlan(c.lib, c.dev, plan, log));
  await c.close();
  return plan;
}
export const isSet = (c, plan) => alreadySet(c.lib, c.st, plan);
export { makePlan, PROFILES, channelUrl, presetOk, nodeAliases };

/* ---------- praćenje uživo preko vlasnikovog uređaja ----------
   dogs: [{num, key, …}]; ogrlica se prepoznaje po broju čvora ili po broju izvedenom iz njezina ključa (firmware 2.8). */
export class MeshLive {
  constructor(c, dogs, {onFix, onBattery, onHeard, onNum} = {}) {
    this.c = c; this.subs = []; this.cb = {onFix, onBattery, onHeard, onNum}; this.rings = new Map();
    this.dogs = dogs.map(d => { const n = c.st.nodes[d.num], key = d.key || (n && n.user && n.user.publicKey && n.user.publicKey.length === 32 ? b64(n.user.publicKey) : null); return {d, key, nums: nodeAliases(d.num, key), num: d.num, batt: null, heard: 0}; });
    const E = c.dev.events;
    this.subs.push(E.onMeshPacket.subscribe(p => { const x = this.of(p.from); if (x) { x.hops = p.hopStart ? Math.max(0, p.hopStart - p.hopLimit) : null; this.hear(x, p.from); } }));
    this.subs.push(E.onPositionPacket.subscribe(p => { const x = this.of(p.from); if (x) this.fix(x, p, {hops: x.hops}); }));
    this.subs.push(E.onTelemetryPacket.subscribe(p => { const x = this.of(p.from), v = p.data && p.data.variant; if (x && v && v.case === "deviceMetrics") this.battery(x, v.value); }));
    for (const x of this.dogs) { const n = c.st.nodes[x.num], has = n && n.user && n.user.publicKey && n.user.publicKey.length === 32 && b64(n.user.publicKey) === x.key;
      if (x.key && !has) addContact(c.lib, c.dev, {num: x.num, key: x.key, name: `${x.d.name || "Pas"} (pas)`}).catch(() => {}); }
    /* što vlasnikov uređaj već zna o ogrlici: zadnja lokacija i baterija odmah, bez čekanja */
    for (const x of this.dogs) for (const num of x.nums) { const n = c.st.nodes[num]; if (!n) continue;
      if (n.deviceMetrics) this.battery(x, n.deviceMetrics);
      if (n.lastHeard) x.heard = Math.max(x.heard, Math.min(n.lastHeard * 1000, Date.now()));
      if (n.position && n.position.time) this.fix(x, {from: num, data: n.position}, {}); }
  }
  of(num) { return this.dogs.find(x => x.nums.includes(num)); }
  hear(x, from) {
    x.heard = Date.now();
    if (from !== x.num) { x.num = from; this.cb.onNum && this.cb.onNum(x, from); }
    if (this.rings.has(x)) { const t = this.rings.get(x); this.rings.delete(x); if (Date.now() - t < 1800000) ring(this.c.dev, x.num).catch(() => {}); }   // probudila se: ponovi zvono
    this.cb.onHeard && this.cb.onHeard(x);
  }
  battery(x, m) { if (m.batteryLevel == null) return; x.batt = Math.min(100, m.batteryLevel); this.cb.onBattery && this.cb.onBattery(x, x.batt); }
  fix(x, p, meta) { const f = positionToFix(p, meta); if (!f) return; if (x.batt != null) f.batt = x.batt; this.cb.onFix && this.cb.onFix(x, f); }
  request(x) { for (const n of x.nums.length > 1 && !x.heard ? x.nums : [x.num]) this.c.dev.requestPosition(n).catch(() => {}); }
  /* Ogrlica u štednji poruku ne čuje dok spava: zvono se ponovi kad se sljedeći put javi */
  ring(x) { if (Date.now() - x.heard > 20000) this.rings.set(x, Date.now()); ring(this.c.dev, x.num).catch(() => {}); return !this.rings.has(x); }
  profile(x, profile, ms, signal) { return remoteSetProfile(this.c.lib, this.c.dev, x.num, profile, ms, signal); }
  async stop() { for (const u of this.subs) { try { typeof u === "function" ? u() : u && u.unsubscribe && u.unsubscribe(); } catch (e) {} } await this.c.close(); }
}
