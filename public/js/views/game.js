/* Brodske Šape (igra): veza psa s igrom kodom iz igre, prikaz napretka iz igre i XP iz aplikacije kao nagrada u igri.
   Rezerva bez mreže: uvoz napretka iz JSON-a. */
import { $, esc, get, save, dog, dogs, local, dHR, hm, xpOf, D } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast } from "../ui.js";
import { GAME_URL, gameLink, linkGame, gameSync, gameLedger, unlinkGame, pending } from "../gamelink.js";
export { gameLink, dogForGame, linkGame, gameSync, gameSyncAll, takeGameCode, unlinkGame, activitiesFor } from "../gamelink.js";

const GAME_DOGS = ["roxy", "mo", "koda", "rexe", "balto", "moj"];
const LEVELS = [[0, "Štene", "Puppy"], [120, "Mladi pas", "Young dog"], [300, "Istraživač", "Explorer"], [550, "Brodska šapa", "Brod paw"], [850, "Stari znalac", "Old hand"], [1200, "Legenda Broda", "Legend of Brod"], [1600, "Putnik", "Traveller"], [2100, "Polojski mudrac", "Poloj sage"], [2700, "Čuvar Save", "Guardian of the Sava"], [3400, "Brodska legenda", "Brod legend"]];
const SKILLS = {brzina: ["Brze šape", "Fast paws"], nos: ["Nos", "Nose"], kopac: ["Kopač", "Digger"], sreca: ["Sreća", "Luck"], miran: ["Miran hod", "Calm walk"], skakac: ["Skakač", "Jumper"], glas: ["Glas", "Voice"], plivac: ["Plivač", "Swimmer"], dresura: ["Dresura", "Training"], nocni: ["Noćni vid", "Night vision"], torba: ["Veća torba", "Bigger bag"]};
const lvl = xp => { let i = 0; for (let k = 0; k < LEVELS.length; k++) if (xp >= LEVELS[k][0]) i = k; const cur = LEVELS[i], next = LEVELS[i + 1]; return {n: i + 1, t: L(cur[1], cur[2]), p: next ? Math.max(0, Math.min(1, (xp - cur[0]) / (next[0] - cur[0]))) : 1, next: next ? L(next[1], next[2]) : ""}; };
export const gameRec = d => get("game_" + (d || dog()).id);

/* Prihvaća cijeli data/progress.json ({roxy:{name,data}}), jedan zapis {name,data} ili sam objekt napretka. */
export function gameSummary(raw, gameDogId) {
  if (!raw || typeof raw !== "object") return null;
  let e = raw;
  if (raw[gameDogId] && typeof raw[gameDogId] === "object" && raw[gameDogId].data) e = raw[gameDogId];
  else if (Array.isArray(raw)) return null;
  const data = e && e.data && typeof e.data === "object" ? e.data : (e && e.data && typeof e.data === "string" ? JSON.parse(e.data) : e);
  if (!data || typeof data !== "object" || (data.xp == null && data.bones == null && !data.quests && !data.achievements)) return null;
  const num = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v) || 0)));
  const quests = data.quests && typeof data.quests === "object" && !Array.isArray(data.quests) ? data.quests : {};
  const ach = Array.isArray(data.achievements) ? data.achievements.filter(x => typeof x === "string").slice(0, 120) : [];
  const skills = data.skills && typeof data.skills === "object" && !Array.isArray(data.skills) ? Object.keys(data.skills).filter(k => data.skills[k]).slice(0, 30) : [];
  return {gameDog: gameDogId, owner: typeof e.name === "string" ? e.name.slice(0, 40) : "", xp: num(data.xp, 1e7), bones: num(data.bones, 1e7),
    quests: Object.values(quests).filter(q => q && (q.status === "done" || q.done === true)).length, questsTotal: Object.keys(quests).length,
    achievements: ach, skills, at: Date.now()};
}
const guessDog = d => { const n = String((d || {}).name || "").toLowerCase(); return {roxy: "roxy", mo: "mo", koda: "koda", rexe: "rexe", balto: "balto"}[n] || "moj"; };
const base = () => local.get("gameBase", GAME_URL);
const gameName = id => id === "moj" ? L("Moj pas", "My dog") : id.charAt(0).toUpperCase() + id.slice(1);

export function gameCardToday() {
  const d = dog(), g = gameRec(d); if (!g) return "";
  const l = lvl(g.xp);
  return `<a class="card w" href="#igra" style="display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;margin-top:12px">${ic("play")}<span class="grow"><b>${L("Brodske Šape", "Brodske Šape")} · ${esc(l.t)}</b><br><span class="small mute">${g.bones} ${L("kosti", "bones")} · ${g.quests} ${L("questova", "quests")} · ${g.achievements.length} ${L("postignuća", "achievements")}</span></span>${ic("next")}</a>`;
}

/* Najava igre na vrhu stranice Danas: samo dok korisnik nije povezao nijednog psa s igrom.
   Veza (token) je na ovom uređaju, a zapis o napretku stiže sinkronizacijom pa vrijedi i na ostalim uređajima kućanstva. */
const gameLinked = () => dogs().some(d => gameLink(d) || gameRec(d));
export function gamePromo() {
  if (gameLinked()) return "";
  return `<a class="gamepromo" id="gamePromo" href="${GAME_URL}${L("/", "/en/")}" target="_blank" rel="noopener"><img src="/icons/brodske-sape.jpg" alt="" width="44" height="44">
    <span class="grow"><b translate="no">Brodske Šape</b><span class="small">${L("Besplatna igra: ti si pas u Brodu", "Free game: you are the dog")}</span></span><span class="go">${ic("play")}${L("Igraj", "Play")}</span></a>`;
}
/* igra u drugoj kartici poveže psa (most.html): najava nestaje odmah, bez osvježavanja stranice */
window.addEventListener("storage", e => { const el = $("#gamePromo"); if (el && String(e.key).includes("gameLink_") && gameLinked()) el.remove(); });

/* knjiga bodova: što je poslužitelj igre priznao (pravila su na poslužitelju, ovdje samo prikaz) */
const REASON = {buducnost: ["vrijeme je u budućnosti", "time is in the future"], staro: ["starije od 7 dana", "older than 7 days"], prekratko: ["prekratko", "too short"], predugo: ["predugo", "too long"],
  nemoguce: ["podaci nisu mogući", "the data isn't possible"], prebrzo: ["prebrzo za šetnju sa psom", "too fast for a dog walk"], preklapanje: ["preklapa se s drugom aktivnošću", "overlaps another activity"], strop: ["dnevna granica je dosegnuta", "daily limit reached"]};
const KIND = {walk: ["Šetnja", "Walk"], training: ["Trening", "Training"], skill: ["Vještina", "Skill"], niz: ["Niz dana", "Streak"]};
const bar = (v, max, lbl) => `<div style="margin-top:6px"><div class="row" style="justify-content:space-between"><span class="small">${lbl}</span><span class="small mute">${v} / ${max}</span></div><div class="meter"><i style="width:${Math.round(Math.min(1, v / Math.max(1, max)) * 100)}%"></i></div></div>`;
function ledgerCard(link) {
  const k = link.ledger;
  if (!k || !k.strop) return `<div class="card w" style="margin-top:16px" id="gmLedger"><h3>${ic("chart")}${L("Bodovi za igru", "Points for the game")}</h3><p class="small mute">${L("Još nema potvrđenih aktivnosti. Svaka nova šetnja, trening i savladana vještina stiže ovamo nakon sinkronizacije.", "No confirmed activities yet. Every new walk, training session and mastered skill shows up here after a sync.")}</p><div id="gmLedgerList"></div></div>`;
  const dn = k.danas || {}, sp = k.strop;
  return `<div class="card w" style="margin-top:16px" id="gmLedger"><h3>${ic("chart")}${L("Bodovi za igru", "Points for the game")}</h3>
    <p class="small mute">${L("Poslužitelj igre provjeri svaku aktivnost: šetnje (kilometri se priznaju samo uz GPS, do 10 km/h), treninge od barem 3 ponavljanja i savladane vještine iz zadnjih 7 dana. Dnevne granice čuvaju psa od prenaporne šetnje i predugog treninga.", "The game server checks every activity: walks (kilometres count only with GPS, up to 10 km/h), training sessions of at least 3 reps and mastered skills from the last 7 days. Daily limits keep your dog from overly long walks and training.")}</p>
    <div class="stats" style="margin-top:10px"><div class="stat"><b>${k.ukupno.xp}</b><span class="small mute">XP</span></div><div class="stat"><b>${k.ukupno.bones}</b><span class="small mute">${L("kostiju", "bones")}</span></div><div class="stat"><b>${k.ukupno.km}</b><span class="small mute">km</span></div><div class="stat"><b>${k.niz || 0}</b><span class="small mute">${L("dana zaredom", "days in a row")}</span></div></div>
    <p class="small" style="margin-top:10px"><b>${L("Danas", "Today")}</b></p>
    ${bar(dn.km || 0, sp.km, L("Šetnja (km)", "Walking (km)"))}${bar(dn.treninga || 0, sp.treninga, L("Treninzi", "Training sessions"))}${bar(dn.xp || 0, sp.xp, "XP")}${bar(dn.bones || 0, sp.bones, L("Kosti", "Bones"))}
    <p class="small mute" style="margin-top:8px">${L("Nizovi od 3, 7 i 30 dana zaredom donose posebnu nagradu.", "Streaks of 3, 7 and 30 days in a row earn a special reward.")}</p>
    <div id="gmLedgerList" style="margin-top:8px"></div></div>`;
}
function ledgerList(rows) {
  if (!rows || !rows.length) return "";
  return `<p class="small" style="margin-top:6px"><b>${L("Zadnje aktivnosti", "Recent activities")}</b></p><ul class="small" style="margin:4px 0 0 18px">${rows.slice(0, 12).map(r => {
    const kind = L(...(KIND[r.vrsta] || [r.vrsta, r.vrsta])), when = r.at ? `${dHR(r.at)} ${hm(r.at)}` : "";
    return `<li>${esc(kind)}${when ? ` · <span class="mute">${esc(when)}</span>` : ""} · ${r.odbijeno ? `<span class="mute">${L("nije priznato", "not counted")}: ${esc(L(...(REASON[r.odbijeno] || [r.odbijeno, r.odbijeno])))}</span>` : `<b>+${r.xp} XP</b>, <b>+${r.bones}</b> ${L("kostiju", "bones")}${r.km ? `, ${r.km} km` : ""}`}</li>`;
  }).join("")}</ul>`;
}

function linkCard(d) {
  const link = gameLink(d), xp = xpOf(d.id), pend = pending();
  if (pend && !link) {
    const all = dogs();
    return `<div class="card w" style="margin-top:16px;border:2px solid var(--acc, #e9a23b)" id="gmAuto"><h3>${ic("play")}${L("Igra traži tvog psa", "The game is asking for your dog")}</h3>
      <p class="small">${L("Otvorio/la si aplikaciju iz igre Brodske šape. Odaberi psa i potvrdi: igra dobije njegovo ime, spol, pasminu, izgled i XP.", "You opened the app from the Brodske šape game. Pick the dog and confirm: the game gets its name, sex, breed, look and XP.")}</p>
      ${all.length > 1 ? `<label class="f" for="gmAutoDog">${L("Pas", "Dog")}</label><select id="gmAutoDog">${all.map(x => `<option value="${esc(x.id)}" ${x.id === d.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}
      <p class="small mute" style="margin-top:8px">${L("Dosadašnji XP jednom postaje XP i kosti u igri (1 XP = 1 XP i pola kosti, najviše 3000 XP i 1500 kostiju). Poslije poslužitelj igre provjeri svaku novu šetnju, trening i savladanu vještinu i pretvori je u nagradu.", "The XP so far becomes XP and bones in the game once (1 XP = 1 XP and half a bone, up to 3000 XP and 1500 bones). After that, the game server checks each new walk, training session and mastered skill and turns it into a reward.")}</p>
      <div class="row wrapr" style="margin-top:10px"><button class="btn" id="gmAutoGo">${ic("check")}${all.length > 1 ? L("Poveži", "Link") : L(`Poveži psa ${d.name}`, `Link ${d.name}`)}</button><button class="btn ghost sm" id="gmAutoNo">${L("Odustani", "Cancel")}</button></div></div>`;
  }
  if (link) {
    const im = link.imported;
    return `<div class="card w" style="margin-top:16px" id="gmLinked"><h3>${ic("check")}${L("Povezano s igrom", "Linked with the game")}</h3>
      <p class="small">${L("Pas u igri", "Dog in the game")}: <b>${esc(gameName(link.gameDog))}</b>${link.mojPas ? ` · ${L("izgled, ime i pasmina preuzeti iz aplikacije", "look, name and breed taken from the app")}` : ""}</p>
      ${im ? `<p class="small" style="margin-top:4px">${L("Pri povezivanju", "When linking")}: ${im.appXp} XP → <b>+${im.xp} XP</b> ${L("i", "and")} <b>+${im.bones} ${L("kostiju", "bones")}</b> ${L("u igri", "in the game")}</p>` : ""}
      <p class="small mute" style="margin-top:4px">${L("Nove šetnje, treninzi i savladane vještine šalju se igri sami od sebe, a poslužitelj igre ih provjeri i pretvori u nagrade.", "New walks, training sessions and mastered skills are sent to the game automatically, and the game server checks them and turns them into rewards.")} ${L("Povezano", "Linked")} ${dHR(link.at)}</p>
      <div class="row wrapr" style="margin-top:10px"><button class="btn sm" id="gmSync">${ic("sync")}${L("Sinkroniziraj sada", "Sync now")}</button><a class="btn ghost sm" href="${esc(link.base)}" target="_blank" rel="noopener">${ic("play")}${L("Igraj", "Play")}</a><button class="btn ghost sm" id="gmUnlink">${ic("x")}${L("Prekini vezu", "Unlink")}</button></div></div>${ledgerCard(link)}`;
  }
  return `<div class="card w" style="margin-top:16px" id="gmLinkCard"><h3>${ic("play")}${L("Poveži s igrom", "Link with the game")}</h3>
    <ol class="small" style="margin:6px 0 0 18px">
      <li>${L("U igri se prijavi i otvori ⚙️ Račun (ili okvir „Imaš psa?”).", "In the game, sign in and open ⚙️ Account (or the “Got a dog?” box).")}</li>
      <li>${L("Odaberi „📸 Moj pas” i dodirni „Poveži s aplikacijom”. Na istom uređaju aplikacija se otvori i poveže sama.", "Pick “📸 My dog” and tap “Link with the app”. On the same device the app opens and links by itself.")}</li>
      <li>${L("Igraš na drugom uređaju? Upiši ovdje kod koji igra pokaže.", "Playing on another device? Enter the code the game shows here.")}</li></ol>
    <div class="two" style="margin-top:10px"><div><label class="f" for="gmCode">${L("Kod iz igre (6 znamenki)", "Code from the game (6 digits)")}</label><input id="gmCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" translate="no"></div>
      <div><label class="f" for="gmLinkBase">${L("Adresa igre", "Game address")}</label><input id="gmLinkBase" type="url" value="${esc(base())}" translate="no"></div></div>
    <p class="small mute" style="margin-top:8px">${L(`Igra dobije ime, spol, pasminu i izgled psa ${d.name} te njegov XP (${xp}). Dosadašnji XP jednom se pretvori u XP i kosti u igri: 1 XP = 1 XP i pola kosti, najviše 3000 XP i 1500 kostiju.`, `The game gets ${d.name}'s name, sex, breed and look and their XP (${xp}). The XP so far is converted once into XP and bones in the game: 1 XP = 1 XP and half a bone, up to 3000 XP and 1500 bones.`)}</p>
    <div class="row wrapr" style="margin-top:10px"><button class="btn" id="gmLink">${ic("check")}${L("Poveži", "Link")}</button><a class="btn ghost sm" href="${esc(base())}" target="_blank" rel="noopener">${ic("ext")}${L("Otvori igru", "Open the game")}</a></div></div>`;
}

export function vIgra() {
  const d = dog(), g = gameRec(d), l = g ? lvl(g.xp) : null, gd = g ? g.gameDog : guessDog(d);
  const stat = (v, lbl) => `<div class="stat"><b>${v}</b><span class="small mute">${lbl}</span></div>`;
  return `<section class="sec"><div class="wrap" style="max-width:860px">
    <div class="row wrapr"><h1>${L("Brodske Šape", "Brodske Šape")}</h1><a class="btn ghost sm sp" href="${esc(base())}" target="_blank" rel="noopener">${ic("ext")}${L("Otvori igru", "Open the game")}</a></div>
    <p class="mute" style="margin-top:6px">${L("Besplatna 3D avantura u Slavonskom Brodu, Poloju i na Ranču Ramarin. Poveži svog psa s igrom: tvoj pas iz aplikacije postaje lik u igri, a XP koji skupljaš treningom i šetnjama ovdje pretvara se u XP i kosti u igri.", "A free 3D adventure in Slavonski Brod, Poloj and Ranč Ramarin. Link your dog with the game: your dog from the app becomes a character in the game, and the XP you earn here with training and walks turns into XP and bones in the game.")}</p>
    ${linkCard(d)}
    ${g ? `<div class="card w" style="margin-top:16px"><div class="row wrapr"><h2 style="margin:0">${esc(d.name)}</h2><span class="tag b">${esc(gd)}</span></div>
      <p class="small mute" style="margin-top:4px">${L("Razina", "Level")} ${l.n}: <b>${esc(l.t)}</b>${g.owner ? ` · ${L("igrač", "player")}: ${esc(g.owner)}` : ""}</p>
      <div class="meter" style="margin-top:8px"><i style="width:${Math.round(l.p * 100)}%"></i></div>
      <p class="small mute" style="margin-top:4px">${g.xp} XP${l.next ? ` · ${L("sljedeća razina", "next level")}: ${esc(l.next)}` : ""}</p>
      <div class="stats" style="margin-top:12px">${stat(g.bones, L("kosti", "bones"))}${stat(g.quests, L("svladanih questova", "quests done"))}${stat(g.achievements.length, L("postignuća", "achievements"))}${stat(g.skills.length, L("vještina", "skills"))}</div>
      ${g.skills.length ? `<div class="chips" style="margin-top:10px">${g.skills.map(s => `<span class="tag">${esc(L(...(SKILLS[s] || [s, s])))}</span>`).join("")}</div>` : ""}
      <p class="small mute" style="margin-top:8px">${L("Uvezeno", "Imported")}: ${dHR(g.at)} ${hm(g.at)}</p></div>`
    : ""}
    <details class="card w" style="margin-top:16px"><summary><b>${L("Uvezi napredak iz JSON-a (bez veze)", "Import progress from JSON (without linking)")}</b></summary>
      <div class="two"><div><label class="f" for="gmDog">${L("Pas u igri", "Game dog")}</label><select id="gmDog">${GAME_DOGS.map(x => `<option value="${x}" ${x === gd ? "selected" : ""} translate="no">${x}</option>`).join("")}</select></div>
      <div><label class="f" for="gmBase">${L("Adresa igre", "Game address")}</label><input id="gmBase" type="url" value="${esc(base())}" translate="no" placeholder="http://localhost:3000"></div></div>
      <label class="f" for="gmJson">${L("Zalijepi JSON iz igre", "Paste JSON from the game")}</label><textarea id="gmJson" placeholder='{"roxy":{"name":"Vex","data":{"bones":2366,"xp":3054,"quests":{},"achievements":[]}}}' translate="no"></textarea>
      <div class="row wrapr" style="margin-top:10px"><button class="btn" id="gmImport">${ic("check")}${L("Uvezi", "Import")}</button><button class="btn ghost sm" id="gmPull">${ic("sync")}${L("Povuci s igre", "Pull from the game")}</button><label class="btn ghost sm">${ic("doc")}${L("Odaberi .json datoteku", "Choose a .json file")}<input type="file" accept=".json,application/json" id="gmFile" hidden></label></div>
      <p class="small mute" style="margin-top:8px">${L("Ako uvezeš cijeli data/progress.json, pas se bira prema gornjem odabiru. Napredak ostaje u tvojoj aplikaciji.", "If you import the whole data/progress.json, the dog is picked by the choice above. Progress stays in your app.")}</p></details>
  </div></section>`;
}

export function bindIgra() {
  const d = dog();
  if ($("#gmAuto")) {
    const pend = pending();
    $("#gmAutoNo").onclick = () => { local.set("gamePending", null); window.APP.render(); };
    $("#gmAutoGo").onclick = async e => {
      const pick = $("#gmAutoDog") ? dogs().find(x => x.id === $("#gmAutoDog").value) || d : d;
      const btn = e.currentTarget; btn.disabled = true;
      try {
        const link = await linkGame(pick, pend.code, pend.base); local.set("gamePending", null); local.set("gameBase", pend.base);
        const im = link.imported;
        toast("star", im ? L(`${pick.name} je povezan s igrom: +${im.xp} XP i +${im.bones} kostiju u igri. Vrati se u igru.`, `${pick.name} is linked with the game: +${im.xp} XP and +${im.bones} bones in the game. Go back to the game.`) : L(`${pick.name} je povezan s igrom. Vrati se u igru.`, `${pick.name} is linked with the game. Go back to the game.`));
        window.APP.render();
      } catch (err) { toast("alert", err.message === "Failed to fetch" ? L("Igra nije dostupna.", "The game isn't reachable.") : err.message); btn.disabled = false; }
    };
  }
  if ($("#gmLink")) $("#gmLink").onclick = async e => {
    const code = $("#gmCode").value.replace(/\D/g, "");
    if (code.length !== 6) { toast("alert", L("Kod ima 6 znamenki. Pogledaj ga u igri.", "The code has 6 digits. Check it in the game.")); return; }
    const b = $("#gmLinkBase").value.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(b)) { toast("alert", L("Upiši adresu igre.", "Enter the game address.")); return; }
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const link = await linkGame(d, code, b); local.set("gameBase", b);
      const im = link.imported;
      toast("star", im ? L(`${d.name} je povezan s igrom: +${im.xp} XP i +${im.bones} kostiju u igri`, `${d.name} is linked with the game: +${im.xp} XP and +${im.bones} bones in the game`) : L(`${d.name} je povezan s igrom`, `${d.name} is linked with the game`));
      window.APP.render();
    } catch (err) { toast("alert", err.message === "Failed to fetch" ? L("Igra nije dostupna na toj adresi.", "The game isn't reachable at that address.") : err.message); btn.disabled = false; }
  };
  if ($("#gmSync")) $("#gmSync").onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    const r = await gameSync(d, true);
    if (!r) toast("alert", gameLink(d) ? L("Igra trenutno nije dostupna.", "The game isn't reachable right now.") : L("Veza s igrom je prekinuta u igri.", "The link was removed in the game."));
    else toast("check", r.reward ? L(`Igra je priznala: +${r.reward.xp} XP i +${r.reward.bones} kostiju`, `The game counted: +${r.reward.xp} XP and +${r.reward.bones} bones`) : L("Sve je usklađeno.", "Everything is in sync."));
    window.APP.render();
  };
  if ($("#gmUnlink")) $("#gmUnlink").onclick = async () => {
    if (!confirm(L("Prekinuti vezu s igrom? Napredak u igri ostaje, ali šetnje i treninzi iz aplikacije više ne donose nagrade u igri.", "Unlink from the game? Progress in the game stays, but walks and training from the app will no longer earn rewards in the game."))) return;
    await unlinkGame(d); toast("check", L("Veza s igrom je prekinuta.", "Unlinked from the game.")); window.APP.render();
  };
  const lk = gameLink(d);
  if (lk && Date.now() - (lk.syncAt || 0) > 60000) gameSync(d).then(r => { if (r && (r.sum || r.ledger) && location.hash === "#igra") window.APP.render(); });
  else if (lk && $("#gmLedgerList")) gameLedger(d).then(j => { const el = $("#gmLedgerList"); if (j && el) el.innerHTML = ledgerList(j.zapisi); });
  const gd = () => $("#gmDog").value;
  const sumOk = raw => { try { return gameSummary(raw, gd()); } catch (e) { return null; } };
  const apply = sum => {
    if (!sum) { toast("alert", L("U JSON-u nema napretka psa.", "No dog progress found in the JSON.")); return; }
    save(Object.assign({id: "game_" + d.id, c: "game", dog: d.id}, sum));
    toast("star", L(`${d.name}: razina ${lvl(sum.xp).n} (${lvl(sum.xp).t}) uvezena`, `${d.name}: level ${lvl(sum.xp).n} (${lvl(sum.xp).t}) imported`));
    window.APP.render();
  };
  const baseUrl = () => { const b = $("#gmBase").value.trim().replace(/\/+$/, ""); if (/^https?:\/\//.test(b)) { local.set("gameBase", b); return b; } return ""; };
  if ($("#gmFile")) $("#gmFile").onchange = async e => { const f = e.target.files && e.target.files[0]; if (!f) return; e.target.value = ""; try { $("#gmJson").value = await f.text(); toast("check", L("Datoteka učitana, sad odaberi psa i uvezi.", "File loaded, now pick the dog and import.")); } catch (err) { toast("alert", L("Datoteku nije moguće pročitati", "Can't read the file")); } };
  if ($("#gmImport")) $("#gmImport").onclick = () => {
    baseUrl();
    let raw; try { raw = JSON.parse($("#gmJson").value); } catch (e) { toast("alert", L("To nije valjan JSON. Kopiraj cijeli sadržaj datoteke.", "That's not valid JSON. Copy the whole file contents.")); return; }
    apply(sumOk(raw));
  };
  if ($("#gmPull")) $("#gmPull").onclick = async e => {
    const b = baseUrl(); if (!b) { toast("alert", L("Upiši adresu igre (npr. http://localhost:3000).", "Enter the game address (e.g. http://localhost:3000).")); return; }
    const btn = e.currentTarget; btn.disabled = true;
    try {
      const r = await fetch(`${b}/api/progress/${encodeURIComponent(gd())}`, {cache: "no-store"});
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      apply(sumOk(j) || sumOk(j.data || {}));
    } catch (err) { toast("alert", L("Ne mogu dohvatiti napredak s te adrese. Provjeri adresu igre ili zalijepi JSON.", "Can't fetch progress from that address. Check the game address or paste the JSON.")); }
    finally { btn.disabled = false; }
  };
}
