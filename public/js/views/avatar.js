/* Izgled psa: avatar (pasmina, građa, glava, uši, rep, dlaka, uzorak, boje, dodaci) i fotografija s izrezivanjem */
import { $, esc, D, save, get, norm, blobs } from "../core.js";
import { breedName, breedFromInput } from "../i18n.js";
import { ic, toast, openSheet, closeSheet, addMedia, mediaUrl } from "../ui.js";

const POSES = [["stand", "Stoji"], ["walk", "Hoda"], ["run", "Trči"], ["sit", "Sjedi"], ["down", "Leži"], ["paw", "Šapa"], ["bow", "Igra"], ["sniff", "Njuši"]];
let T = null, L = null, cb = null, tab = "avatar", rig = null, photo = null;
const clone = o => JSON.parse(JSON.stringify(o));

export function openAvatar(target, onSave, startTab) {
  T = target; cb = onSave; tab = startTab || "avatar";
  L = clone(target.look || D.lookFor(target)); L.acc = Object.assign({collar: "#ff6b4a", tag: true}, L.acc || {});
  photo = {id: target.photo || "", thumb: target.photoThumb || "", show: target.showPhoto !== false};
  draw();
}
function draw() {
  const name = esc(T.name || "pas");
  openSheet("Izgled: " + (T.name || "novi pas"), `<div class="seg" role="group" style="margin-bottom:14px">${[["avatar", "Avatar"], ["photo", "Fotografija"]].map(t => `<button data-avtab="${t[0]}" aria-pressed="${tab === t[0]}">${t[1]}</button>`).join("")}</div>
   ${tab === "avatar" ? `<div class="avstage"><div class="rigbox" id="avRig"></div></div>
    <div class="chips" style="justify-content:center;margin:8px 0 4px">${POSES.map(p => `<button type="button" class="chip" data-avpose="${p[0]}">${p[1]}</button>`).join("")}</div>
    <div id="avCtl"></div>` : `<div id="avPhoto"></div>`}
   <div class="row wrapr avsave"><button class="btn" id="avSave">${ic("check")}Spremi izgled</button><button class="btn ghost" data-close="1">Odustani</button></div>`, {keep: true});
  document.querySelectorAll("[data-avtab]").forEach(b => b.onclick = () => { tab = b.dataset.avtab; draw(); });
  $("#avSave").onclick = saveAll;
  if (tab === "avatar") {
    rig = window.makeRig($("#avRig"), {look: L, pose: "stand", label: "Avatar psa " + name});
    document.querySelectorAll("[data-avpose]").forEach(b => b.onclick = () => rig.setPose(b.dataset.avpose));
    ctl();
  } else photoUI();
}

/* ---------- avatar ---------- */
const chip = (k, v, l, on) => `<button type="button" class="chip" data-av="${k}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(l)}</button>`;
const sw = (k, c, l, on) => `<button type="button" class="swatch" data-av="${k}" data-v="${c}" style="background:${c}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${!!on}"></button>`;
function colorRow(k, label, help) {
  return `<label class="f">${label}${help ? ` <span class="small mute">${help}</span>` : ""}</label><div class="chips">${window.DOG.COLORS.map(c => sw(k, c[1], c[0], (L[k] || "").toLowerCase() === c[1])).join("")}<label class="swatch custom" title="Druga boja"><input type="color" data-avc="${k}" value="${esc(L[k] || "#888888")}"></label></div>`;
}
function ctl() {
  const O = window.DOG.OPTS, pats = new Set(String(L.pattern || "solid").split("+")), A = L.acc;
  const row = (k, label) => `<label class="f">${label}</label><div class="chips">${O[k].map(o => chip(k, o[0], o[1], L[k] === o[0])).join("")}</div>`;
  const uses = k => ({c2: ["saddle", "pied", "spots", "merle", "brindle", "mask", "sable", "ticked"], c3: ["tux", "chest", "husky"], c4: ["tan"]})[k].some(p => pats.has(p));
  $("#avCtl").innerHTML = `
   <div class="card w"><label class="f" for="avBreed">Krenite od pasmine</label>
    <div class="row"><input id="avBreed" list="avBreeds" placeholder="Upiši pasminu…" style="flex:1" translate="no"><datalist id="avBreeds">${D.breeds.map(b => `<option value="${esc(breedName(b[0]))}">`).join("")}</datalist><button type="button" class="btn ghost sm" id="avBreedGo">Primijeni</button></div>
    <div class="row wrapr" style="margin-top:8px"><button type="button" class="btn ghost sm" id="avRand">${ic("sync")}Nasumični mješanac</button>${T.breed && D.breedLook[T.breed] ? `<button type="button" class="btn ghost sm" id="avReset">${ic("undo")}Vrati na: ${esc(T.breed)}</button>` : ""}</div>
    <p class="small mute" style="margin-top:6px">${D.breeds.length} pasmina s predloškom. Za rijetke pasmine i mješance složi izgled ispod.</p></div>
   <details class="card w" open><summary><b>Tijelo i glava</b></summary>
    ${row("build", "Građa")}${row("head", "Glava")}
    <label class="f" for="avMz">Duljina njuške</label><input type="range" id="avMz" min="0" max="1" step=".05" value="${+L.muzzle}">
    ${row("ears", "Uši")}${row("tail", "Rep")}${row("coat", "Dlaka")}</details>
   <details class="card w" open><summary><b>Boje i uzorak</b></summary>
    <label class="f">Uzorak <span class="small mute">(može ih biti više)</span></label><div class="chips">${O.pattern.map(o => `<button type="button" class="chip" data-avpat="${o[0]}" aria-pressed="${pats.has(o[0])}">${esc(o[1])}</button>`).join("")}</div>
    ${colorRow("c1", "Osnovna boja")}
    ${uses("c2") ? colorRow("c2", "Tamna boja", "(sedlo, mrlje, maska)") : ""}
    ${uses("c3") ? colorRow("c3", "Svijetla boja", "(prsa, šape, trbuh)") : ""}
    ${uses("c4") ? colorRow("c4", "Palež", "(obrve, njuška, noge)") : ""}
    <label class="f">Oči</label><div class="chips">${window.DOG.EYES.map(c => sw("eye", c[1], c[0], L.eye === c[1])).join("")}</div>
    <label class="f">Nos</label><div class="chips">${window.DOG.NOSES.map(c => sw("nose", c[1], c[0], L.nose === c[1])).join("")}</div></details>
   <details class="card w" open><summary><b>Dodaci</b></summary>
    ${["collar", "bandana", "harness", "sweater", "bow"].map(k => `<label class="f">${{collar: "Ogrlica", bandana: "Marama", harness: "Oprsnica", sweater: "Džemper", bow: "Mašna"}[k]}</label><div class="chips"><button type="button" class="chip" data-acc="${k}" data-v="" aria-pressed="${!A[k]}">Bez</button>${window.DOG.ACC.map(c => `<button type="button" class="swatch" data-acc="${k}" data-v="${c[0]}" style="background:${c[0]}" aria-label="${esc(c[1])}" aria-pressed="${A[k] === c[0]}"></button>`).join("")}</div>`).join("")}
    <label class="f">Šešir</label><div class="chips">${O.hat.map(h => `<button type="button" class="chip" data-acc="hat" data-v="${h[0]}" aria-pressed="${(A.hat || "") === h[0]}">${h[1]}</button>`).join("")}</div>
    <div class="chips" style="margin-top:10px"><button type="button" class="chip" data-acct="tag" aria-pressed="${!!A.tag}">Pločica s imenom</button><button type="button" class="chip" data-acct="glasses" aria-pressed="${!!A.glasses}">Naočale</button></div></details>`;
  const upd = () => { rig.setLook(clone(L)); ctl(); };
  $("#avCtl").querySelectorAll("[data-av]").forEach(b => b.onclick = () => { L[b.dataset.av] = b.dataset.v; upd(); });
  $("#avCtl").querySelectorAll("[data-avc]").forEach(i => i.oninput = () => { L[i.dataset.avc] = i.value; clearTimeout(i._t); i._t = setTimeout(() => rig.setLook(clone(L)), 120); });
  $("#avCtl").querySelectorAll("[data-avc]").forEach(i => i.onchange = () => ctl());
  $("#avCtl").querySelectorAll("[data-avpat]").forEach(b => b.onclick = () => { const p = b.dataset.avpat; let s = new Set(String(L.pattern || "solid").split("+"));
    if (p === "solid") s = new Set(["solid"]); else { s.delete("solid"); s.has(p) ? s.delete(p) : s.add(p); if (!s.size) s.add("solid"); }
    L.pattern = [...s].join("+"); upd(); });
  $("#avCtl").querySelectorAll("[data-acc]").forEach(b => b.onclick = () => { L.acc[b.dataset.acc] = b.dataset.v; upd(); });
  $("#avCtl").querySelectorAll("[data-acct]").forEach(b => b.onclick = () => { L.acc[b.dataset.acct] = !L.acc[b.dataset.acct]; upd(); });
  $("#avMz").oninput = e => { L.muzzle = +e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => rig.setLook(clone(L)), 150); };
  $("#avBreedGo").onclick = () => { const n = breedFromInput($("#avBreed").value.trim()), b = D.breeds.find(x => norm(x[0]) === norm(n)) || D.breeds.find(x => norm(breedName(x[0])).includes(norm(n)) || norm(x[0]).includes(norm(n)));
    if (!b || !n) { toast("alert", "Nema te pasmine u popisu"); return; } const acc = L.acc; L = D.lookFromCode(D.breedLook[b[0]]); L.acc = acc; toast("check", breedName(b[0])); upd(); };
  if ($("#avReset")) $("#avReset").onclick = () => { const acc = L.acc; L = D.lookFromCode(D.breedLook[T.breed]); L.acc = acc; upd(); };
  $("#avRand").onclick = () => { const O = window.DOG.OPTS, pick = a => a[Math.floor(Math.random() * a.length)], acc = L.acc;
    const a = D.lookFromCode(D.breedLook[pick(D.breeds)[0]]), b = D.lookFromCode(D.breedLook[pick(D.breeds)[0]]);
    L = {build: pick([a.build, b.build, "medium"]), head: pick([a.head, b.head]), muzzle: ((a.muzzle || .5) + (b.muzzle || .5)) / 2, ears: pick([a.ears, b.ears]), tail: pick([a.tail, b.tail]), coat: pick([a.coat, b.coat]),
      pattern: pick([a.pattern, b.pattern, "chest", "tux"]), c1: pick([a.c1, b.c1]), c2: a.c2 || b.c2 || "#2b2522", c3: "#f6f3ec", c4: a.c4 || "#c47a35", eye: "#5a3a1e", nose: "#1b1b22", acc};
    upd(); };
}

/* ---------- fotografija ---------- */
let img = null, zoom = 1, off = [0, 0];
async function photoUI() {
  const el = $("#avPhoto"), cur = photo.id ? await mediaUrl(photo.id) : (photo.thumb || "");
  el.innerHTML = `<p class="small mute">Fotografija se prikazuje u zaglavlju, na početnoj i na karticama za društvene mreže. U vježbama ostaje animirani avatar jer pokazuje položaj tijela.</p>
   ${img ? `<div class="crop"><canvas id="crCv" width="600" height="600" aria-label="Pomakni prstom, povećaj klizačem"></canvas></div>
     <label class="f" for="crZ">Povećanje</label><input type="range" id="crZ" min="1" max="4" step=".02" value="${zoom}">
     <div class="row wrapr" style="margin-top:8px"><button type="button" class="btn" id="crOk">${ic("check")}Izreži</button><button type="button" class="btn ghost" id="crX">Odustani</button></div>`
   : `${cur ? `<div class="avphoto"><img src="${esc(cur)}" alt="Fotografija psa"></div>` : `<div class="avphoto empty">${ic("camera")}</div>`}
     <div class="row wrapr" style="margin-top:12px;justify-content:center"><label class="btn ghost">${ic("camera")}${cur ? "Promijeni fotografiju" : "Dodaj fotografiju"}<input type="file" accept="image/*" id="phIn" hidden></label>${cur ? `<button type="button" class="btn ghost" id="phDel">${ic("trash")}Ukloni</button>` : ""}</div>
     ${cur ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="phShow" ${photo.show ? "checked" : ""}><span>Prikaži fotografiju umjesto avatara u zaglavlju i na početnoj</span></label>` : ""}`}`;
  if (!img) {
    $("#phIn").onchange = async e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f); img = new Image(); img.onload = () => { zoom = 1; off = [0, 0]; photoUI(); }; img.src = u; };
    if ($("#phDel")) $("#phDel").onclick = () => { photo = {id: "", thumb: "", show: true}; photoUI(); };
    if ($("#phShow")) $("#phShow").onchange = e => { photo.show = e.target.checked; };
    return;
  }
  const cv = $("#crCv"), ctx = cv.getContext("2d");
  const paint = () => { const s = Math.max(600 / img.width, 600 / img.height) * zoom, w = img.width * s, h = img.height * s;
    off[0] = Math.min(0, Math.max(600 - w, off[0])); off[1] = Math.min(0, Math.max(600 - h, off[1]));
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 600, 600); ctx.drawImage(img, off[0], off[1], w, h);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.rect(0, 0, 600, 600); ctx.arc(300, 300, 290, 0, Math.PI * 2, true); ctx.fill("evenodd"); };
  { const s = Math.max(600 / img.width, 600 / img.height); off = [(600 - img.width * s) / 2, (600 - img.height * s) / 2]; }
  paint();
  let drag = null;
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY]; };
  cv.onpointermove = e => { if (!drag) return; const k = 600 / cv.getBoundingClientRect().width; off[0] += (e.clientX - drag[0]) * k; off[1] += (e.clientY - drag[1]) * k; drag = [e.clientX, e.clientY]; paint(); };
  cv.onpointerup = cv.onpointercancel = () => drag = null;
  $("#crZ").oninput = e => { const z0 = zoom; zoom = +e.target.value; off = [300 - (300 - off[0]) * zoom / z0, 300 - (300 - off[1]) * zoom / z0]; paint(); };
  $("#crX").onclick = () => { img = null; photoUI(); };
  $("#crOk").onclick = async () => {
    const s = Math.max(600 / img.width, 600 / img.height) * zoom, out = document.createElement("canvas"); out.width = out.height = 720;
    const k = 720 / 600; out.getContext("2d").drawImage(img, off[0] * k, off[1] * k, img.width * s * k, img.height * s * k);
    const blob = await new Promise(r => out.toBlob(r, "image/jpeg", .88));
    const m = await addMedia(new File([blob], "pas.jpg", {type: "image/jpeg"}), {ctx: "avatar"});
    const t = document.createElement("canvas"); t.width = t.height = 128; t.getContext("2d").drawImage(out, 0, 0, 128, 128);
    photo = {id: m.id, thumb: t.toDataURL("image/jpeg", .8), show: true}; img = null; toast("check", "Fotografija spremljena"); photoUI();
  };
}

function saveAll() {
  const v = {look: L, photo: photo.id, photoThumb: photo.thumb, showPhoto: photo.show};
  if (T.c === "dog" && T.id && get(T.id)) { save(Object.assign({}, get(T.id), v)); toast("check", "Izgled spremljen"); }
  else Object.assign(T, v);
  closeSheet(); if (cb) cb(v); else window.APP.render();
}
