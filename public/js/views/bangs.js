/* Pucnjava (#pucnjava): poveznica na kartu Šapokalipse (ili ugrađena karta), bilješke i što je mobitel čuo u šetnji */
import { $, esc, dHR, hm, plural, get, remove } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, closeSheet } from "../ui.js";
import * as B from "../bangs.js";

const APK = "https://github.com/geekranius/sapa-po-sapa/releases/tag/android-latest";
const loudTxt = v => v === "near" ? L("blizu", "close by") : v === "far" ? L("u daljini", "in the distance") : "";
const times = n => L(`${n} ${plural(n, "pucanj", "pucnja", "pucnjeva")}`, `${n} ${n === 1 ? "bang" : "bangs"}`);
const siteLink = (label, cls = "btn ghost") => `<a class="${cls}" href="${B.MAP}" target="_blank" rel="noopener">${ic("ext")}${label}</a>`;

export function vPucnjava() {
  const H = B.heard().slice(0, 30);
  return `<section class="band"><div class="wrap" style="padding-block:24px"><h1>${L("Pucnjava", "Bangs and fireworks")}</h1>
    <p>${L("Petarde i vatromet: pogledaj kartu dojava i zabilježi kad čuješ pucanje.", "Firecrackers and fireworks: see the map of reports and note when you hear bangs.")}</p>
    <div class="row wrapr" style="margin-top:12px"><button class="btn" id="bgHear" style="min-height:56px;font-size:18px">${ic("speaker")}${L("Čujem pucanje", "I hear bangs")}</button></div></div></section>
  <section class="sec"><div class="wrap">
    <div class="card w" id="bgSite"><h3>${ic("map")} ${L("Karta pucnjave", "Map of bangs")}</h3>
      <p class="small">${L("Gdje se u Hrvatskoj upravo puca pokazuje Šapokalipsa, nezavisna karta s dojavama građana. Novu dojavu šalješ na njihovoj karti.", "Šapokalipsa, an independent map, shows where people in Croatia are hearing bangs right now. You send a new report on their map.")}</p>
      <div class="row wrapr">${siteLink(L("Otvori kartu", "Open the map"), "btn")}<button class="btn ghost" id="bgShow">${ic("map")}${L("Prikaži ovdje", "Show it here")}</button></div>
      <div id="bgEmbed" hidden></div>
      <p class="small mute" style="margin-top:10px">${L("Izvor:", "Source:")} <a href="${B.SITE}" target="_blank" rel="noopener" translate="no">Šapokalipsa</a></p></div>
    <div class="card w" style="margin-top:14px"><h3>${ic("walk")} ${L("Slušanje u šetnji", "Listening on walks")}</h3>
      <p class="small">${L("„Paw to Paw Suputnik”, dodatak za Android uz ovu aplikaciju, može tijekom šetnje slušati petarde i brojati ih. Zvuk se ne snima i ne napušta mobitel. Jedan mobitel ne može odrediti točno mjesto pucnja, samo grubo je li blizu ili daleko.", "“Paw to Paw Companion”, the Android add-on for this app, can listen for firecrackers on a walk and count them. Sound is not recorded and never leaves the phone. One phone can’t tell exactly where a bang came from, only roughly whether it’s near or far.")}</p>
      <a class="btn ghost sm" href="${APK}" target="_blank" rel="noopener">${ic("dl")}${L("Suputnik za Android", "Companion for Android")}</a></div>
    <h2 style="margin:22px 0 10px">${L("Što si čuo", "What you heard")}</h2>
    ${H.length ? `<div class="list" id="bgList">${H.map(r => `<button data-bang="${esc(r.id)}">${ic(r.src === "mic" ? "speaker" : "user")}<span>${dHR(r.end)} ${hm(r.start)}${r.end - r.start > 60e3 ? "–" + hm(r.end) : ""}<br><span class="small mute">${[r.src === "mic" ? times(r.n) : "", r.src === "mic" ? loudTxt(r.near ? "near" : "far") : loudTxt(r.loud)].filter(Boolean).join(" · ") || L("zabilježeno", "noted")}</span></span>${ic("next", "sp")}</button>`).join("")}</div>`
      : `<p class="mute">${L("Još ništa. Kad čuješ pucanje, dodirni „Čujem pucanje”.", "Nothing yet. When you hear bangs, tap “I hear bangs”.")}</p>`}
    <div class="card" style="margin-top:18px"><b>${L("Ako se pas boji", "If your dog is scared")}</b><p class="small">${L("Ostani miran, skrati izlazak i drži psa na povodcu dok puca. Kod kuće mu daj mirno mjesto i sve što voli.", "Stay calm, keep the outing short and keep your dog on the lead while there are bangs. At home, give them a quiet spot and everything they enjoy.")}</p><button class="btn ghost sm" data-fear="fpetarde">${ic("help")}${L("Plan za strah od zvukova", "Plan for fear of sounds")}</button></div>
  </div></section>`;
}
export function bindPucnjava() {
  $("#bgHear").onclick = () => noteSheet();
  /* ugrađena karta učitava se tek na dodir: dotad preglednik njihovoj stranici ne šalje ništa */
  $("#bgShow").onclick = () => { const box = $("#bgEmbed"); box.hidden = false; $("#bgShow").remove();
    box.innerHTML = `<iframe src="${B.EMBED}" title="${L("Karta pucnjave, Šapokalipsa", "Map of bangs, Šapokalipsa")}" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" style="display:block;width:100%;height:min(70vh,460px);border:0;border-radius:16px;margin-top:12px;background:var(--card2)"></iframe>`; };
  document.querySelectorAll("[data-bang]").forEach(b => b.onclick = () => noteSheet(b.dataset.bang));
  const o = B.takeOpen(); if (o && get(o)) noteSheet(o);
}

/* bilješka: prazna ili ono što je mobitel čuo; sprema se samo u aplikaciju, dojava ide na njihovoj karti */
function noteSheet(id) {
  const r = id && get(id), mic = r && r.src === "mic";
  const f = {loud: r ? r.loud || (mic ? r.near ? "near" : "far" : "") : "", freq: r ? r.freq || (mic ? r.n >= 10 ? "many" : r.n > 1 ? "few" : "once" : "") : ""};
  const chips = (k, opts) => `<div class="chips" role="group">${opts.map(([v, l]) => `<button type="button" class="chip" data-bf="${k}" data-v="${v}" aria-pressed="${f[k] === v}">${l}</button>`).join("")}</div>`;
  openSheet(r ? L("Pucnjava koju si čuo", "Bangs you heard") : L("Čujem pucanje", "I hear bangs"), `${r ? `<p><b>${dHR(r.end)} ${hm(r.start)}${r.end - r.start > 60e3 ? "–" + hm(r.end) : ""}</b>${mic ? " · " + times(r.n) : ""}</p>${mic ? `<p class="small mute">${L("Brojao je mobitel. Ponekad i vrata ili limenka zvuče kao petarda.", "Counted by the phone. A door or a can sometimes sounds like a firecracker.")}</p>` : ""}` : ""}
    <p class="f">${L("Koliko glasno?", "How loud?")}</p>${chips("loud", [["near", L("Blizu", "Close by")], ["far", L("U daljini", "In the distance")]])}
    <p class="f">${L("Koliko često?", "How often?")}</p>${chips("freq", [["once", L("Jednom", "Once")], ["few", L("Nekoliko puta", "A few times")], ["many", L("Stalno", "Constantly")]])}
    <div class="row wrapr" style="margin-top:16px"><button class="btn" id="bfSave">${ic("check")}${L("Spremi", "Save")}</button>${r ? `<button class="btn ghost" id="bfDel">${ic("trash")}${L("Obriši", "Delete")}</button>` : ""}</div>
    <p class="small mute" style="margin-top:10px">${L("Bilješka ostaje samo u tvojoj aplikaciji: vrijeme, odgovori i šire područje (oko 1 km).", "The note stays only in your app: the time, your answers and a wider area (about 1 km).")}</p>
    <div class="card" style="margin-top:14px"><p class="small">${L("Želiš li da i drugi znaju gdje se puca, dojavi to na karti Šapokalipse.", "If you want others to know where the bangs are, report it on the Šapokalipsa map.")}</p>${siteLink(L("Otvori kartu", "Open the map"), "btn ghost sm")}</div>`);
  document.querySelectorAll("[data-bf]").forEach(b => b.onclick = () => { const k = b.dataset.bf; f[k] = f[k] === b.dataset.v ? "" : b.dataset.v;
    document.querySelectorAll(`[data-bf=${k}]`).forEach(x => x.setAttribute("aria-pressed", x.dataset.v === f[k])); });
  $("#bfSave").onclick = async e => { e.currentTarget.disabled = true; await B.note({loud: f.loud, freq: f.freq}, id); closeSheet(); toast("check", L("Spremljeno", "Saved")); };
  if ($("#bfDel")) $("#bfDel").onclick = () => { remove(id); closeSheet(); };
}
/* kartica na Danas (samo u sezoni petardi: 1. 12. do 7. 1.) */
export function bangCardToday() {
  const n = new Date(), season = n.getMonth() === 11 || n.getMonth() === 0 && n.getDate() <= 7; if (!season) return "";
  return `<a class="card w" id="bangCard" href="#pucnjava" style="display:block;margin-top:14px;color:inherit;text-decoration:none"><b>${ic("speaker")} ${L("Pucnjava", "Bangs and fireworks")}</b><p class="small mute">${L("Otvori kartu dojava i zabilježi kad čuješ petarde.", "Open the map of reports and note when you hear firecrackers.")}</p></a><button class="btn ghost" id="bangFear" data-fear="fpetarde" style="margin-top:10px">${ic("heart")}${L("Pas se boji petardi? Pripremi se", "Scared of fireworks? Get ready")}</button>`;
}
