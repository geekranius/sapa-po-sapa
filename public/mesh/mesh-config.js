/* Paw to Paw Meshtastic konektor · GPL-3.0-or-later (vidi /mesh/LICENSE)
   Meshtastic: postavljanje ogrlice (tragača) i vlasnikovog uređaja. Čista logika bez DOM-a:
   isti kod koristi aplikacija (Web Bluetooth/Serial) i test na simuliranim čvorovima (meshtasticd, TCP).
   lib = {Protobuf, create, toBinary, fromBinary} iz vendor/meshtastic paketa. */
import { L } from "./l10n.js";

/* Profili ogrlice: koliko često šalje lokaciju naspram trajanja baterije */
export const PROFILES = {
  save:     {label: "Štednja baterije", note: "Lokacija svakih ~15 min ili kad se pas pomakne 100 m. Baterija traje najdulje.", broadcast: 900, smartMin: 120, smartDist: 100, gps: 300, telemetry: 3600, sleep: true},
  balanced: {label: "Uravnoteženo (preporuka)", note: "Svakih ~5 min, češće kad se pas kreće (50 m). Dobar omjer baterije i praćenja.", broadcast: 300, smartMin: 60, smartDist: 50, gps: 120, telemetry: 1800, sleep: true},
  walk:     {label: "Šetnja i potraga", note: "Svaku minutu, a pri kretanju i češće (20 m). Za šetnju bez povodca ili kad pas nestane; baterija traje kraće.", broadcast: 60, smartMin: 30, smartDist: 20, gps: 30, telemetry: 900, sleep: false}
};
// ALTITUDE | DOP | TIMESTAMP | HEADING | SPEED
export const POS_FLAGS = 1 | 8 | 128 | 256 | 512;

/* Frekvencijski utor: firmver bira utor kao djb2(naziv primarnog kanala) % brojUtora.
   Privatni primarni kanal bi promijenio frekvenciju, pa postavljamo channel_num na utor zadanog
   „LongFast” (javna mreža), da ogrlica i dalje koristi postojeću mrežu i njene repetitore. */
export function djb2(s) { let h = 5381; for (const ch of new TextEncoder().encode(s)) h = ((h << 5) + h + ch) >>> 0; return h; }
const REGION_MHZ = {US: [902, 928], EU_433: [433, 434], EU_868: [869.4, 869.65], ANZ: [915, 928], ANZ_433: [433.05, 434.79], NZ_865: [864, 868], IN: [865, 867], KR: [920, 923], TW: [920, 925], TH: [920, 925], MY_919: [919, 924], SG_923: [917, 925], PH_915: [915, 918], UA_433: [433, 434.7], RU: [868.7, 869.2], BR_902: [902, 907.5]};
/* regije novije od ugrađene biblioteke (config.proto) */
const REGION_NEW = {BR_902: 26};
export const regionCode = (Pb, name) => Pb.Config.Config_LoRaConfig_RegionCode[name] ?? REGION_NEW[name];
const regionName = (Pb, code) => enumKey(Pb.Config.Config_LoRaConfig_RegionCode, code) || Object.keys(REGION_NEW).find(k => REGION_NEW[k] === code);
export const presetOk = p => !!PRESET_BW[p];
const PRESET_BW = {LONG_FAST: 250, LONG_SLOW: 125, VERY_LONG_SLOW: 62.5, MEDIUM_SLOW: 250, MEDIUM_FAST: 250, SHORT_SLOW: 250, SHORT_FAST: 250, LONG_MODERATE: 125, SHORT_TURBO: 500};
export const PRESET_NAME = {LONG_FAST: "LongFast", LONG_SLOW: "LongSlow", VERY_LONG_SLOW: "VLongSlow", MEDIUM_SLOW: "MediumSlow", MEDIUM_FAST: "MediumFast", SHORT_SLOW: "ShortSlow", SHORT_FAST: "ShortFast", LONG_MODERATE: "LongMod", SHORT_TURBO: "ShortTurbo"};
export function slotFor(region, preset) {
  const r = REGION_MHZ[region], bw = PRESET_BW[preset]; if (!r || !bw) return 0;
  const n = Math.floor((r[1] - r[0]) / (bw / 1000)); if (n < 1) return 0;
  return (djb2(PRESET_NAME[preset]) % n) + 1;   // channel_num je 1-based
}
export function slotFreq(region, preset, slot) { const r = REGION_MHZ[region], bw = PRESET_BW[preset] / 1000; return r ? +(r[0] + bw / 2 + (slot - 1) * bw).toFixed(3) : null; }

/* nasumični ključ kanala (AES-256) i PIN */
export const randKey = () => crypto.getRandomValues(new Uint8Array(32));
export const randPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
export const b64 = u8 => btoa(String.fromCharCode(...u8));
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ascii = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export const shortName = s => (ascii(s).replace(/[^A-Za-z0-9]/g, "").toUpperCase() + "PAS").slice(0, 4);
export const chanName = dog => ("Pas" + ascii(dog).replace(/[^A-Za-z0-9]/g, "")).slice(0, 11);

/* ime čvora: firmware 2.8 prima najviše 24 bajta; reže se po cijelim znakovima */
function cutName(s, end = "") { const enc = new TextEncoder(), max = 24 - end.length; let o = ""; for (const ch of String(s)) { if (enc.encode(o + ch).length > max) break; o += ch; } return o.trim() + end; }

const enumKey = (E, v) => Object.keys(E).find(k => E[k] === v);

/* ChannelSet URL (meshtastic.org/e/#...) za ukućane: isti kanal i radio postavke na njihovim uređajima */
export function channelUrl(lib, plan) {
  const {Protobuf: Pb, create, toBinary} = lib;
  const cs = create(Pb.AppOnly.ChannelSetSchema, {
    settings: [create(Pb.Channel.ChannelSettingsSchema, {name: plan.chName, psk: unb64(plan.psk), moduleSettings: create(Pb.Channel.ModuleSettingsSchema, {positionPrecision: 32})})],
    loraConfig: create(Pb.Config.Config_LoRaConfigSchema, loraFields(Pb, plan))
  });
  return "https://meshtastic.org/e/#" + b64(toBinary(Pb.AppOnly.ChannelSetSchema, cs)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function loraFields(Pb, plan) {
  const M = Pb.Config.Config_LoRaConfig_ModemPreset, region = regionCode(Pb, plan.region);
  if (!region) throw new Error(L("Nepoznata regija: ", "Unknown region: ") + plan.region);   // bez regije uređaj ne smije odašiljati
  return {usePreset: true, modemPreset: M[plan.preset], region, hopLimit: plan.hopLimit || 3, txEnabled: true, channelNum: plan.slot || 0, sx126xRxBoostedGain: true};
}
/* Nova poruka s postavkama koje uređaj već ima (i poljima novijeg firmwarea koja biblioteka ne poznaje), uz naše izmjene:
   tako postavljanje ne briše GPIO pinove, kalibraciju baterije, ključeve uređaja i sl. */
export function merged(lib, schema, cur, v) {
  const m = lib.create(schema);
  if (cur) { for (const f of schema.fields) if (cur[f.localName] !== undefined) m[f.localName] = cur[f.localName]; if (cur.$unknown) m.$unknown = cur.$unknown.slice(); }
  return Object.assign(m, v);
}
/* telemetry.device_telemetry_enabled (polje 14, firmware 2.7+): bez njega noviji uređaji ne šalju stanje baterije */
function withFlag(m, no) { m.$unknown = (m.$unknown || []).filter(u => u.no !== no).concat({no, wireType: 0, data: new Uint8Array([1])}); return m; }
/* CRC-32 (IEEE): firmware 2.8 i noviji izvodi broj čvora iz javnog ključa, pa se nakon nadogradnje broj ogrlice promijeni */
export function crc32(u8) { let c = ~0; for (const b of u8) { c ^= b; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return ~c >>> 0; }
/* svi brojevi pod kojima se ogrlica može javiti: spremljeni i onaj izveden iz njezina ključa */
export function nodeAliases(num, key) { const k = typeof key === "string" && key ? unb64(key) : key; return k && k.length === 32 ? [...new Set([num, crc32(k)])] : [num]; }

/* Upoznaj čvor s ključem drugoga. Ogrlica ga sama objavi tek svaka 3 sata, a bez njega daljinska potraga ne radi. */
export function addContact(lib, dev, {num, key, name, short}) {
  const {Protobuf: Pb, create, toBinary} = lib;
  const user = create(Pb.Mesh.UserSchema, {id: "!" + num.toString(16).padStart(8, "0"), longName: cutName(name), shortName: short || shortName(name), publicKey: unb64(key)});
  const msg = create(Pb.Admin.AdminMessageSchema, {payloadVariant: {case: "addContact", value: create(Pb.Admin.SharedContactSchema, {nodeNum: num, user})}});
  return dev.sendPacket(toBinary(Pb.Admin.AdminMessageSchema, msg), Pb.Portnums.PortNum.ADMIN_APP, "self");
}

/* kanal je zadani javni (kratki poznati ključ) ili ga nema */
const publicChan = s => !s || !s.psk || s.psk.length <= 1;
/* ostali privatni kanali vlasnikovog uređaja: postavljanje ih zadržava (najviše 6) */
export function otherChannels(chans, plan) {
  return Object.values(chans || {}).sort((a, b) => a.index - b.index).filter(c => c.role && c.settings && !publicChan(c.settings) && !(c.settings.name === plan.chName && b64(c.settings.psk) === plan.psk)).slice(0, plan.keepPublic ? 6 : 7);
}
/* je li uređaj već na traženom privatnom kanalu i radiju (tada nema ponovnog postavljanja) */
export function alreadySet(lib, st, plan) {
  const c = st.chans[0], l = st.cfg.lora; if (!c || !c.settings || !l) return false;
  const f = loraFields(lib.Protobuf, plan);
  return c.settings.name === plan.chName && b64(c.settings.psk) === plan.psk && l.region === f.region && l.usePreset && l.modemPreset === f.modemPreset && l.channelNum === f.channelNum && !l.overrideFrequency && l.txEnabled;
}
/* Nov uređaj nema regiju, a ključ (i na firmwareu 2.8 broj čvora) dobije tek kad je postavimo. Zato regija ide u zasebnom koraku, prije ostalog. */
export const needsRegion = st => !st.cfg.lora || !st.cfg.lora.region;
export async function applyRegion(lib, dev, plan, cur) {
  const {Protobuf: Pb, create, toBinary} = lib, C = Pb.Config;
  const lora = merged(lib, C.Config_LoRaConfigSchema, cur && cur.lora, loraFields(Pb, plan));
  /* Bez begin/commit: firmware 2.8 pri postavljanju regije odmah promijeni broj čvora, pa commit na stari broj ne bi stigao.
     Potvrda zato možda ne dođe (2.7 se odmah ponovno pokrene); ishod se provjerava ponovnim čitanjem postavki. */
  const msg = create(Pb.Admin.AdminMessageSchema, {payloadVariant: {case: "setConfig", value: create(C.ConfigSchema, {payloadVariant: {case: "lora", value: lora}})}});
  await Promise.race([dev.sendPacket(toBinary(Pb.Admin.AdminMessageSchema, msg), Pb.Portnums.PortNum.ADMIN_APP, "self").catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
}

/* Plan postavljanja: što će se zapisati na uređaj (prikazuje se i korisniku prije potvrde) */
export function makePlan({role, dog, person, region, preset, profile = "balanced", psk, chName, pin, adminKey, slot, keepPublic = true, tz = "CET-1CEST,M3.5.0,M10.5.0/3"}) {
  const p = PROFILES[profile] || PROFILES.balanced;
  return {role, dog, person, region: region || "EU_868", preset: preset || "LONG_FAST", slot: slot || slotFor(region || "EU_868", preset || "LONG_FAST"),
    profile, prof: p, psk: psk || b64(randKey()), chName: chName || chanName(dog), pin: pin || randPin(), adminKey: adminKey || null, keepPublic, tz,
    longName: role === "tracker" ? cutName(dog, " (pas)") : cutName(`${person || "Vlasnik"} · ${dog}`),
    short: role === "tracker" ? shortName(dog) : shortName(person || "VLAS")};
}

/* Zapisivanje plana na spojeni uređaj (MeshDevice). plan.peer = {num, key, name} vlasnikovog uređaja (samo za ogrlicu). plan.cur = trenutne postavke uređaja {cfg, mod, chans, user}. Uređaj se nakon potvrde ponovno pokreće. */
export async function applyPlan(lib, dev, plan, log = () => {}) {
  const {Protobuf: Pb, create} = lib, C = Pb.Config, MC = Pb.ModuleConfig, CH = Pb.Channel;
  const tracker = plan.role === "tracker", P = plan.prof, cur = plan.cur || {}, cc = cur.cfg || {}, cm = cur.mod || {};
  const cfg = (c, schema, v) => dev.setConfig(create(C.ConfigSchema, {payloadVariant: {case: c, value: merged(lib, schema, cc[c], v)}}));
  const mod = (c, m) => dev.setModuleConfig(create(MC.ModuleConfigSchema, {payloadVariant: {case: c, value: m}}));
  await dev.beginEditSettings();
  log(L("Uloga i uređaj", "Role and device"));
  await cfg("device", C.Config_DeviceConfigSchema, Object.assign({
    role: tracker ? C.Config_DeviceConfig_Role.TRACKER : C.Config_DeviceConfig_Role.CLIENT,
    rebroadcastMode: tracker ? C.Config_DeviceConfig_RebroadcastMode.LOCAL_ONLY : C.Config_DeviceConfig_RebroadcastMode.ALL,
    tzdef: (cc.device && cc.device.tzdef) || plan.tz
  }, tracker ? {nodeInfoBroadcastSecs: 10800, ledHeartbeatDisabled: true, buzzerMode: C.Config_DeviceConfig_BuzzerMode.NOTIFICATIONS_ONLY} : {nodeInfoBroadcastSecs: 3600}));
  log(L("Lokacija", "Location"));
  await cfg("position", C.Config_PositionConfigSchema, tracker ? {
    gpsMode: C.Config_PositionConfig_GpsMode.ENABLED, fixedPosition: false, gpsUpdateInterval: P.gps, positionBroadcastSecs: P.broadcast,
    positionBroadcastSmartEnabled: true, broadcastSmartMinimumDistance: P.smartDist, broadcastSmartMinimumIntervalSecs: P.smartMin, positionFlags: POS_FLAGS
  } : {positionBroadcastSecs: 900, positionBroadcastSmartEnabled: true, positionFlags: POS_FLAGS});
  if (tracker) {
    log(L("Napajanje", "Power"));
    await cfg("power", C.Config_PowerConfigSchema, {isPowerSaving: P.sleep, waitBluetoothSecs: 60, minWakeSecs: P.sleep ? 20 : 10});
  }
  log(L("Radio (regija, mreža, frekvencija)", "Radio (region, network, frequency)"));
  await cfg("lora", C.Config_LoRaConfigSchema, Object.assign({overrideFrequency: 0}, loraFields(Pb, plan)));
  // Ogrlica uvijek dobije naš PIN. Vlasnikov uređaj samo ako ima javno poznati (123456) ili nikakav; PIN sa zaslona ili vlastiti ostaje.
  const BM = C.Config_BluetoothConfig_PairingMode, bt = cc.bluetooth;
  plan.pinSet = tracker || !bt || bt.mode === BM.NO_PIN || (bt.mode === BM.FIXED_PIN && [0, 123456].includes(bt.fixedPin));
  if (plan.pinSet) { log(L("Bluetooth s PIN-om", "Bluetooth with a PIN"));
    await cfg("bluetooth", C.Config_BluetoothConfigSchema, {enabled: true, mode: BM.FIXED_PIN, fixedPin: +plan.pin}); }
  if (tracker) {
    await cfg("display", C.Config_DisplayConfigSchema, {screenOnSecs: 10});
    await cfg("network", C.Config_NetworkConfigSchema, {wifiEnabled: false});   // štedi bateriju
    if (plan.adminKey) { log(L("Ključ vlasnika (daljinski način potrage)", "Owner’s key (remote search mode)"));
      // ključevi same ogrlice ostaju: bez njih bi firmware napravio nove, pa je vlasnikov uređaj više ne bi prepoznao
      await cfg("security", C.Config_SecurityConfigSchema, {adminKey: [unb64(plan.adminKey)], isManaged: false, serialEnabled: true, adminChannelEnabled: false}); }
  }
  if (tracker && plan.peer) await addContact(lib, dev, plan.peer);
  log(L("Stanje baterije", "Battery status"));
  await mod("telemetry", withFlag(merged(lib, MC.ModuleConfig_TelemetryConfigSchema, cm.telemetry, {deviceUpdateInterval: tracker ? P.telemetry : 1800}), 14));
  if (tracker) await mod("mqtt", merged(lib, MC.ModuleConfig_MQTTConfigSchema, cm.mqtt, {enabled: false}));
  // „Zvoni”: zujalica se oglasi samo na znak BEL (nikad na obične poruke). Pinovi ostaju kako ih je postavio firmware ploče.
  const en = cm.externalNotification;
  plan.canRing = !!(tracker && en && (en.outputBuzzer || en.usePwm));
  if (plan.canRing) { log(L("Zvono za potragu (zujalica)", "Search ring (buzzer)"));
    await mod("externalNotification", merged(lib, MC.ModuleConfig_ExternalNotificationConfigSchema, en, {
      enabled: true, alertBell: true, alertBellBuzzer: true, alertMessage: false, alertMessageBuzzer: false, alertMessageVibra: false, nagTimeout: 30})); }
  else if (tracker) log(L("Ogrlica nema zujalicu: zvonjenje neće biti dostupno", "The collar has no buzzer: ringing won’t be available"));
  log(L("Privatni kanal", "Private channel"));
  const others = tracker ? [] : otherChannels(cur.chans, plan);
  const chan = (index, role, settings) => dev.setChannel(create(CH.ChannelSchema, settings ? {index, role, settings} : {index, role}));
  await chan(0, CH.Channel_Role.PRIMARY, create(CH.ChannelSettingsSchema, {name: plan.chName, psk: unb64(plan.psk), moduleSettings: create(CH.ModuleSettingsSchema, {positionPrecision: 32})}));
  let n = 1;
  // javni kanal (LongFast, zadani ključ) samo na vlasnikovom uređaju i bez slanja lokacije; ogrlica ga nema (štedi bateriju)
  if (!tracker && plan.keepPublic) await chan(n++, CH.Channel_Role.SECONDARY, create(CH.ChannelSettingsSchema, {name: "", psk: new Uint8Array([1]), moduleSettings: create(CH.ModuleSettingsSchema, {positionPrecision: 0})}));
  for (const c of others) await chan(n++, CH.Channel_Role.SECONDARY, c.settings);
  while (n < 8) await chan(n++, CH.Channel_Role.DISABLED);
  // vlasnikov uređaj zadržava ime koje mu je vlasnik dao
  const named = !tracker && cur.user && cur.user.longName && !/^Meshtastic\b/i.test(cur.user.longName);
  if (!named) { log(L("Ime uređaja", "Device name"));
    await dev.setOwner(create(Pb.Mesh.UserSchema, {longName: plan.longName, shortName: plan.short})); }
  log(L("Spremanje (uređaj se ponovno pokreće)", "Saving (the device restarts)"));
  await dev.commitEditSettings();
  return true;
}

/* Pretvaranje Meshtastic poruke s lokacijom u točku za praćenje */
export function positionToFix(pkt, meta = {}) {
  const d = pkt.data || pkt;
  if (!d || d.latitudeI == null || d.longitudeI == null || (d.latitudeI === 0 && d.longitudeI === 0)) return null;
  const rx = pkt.rxTime ? (pkt.rxTime.getTime ? pkt.rxTime.getTime() : pkt.rxTime * 1000) : 0, t = d.time ? d.time * 1000 : rx || Date.now();   // čvor bez sata šalje rxTime 0
  const pdop = d.PDOP || d.pdop || 0;
  return {lat: d.latitudeI / 1e7, lon: d.longitudeI / 1e7, t: Math.min(t, Date.now()), alt: d.altitude ?? null, spd: d.groundSpeed != null ? Math.round(d.groundSpeed * 36) / 10 : null, brg: d.groundTrack ? d.groundTrack / 1e5 : null,
    acc: pdop ? Math.round(pdop / 100 * 5) : (d.precisionBits && d.precisionBits < 32 ? Math.round(23905787.925008 / Math.pow(2, d.precisionBits)) : null), src: "mesh", hops: meta.hops ?? null, snr: meta.snr ?? null};
}

/* Daljinski način potrage: AdminMessage preko mreže (PKI, ključ vlasnika upisan na ogrlicu). */
export function adminPacket(lib, dest, admin, id) {
  const {Protobuf: Pb, create, toBinary} = lib;
  const payload = toBinary(Pb.Admin.AdminMessageSchema, create(Pb.Admin.AdminMessageSchema, admin));
  const pkt = create(Pb.Mesh.MeshPacketSchema, {to: dest, id, wantAck: true, pkiEncrypted: true, channel: 0,
    payloadVariant: {case: "decoded", value: create(Pb.Mesh.DataSchema, {portnum: Pb.Portnums.PortNum.ADMIN_APP, payload, wantResponse: true})}});
  return toBinary(Pb.Mesh.ToRadioSchema, create(Pb.Mesh.ToRadioSchema, {payloadVariant: {case: "packet", value: pkt}}));
}
export function remoteProfileAdmin(lib, profile, sessionPasskey, cur) {
  const {Protobuf: Pb, create} = lib, C = Pb.Config, P = PROFILES[profile];
  return {sessionPasskey, payloadVariant: {case: "setConfig", value: create(C.ConfigSchema, {payloadVariant: {case: "position", value: merged(lib, C.Config_PositionConfigSchema, cur, {
    gpsMode: C.Config_PositionConfig_GpsMode.ENABLED, gpsUpdateInterval: P.gps, positionBroadcastSecs: P.broadcast, positionBroadcastSmartEnabled: true,
    broadcastSmartMinimumDistance: P.smartDist, broadcastSmartMinimumIntervalSecs: P.smartMin, positionFlags: POS_FLAGS})}})}};
}
export function describeDevice(lib, cfgs) {   // čitljiv sažetak trenutnih postavki uređaja
  const C = lib.Protobuf.Config, out = {};
  if (cfgs.lora) { out.region = regionName(lib.Protobuf, cfgs.lora.region); out.preset = enumKey(C.Config_LoRaConfig_ModemPreset, cfgs.lora.modemPreset); out.slot = cfgs.lora.channelNum; }
  if (cfgs.device) out.role = enumKey(C.Config_DeviceConfig_Role, cfgs.device.role);
  if (cfgs.position) { out.broadcast = cfgs.position.positionBroadcastSecs; out.gps = cfgs.position.gpsUpdateInterval; }
  return out;
}

/* Daljinska promjena profila ogrlice preko mreže (vlasnikov uređaj mora imati ključ upisan na ogrlici).
   1) zahtjev za postavkama → odgovor nosi sesijski ključ, 2) postavljanje uz taj ključ, 3) potvrda (ROUTING, bez greške).
   Ogrlica u štednji ne čuje dok spava, zato se svaki korak ponavlja čim se javi. signal (AbortSignal) prekida čekanje. */
export function remoteSetProfile(lib, dev, dest, profile, timeoutMs = 90000, signal) {
  const {Protobuf: Pb, fromBinary} = lib, ADMIN = Pb.Portnums.PortNum.ADMIN_APP, ROUTING = Pb.Portnums.PortNum.ROUTING_APP;
  const rid = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 || 1;
  return new Promise((resolve, reject) => {
    const setIds = new Set(); let setAt = 0, lastAsk = 0, tries = 0, done = false, unsub = null, timer = 0, retry = 0;
    const finish = (err, v) => { if (done) return; done = true; clearTimeout(timer); clearInterval(retry); try { unsub && unsub(); } catch (e) {} err ? reject(err) : resolve(v); };
    const send = (admin, id) => { Promise.resolve(dev.sendRaw(adminPacket(lib, dest, admin, id), id)).catch(() => {}); };   // potvrda stiže kao ROUTING poruka
    const ask = () => { lastAsk = Date.now(); send({payloadVariant: {case: "getConfigRequest", value: Pb.Admin.AdminMessage_ConfigType.POSITION_CONFIG}}, rid()); };
    const waiting = () => setAt && Date.now() - setAt < 15000;   // promjena poslana, čeka se potvrda
    timer = setTimeout(() => finish(new Error(L("Ogrlica nije odgovorila (izvan dometa mreže ili spava). Pokušaj ponovno ili se spoji Bluetoothom.", "The collar didn’t answer (out of mesh range or asleep). Try again or connect over Bluetooth."))), timeoutMs);
    if (signal) signal.addEventListener("abort", () => finish(new Error(L("Prekinuto", "Cancelled"))));
    unsub = dev.events.onMeshPacket.subscribe(p => {
      if (p.from !== dest) return;
      const d = p.payloadVariant && p.payloadVariant.case === "decoded" ? p.payloadVariant.value : null;
      if (d && d.portnum === ROUTING && setIds.has(d.requestId)) {
        let r; try { r = fromBinary(Pb.Mesh.RoutingSchema, d.payload); } catch (e) { return; }
        const err = r.variant && r.variant.case === "errorReason" ? r.variant.value : 0;
        err ? finish(new Error(L(`Ogrlica je odbila promjenu (kod ${err}). Je li ključ vlasnika upisan na ogrlicu?`, `The collar refused the change (code ${err}). Is the owner’s key stored on the collar?`))) : finish(null, {ok: true});
        return;
      }
      if (d && d.portnum === ADMIN && !waiting()) {
        let a; try { a = fromBinary(Pb.Admin.AdminMessageSchema, d.payload); } catch (e) { return; }
        if (a.sessionPasskey && a.sessionPasskey.length) {
          const g = a.payloadVariant, cur = g && g.case === "getConfigResponse" && g.value.payloadVariant.case === "position" ? g.value.payloadVariant.value : null;
          const id = rid(); setIds.add(id); setAt = Date.now(); send(remoteProfileAdmin(lib, profile, a.sessionPasskey, cur), id); return;
        }
      }
      if (!waiting() && Date.now() - lastAsk > 5000) ask();   // ogrlica se upravo javila, znači da je budna
    });
    ask(); retry = setInterval(() => { if (!waiting() && ++tries < 4) ask(); }, 20000);
  });
}

/* Zvono za potragu: izravna poruka s BEL znakom na privatnom kanalu. */
export const RING_TEXT = "\u0007\u{1F514} Paw to Paw";
export function ring(dev, dest) { return dev.sendText(RING_TEXT, dest, true, 0); }
