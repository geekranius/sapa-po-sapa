/* Lažni Meshtastic uređaji za test u pregledniku: Web Bluetooth (GATT) s dovoljno ponašanja firmwarea 2.8 da cijelo
   postavljanje i praćenje prođe bez hardvera: nov uređaj nema regiju ni ključ, ključ nastaje s regijom i mijenja broj čvora,
   spremanje ponovno pokreće uređaj, ogrlica i vlasnik se čuju samo na istom kanalu i radiju. Stanje je u glavnom prozoru. */
(() => {
  const top = window.parent, UU = {to: "f75c76d2-129e-4dad-a1dd-7866124401e7", from: "2c55e69e-4993-11ed-b878-0242ac120002", num: "ed9da18c-a800-4f66-a670-aa7547e34453"};
  if (window === top) { window.__R = {devs: {}, pick: null, picks: 0, rings: 0, log: []}; Object.defineProperty(navigator, "bluetooth", {value: {}, configurable: true}); Object.defineProperty(navigator, "serial", {value: undefined, configurable: true}); return; }
  const R = top.__R; let M, P, crc32, conf;
  const ready = (async () => { M = await (await import("/mesh/mesh.js")).meshLib(); conf = await import("/mesh/mesh-config.js"); P = M.Protobuf; crc32 = conf.crc32; })();
  const mk = (s, v) => M.create(s, v), rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  R.make = async (id, o = {}) => {
    await ready; const C = P.Config, MC = P.ModuleConfig;
    const d = R.devs[id] = Object.assign({id, num: rnd(), key: null, on: true, conn: null, q: [], user: {longName: "Meshtastic " + id, shortName: id, hwModel: 9}, chans: [], cfg: {}, mod: {}, hears: true}, o);
    for (const c of ["device", "position", "power", "network", "display", "lora", "bluetooth", "security"]) d.cfg[c] = mk(C[`Config_${c === "lora" ? "LoRa" : c[0].toUpperCase() + c.slice(1)}ConfigSchema`], {});
    d.cfg.position.rxGpio = 33; d.cfg.power.adcMultiplierOverride = 1.5; d.cfg.bluetooth.enabled = true; d.cfg.bluetooth.mode = 1; d.cfg.bluetooth.fixedPin = 123456;
    d.mod.telemetry = mk(MC.ModuleConfig_TelemetryConfigSchema, {}); d.mod.mqtt = mk(MC.ModuleConfig_MQTTConfigSchema, {}); d.mod.externalNotification = mk(MC.ModuleConfig_ExternalNotificationConfigSchema, {outputBuzzer: o.buzzer ? 25 : 0});
    d.chans[0] = mk(P.Channel.ChannelSchema, {index: 0, role: 1, settings: {name: "", psk: new Uint8Array([1])}});
    if (o.region) { d.cfg.lora.region = o.region; d.cfg.lora.usePreset = true; d.cfg.lora.txEnabled = true; keygen(d); }
    if (o.extra) d.chans[1] = mk(P.Channel.ChannelSchema, {index: 1, role: 2, settings: {name: o.extra, psk: new Uint8Array(16).fill(7)}});
    return d.num;
  };
  const keygen = d => { d.key = crypto.getRandomValues(new Uint8Array(32)); d.cfg.security.publicKey = d.key; d.cfg.security.privateKey = crypto.getRandomValues(new Uint8Array(32)); d.num = crc32(d.key); };
  const push = (d, variant, value) => { if (!d.conn) return; d.q.push(M.toBinary(P.Mesh.FromRadioSchema, mk(P.Mesh.FromRadioSchema, {id: rnd(), payloadVariant: {case: variant, value}}))); clearTimeout(d.t); d.t = setTimeout(() => d.conn && d.conn.num.dispatchEvent(new Event("characteristicvaluechanged")), 10); };
  const pkt = (d, from, portnum, payload, requestId = 0) => push(d, "packet", mk(P.Mesh.MeshPacketSchema, {from, to: d.num, id: rnd(), hopStart: 3, hopLimit: 2, payloadVariant: {case: "decoded", value: mk(P.Mesh.DataSchema, {portnum, payload, requestId})}}));
  const ack = (d, from, id) => pkt(d, from, 5, M.toBinary(P.Mesh.RoutingSchema, mk(P.Mesh.RoutingSchema, {variant: {case: "errorReason", value: 0}})), id);
  const drop = d => { const c = d.conn; d.conn = null; d.q = []; if (c) c.dev.dispatchEvent(new Event("gattserverdisconnected")); };
  R.drop = id => drop(R.devs[id]);
  const reboot = d => { setTimeout(() => { d.on = false; drop(d); setTimeout(() => d.on = true, 1500); }, 150); };
  const air = (a, b) => b.on && b.hears && a.chans[0].settings.name === b.chans[0].settings.name && String(a.chans[0].settings.psk) === String(b.chans[0].settings.psk) && a.cfg.lora.region === b.cfg.lora.region && a.cfg.lora.channelNum === b.cfg.lora.channelNum && a.cfg.lora.modemPreset === b.cfg.lora.modemPreset;
  const peer = (d, num) => Object.values(R.devs).find(x => x !== d && x.num === num);
  R.position = (id, lat, lon, sec = 0) => { const s = R.devs[id]; for (const d of Object.values(R.devs)) if (d !== s && air(s, d)) { pkt(d, s.num, 67, M.toBinary(P.Telemetry.TelemetrySchema, mk(P.Telemetry.TelemetrySchema, {variant: {case: "deviceMetrics", value: {batteryLevel: 77}}}))); pkt(d, s.num, 3, M.toBinary(P.Mesh.PositionSchema, mk(P.Mesh.PositionSchema, {latitudeI: Math.round(lat * 1e7), longitudeI: Math.round(lon * 1e7), time: Math.floor(Date.now() / 1000) - sec}))); } };
  function admin(d, from, bytes, id, remote) {
    const a = M.fromBinary(P.Admin.AdminMessageSchema, bytes).payloadVariant, to = remote || d;
    if (remote && !d.cfg.security.adminKey.some(k => String(k) === String(remote.key))) return;
    if (a.case === "getConfigRequest") return pkt(to, d.num, 6, M.toBinary(P.Admin.AdminMessageSchema, mk(P.Admin.AdminMessageSchema, {sessionPasskey: new Uint8Array(8).fill(3), payloadVariant: {case: "getConfigResponse", value: mk(P.Config.ConfigSchema, {payloadVariant: {case: "position", value: d.cfg.position}})}})), id);
    if (a.case === "setConfig") { const v = a.value.payloadVariant, first = v.case === "lora" && !d.cfg.lora.region && v.value.region; d.cfg[v.case] = v.value; if (first) { if (!d.key) keygen(d); else R.log.push("ključ!"); } else if (v.case === "security" && !v.value.privateKey.length) { R.log.push(d.id + ": izgubljen ključ"); keygen(d); } }
    if (a.case === "beginEditSettings") d.tx = true;
    if (a.case === "setConfig" && !d.tx && !remote) reboot(d);
    if (a.case === "setModuleConfig") d.mod[a.value.payloadVariant.case] = a.value.payloadVariant.value;
    if (a.case === "setChannel") d.chans[a.value.index] = a.value;
    if (a.case === "addContact") (d.known = d.known || {})[a.value.nodeNum] = String(a.value.user.publicKey);
    if (a.case === "setOwner") Object.assign(d.user, {longName: a.value.longName, shortName: a.value.shortName});
    ack(to, d.num, id);
    if (a.case === "commitEditSettings") { d.tx = false; R.log.push(d.id + ": spremljeno"); reboot(d); }
  }
  function write(d, bytes) {
    const v = M.fromBinary(P.Mesh.ToRadioSchema, bytes).payloadVariant;
    if (v.case === "wantConfigId") {
      push(d, "myInfo", mk(P.Mesh.MyNodeInfoSchema, {myNodeNum: d.num}));
      for (const x of [d].concat(Object.values(R.devs).filter(x => x !== d && x.key && air(d, x)))) push(d, "nodeInfo", mk(P.Mesh.NodeInfoSchema, {num: x.num, user: Object.assign({}, x.user, x === d || (d.known || {})[x.num] ? {publicKey: x.key || new Uint8Array()} : {})}));
      for (const c in d.cfg) push(d, "config", mk(P.Config.ConfigSchema, {payloadVariant: {case: c, value: d.cfg[c]}}));
      for (const c in d.mod) push(d, "moduleConfig", mk(P.ModuleConfig.ModuleConfigSchema, {payloadVariant: {case: c, value: d.mod[c]}}));
      for (const c of d.chans) if (c) push(d, "channel", c);
      return push(d, "configCompleteId", v.value);
    }
    if (v.case !== "packet") return;
    const p = v.value, m = p.payloadVariant.value;
    if (p.to === d.num) return m.portnum === 6 ? admin(d, d.num, m.payload, p.id) : ack(d, d.num, p.id);
    const o = peer(d, p.to); if (!o || !air(d, o)) return;
    if (m.portnum === 6 && ((d.known || {})[o.num] !== String(o.key) || (o.known || {})[d.num] !== String(d.key))) return;
    if (m.portnum === 6) return admin(o, d.num, m.payload, p.id, d);
    if (m.portnum === 1) R.rings++;
    ack(d, o.num, p.id); if (m.portnum === 3 && o.gps !== false) setTimeout(() => R.position(o.id, 45.8, 15.97), 100);
  }
  const device = d => {
    const dev = new EventTarget(), num = new EventTarget(); dev.name = d.id; num.startNotifications = async () => num; num.stopNotifications = () => {};
    const ch = {[UU.to]: {writeValue: async b => { if (!d.conn) throw new DOMException("GATT Server is disconnected.", "NetworkError"); write(d, new Uint8Array(b)); }}, [UU.from]: {readValue: async () => { if (!d.conn) throw new DOMException("GATT Server is disconnected.", "NetworkError"); const x = d.q.shift() || new Uint8Array(); return new DataView(x.slice().buffer); }}, [UU.num]: num};
    dev.gatt = {device: dev, connect: async () => { if (!d.on || d.conn) throw new DOMException("Connection attempt failed.", "NetworkError"); d.conn = {dev, num}; d.q = []; return dev.gatt; }, disconnect: () => { if (d.conn && d.conn.dev === dev) drop(d); }, getPrimaryService: async () => ({getCharacteristic: async u => ch[u]})};
    return dev;
  };
  Object.defineProperty(navigator, "serial", {value: undefined, configurable: true});
  Object.defineProperty(navigator, "bluetooth", {configurable: true, value: {requestDevice: async () => { await ready; R.picks++; if (!R.pick) throw new DOMException("User cancelled the requestDevice() chooser.", "NotFoundError"); return device(R.devs[R.pick]); }}});
})();
