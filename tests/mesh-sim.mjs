// Test Meshtastic postavljanja na dva simulirana čvora (meshtasticd -s, portduino SimRadio).
// SimRadio predaje svaki odaslani paket klijentu (portnum SIMULATOR_APP); ovaj test glumi „eter”
// (kao Meshtasticator) i prenosi te pakete drugom čvoru, pa čvorovi razgovaraju kao preko LoRa radija.
// Pokreće se u GitHub Actions (Docker). Lokalno: MESH_A=localhost:4403 MESH_B=localhost:4404 node tests/mesh-sim.mjs
import * as lib from "./lib/meshtastic.node.mjs";
import { makePlan, applyPlan, applyRegion, needsRegion, addContact, alreadySet, positionToFix, remoteSetProfile, describeDevice, ring, b64, RING_TEXT } from "../public/mesh/mesh-config.js";
const {MeshDevice, TransportNode, Protobuf: Pb, create, toBinary, Types} = lib;
const [HA, PA] = (process.env.MESH_A || "localhost:4403").split(":"), [HB, PB] = (process.env.MESH_B || "localhost:4404").split(":");
const wait = ms => new Promise(r => setTimeout(r, ms));
const errs = [], ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) errs.push(m); };
const keepAlive = setInterval(() => {}, 1000);
const deadline = setTimeout(() => { console.error("✗ test je istekao (10 min)"); process.exit(1); }, 600000);
const SIM = Pb.Portnums.PortNum.SIMULATOR_APP;
const live = {};            // label → trenutni MeshDevice
const relayed = {A: 0, B: 0}, seen = {A: {}, B: {}};

function relay(label, dev) {
  const other = label === "A" ? "B" : "A";
  dev.events.onMeshPacket.subscribe(p => {
    const k = (p.payloadVariant.case === "decoded" ? "p" + p.payloadVariant.value.portnum : p.payloadVariant.case) + (p.from === (dev.st && dev.st.my) ? "-self" : "");
    seen[label][k] = (seen[label][k] || 0) + 1;
    if (p.payloadVariant.case !== "decoded" || p.payloadVariant.value.portnum !== SIM) return;
    const to = live[other]; if (!to) return;   // drugi čvor je trenutno ugašen (kao izvan dometa)
    relayed[label]++;
    const bytes = toBinary(Pb.Mesh.ToRadioSchema, create(Pb.Mesh.ToRadioSchema, {payloadVariant: {case: "packet", value: p}}));
    to.sendRaw(bytes).catch(() => {});
  });
}
async function connect(host, port, label) {
  for (let i = 0; i < 40; i++) {
    let t;
    try {
      t = await TransportNode.create(host, +port, 600000);
      const d = new MeshDevice(t);
      try { d.log.settings.minLevel = process.env.MESH_DEBUG ? 2 : 5; } catch (e) {}
      const st = {cfg: {}, mod: {}, chans: {}, nodes: {}, my: null, texts: [], pos: []};
      d.events.onMyNodeInfo.subscribe(m => st.my = m.myNodeNum);
      d.events.onConfigPacket.subscribe(c => st.cfg[c.payloadVariant.case] = c.payloadVariant.value);
      d.events.onModuleConfigPacket.subscribe(c => st.mod[c.payloadVariant.case] = c.payloadVariant.value);
      d.events.onChannelPacket.subscribe(c => st.chans[c.index] = c);
      d.events.onNodeInfoPacket.subscribe(n => st.nodes[n.num] = n);
      d.events.onMessagePacket.subscribe(m => st.texts.push(m));
      d.events.onPositionPacket.subscribe(p => st.pos.push(p));
      relay(label, d);
      const configured = new Promise(r => d.events.onDeviceStatus.subscribe(s => { if (s === Types.DeviceStatusEnum.DeviceConfigured) r(true); }));
      d.configure().catch(() => {});
      await Promise.race([configured, wait(30000)]);
      if (st.my && Object.keys(st.cfg).length >= 5) { d.st = st; live[label] = d; console.log(`spojen ${label} (čvor ${st.my})`); return d; }
      await drop(d);
    } catch (e) { try { t && t.socket && t.socket.destroy(); } catch (e2) {} }
    await wait(3000);
  }
  throw new Error("nema veze s čvorom " + label);
}
// MeshDevice.disconnect() zna zauvijek čekati na zatvaranje toka: ne čekamo ga i zatvaramo utičnicu sami
async function drop(d) {
  for (const k of Object.keys(live)) if (live[k] === d) delete live[k];
  try { d.complete && d.complete(); } catch (e) {}
  await Promise.race([d.disconnect().catch(() => {}), wait(2000)]);
  try { d.transport.socket && d.transport.socket.destroy(); } catch (e) {}
}
async function reboot(d, host, port, label) { await drop(d); await wait(10000); return connect(host, port, label); }
async function until(fn, ms, step = 1000) { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await wait(step); } return null; }

try {
  let A = await connect(HA, PA, "A"), B = await connect(HB, PB, "B");

  // 0) nov uređaj bez regije: regija ide zasebno, tada nastaju ključ i konačan broj čvora
  const region = async (d, host, port, label, plan) => { if (!needsRegion(d.st)) return d; console.log(`  ${label}: nov uređaj, postavljam regiju (čvor ${d.st.my})`); await applyRegion(lib, d, plan, d.st.cfg); d = await reboot(d, host, port, label); ok(!needsRegion(d.st) && d.st.cfg.security?.publicKey?.length === 32, `${label}: regija postavljena, ključ postoji (čvor ${d.st.my})`); return d; };
  const curOf = d => ({cfg: d.st.cfg, mod: d.st.mod, chans: d.st.chans, user: d.st.nodes[d.st.my]?.user});
  // 1) vlasnikov uređaj
  const pOwner = makePlan({role: "owner", dog: "Roxy", person: "Darko", region: "EU_868", preset: "LONG_FAST", keepPublic: true});
  A = await region(A, HA, PA, "A", pOwner); pOwner.cur = curOf(A); const numA = A.st.my;
  await applyPlan(lib, A, pOwner, m => console.log("  vlasnik:", m));
  A = await reboot(A, HA, PA, "A");
  const dA = describeDevice(lib, A.st.cfg);
  ok(dA.role === "CLIENT" && dA.region === "EU_868" && dA.preset === "LONG_FAST", "vlasnik: uloga i radio " + JSON.stringify(dA));
  ok(A.st.chans[0]?.settings?.name === pOwner.chName && b64(A.st.chans[0].settings.psk) === pOwner.psk, "vlasnik: privatni kanal i ključ");
  ok(A.st.chans[1] && A.st.chans[1].role === Pb.Channel.Channel_Role.SECONDARY && A.st.chans[1].settings.moduleSettings.positionPrecision === 0, "vlasnik: javni kanal bez slanja lokacije");
  ok(A.st.my === numA && alreadySet(lib, A.st, pOwner), "vlasnik: isti broj čvora, ponovno postavljanje nije potrebno");
  const ownerKey = A.st.cfg.security?.publicKey;
  ok(ownerKey && ownerKey.length === 32, "javni ključ vlasnikovog uređaja (PKI)");
  if (!ownerKey || ownerKey.length !== 32) throw new Error("bez javnog ključa vlasnika nema daljinske promjene");

  // 2) ogrlica: isti kanal, ključ vlasnika kao admin
  const pDog = makePlan({role: "tracker", dog: "Roxy", region: "EU_868", preset: "LONG_FAST", profile: "balanced", psk: pOwner.psk, chName: pOwner.chName, adminKey: b64(ownerKey)});
  await drop(B); B = await connect(HB, PB, "B");   // i aplikacija se na ogrlicu spaja tek sada
  B = await region(B, HB, PB, "B", pDog); pDog.cur = curOf(B); pDog.peer = {num: numA, key: b64(ownerKey), name: "Darko"}; const numB = B.st.my, keyB = b64(B.st.cfg.security.publicKey);
  await applyPlan(lib, B, pDog, m => console.log("  ogrlica:", m));
  B = await reboot(B, HB, PB, "B");
  ok(B.st.my === numB && b64(B.st.cfg.security.publicKey) === keyB, "ogrlica: broj čvora i ključ ostaju isti nakon postavljanja");
  ok(B.st.mod.telemetry?.$unknown?.some(u => u.no === 14 && u.data[0] === 1), "ogrlica: šalje stanje baterije");
  const dB = describeDevice(lib, B.st.cfg);
  ok(dB.role === "TRACKER" && dB.broadcast === 300 && dB.gps === 120 && dB.slot === dA.slot, "ogrlica: tragač, profil i ista frekvencija " + JSON.stringify(dB));
  ok(B.st.cfg.power?.isPowerSaving === true && B.st.cfg.bluetooth?.fixedPin === +pDog.pin && B.st.cfg.device?.rebroadcastMode === Pb.Config.Config_DeviceConfig_RebroadcastMode.LOCAL_ONLY, "ogrlica: štednja, PIN, prosljeđuje samo svoje kanale");
  ok(B.st.cfg.security?.adminKey?.[0] && b64(B.st.cfg.security.adminKey[0]) === b64(ownerKey), "ogrlica: ključ vlasnika za daljinsku promjenu");
  ok(!B.st.chans[1] || B.st.chans[1].role === Pb.Channel.Channel_Role.DISABLED, "ogrlica: samo privatni kanal");
  ok(B.st.chans[0]?.settings?.name === pOwner.chName && b64(B.st.chans[0].settings.psk) === pOwner.psk && B.st.chans[0].settings.moduleSettings.positionPrecision === 32, "ogrlica: privatni kanal, puna preciznost lokacije");

  if (!process.env.MESH_RADIO) throw "done";
  // 3) lokacija s ogrlice stiže vlasniku preko „etera”, na privatnom kanalu
  const dogNum = B.st.my, lat = 45.8150, lon = 15.9819;
  await B.setFixedPosition(lat, lon); await wait(3000);
  let fix = null;
  for (let i = 0; i < 8 && !fix; i++) {
    A.requestPosition(dogNum).catch(() => {});
    const p = await until(() => A.st.pos.find(p => p.from === dogNum && p.data?.latitudeI), 15000);
    if (p) { fix = positionToFix(p); ok(fix && Math.abs(fix.lat - lat) < 1e-4 && Math.abs(fix.lon - lon) < 1e-4, `vlasnik prima lokaciju ogrlice (${fix && fix.lat}, ${fix && fix.lon}) na kanalu ${p.channel}`); }
  }
  if (!fix) ok(false, `vlasnik prima lokaciju ogrlice (preneseno paketa A→B ${relayed.A}, B→A ${relayed.B})`);

  // 4) zvono za potragu: izravna poruka s BEL znakom stiže na ogrlicu
  await ring(A, dogNum).catch(() => {});
  const rang = await until(() => B.st.texts.find(m => m.from === A.st.my && String(m.data).includes("\u0007")), 45000);
  ok(!!rang, "ogrlica prima zvono (BEL) od vlasnika");
  ok(pDog.canRing === false || pDog.canRing === true, "plan zna ima li ogrlica zujalicu (simulator: " + pDog.canRing + ")");

  // 5) daljinski način potrage (PKI admin): aplikacija međusobno upozna čvorove, ne čeka se objava ogrlice (3 h)
  // Simulirani radio (-s) u firmwareu isključuje PKI šifriranje (Router.cpp, force_simradio), pa daljinska promjena ovdje javlja PKI_FAILED;
  // cijeli tijek provjerava tests/mesh-ui.mjs, a pravo stanje samo par stvarnih uređaja.
  await addContact(lib, A, {num: dogNum, key: keyB, name: "Roxy (pas)"}); await wait(2000); A.configure().catch(() => {});
  const known = await until(() => A.st.nodes[dogNum]?.user?.publicKey?.length === 32, 90000);
  ok(!!known, "vlasnik zna javni ključ ogrlice");
  try { await remoteSetProfile(lib, A, dogNum, "walk", 150000); ok(true, "daljinska promjena profila potvrđena"); }
  catch (e) { ok(false, "daljinska promjena profila: " + e.message); }
  await wait(4000);
  B.st.cfg.position = null; await B.getConfig(Pb.Admin.AdminMessage_ConfigType.POSITION_CONFIG).catch(() => {});
  await until(() => B.st.cfg.position, 10000);
  ok(B.st.cfg.position?.positionBroadcastSecs === 60, "ogrlica je na profilu šetnje/potrage (" + B.st.cfg.position?.positionBroadcastSecs + " s)");
  console.log(`preneseno paketa: A→B ${relayed.A}, B→A ${relayed.B}`);
} catch (e) { if (e !== "done") { errs.push(String(e.stack || e)); console.error(e); } }
console.log("paketi koje je klijent vidio:", JSON.stringify(seen), "preneseno:", JSON.stringify(relayed));
clearInterval(keepAlive); clearTimeout(deadline);
if (errs.length) { console.error("\n" + errs.length + " neuspjelih:\n - " + errs.join("\n - ")); process.exit(1); }
console.log(process.env.MESH_RADIO ? "\nMeshtastic radio razmjena OK" : "\nMeshtastic postavljanje OK"); process.exit(0);
