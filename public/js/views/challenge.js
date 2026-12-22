/* Izazovi partnera: završi program, objavi video s oznakom suradnje, partner pošalje kod za popust. */
import { $, esc, D, SK, DAY, dkey, list, get, dog, st, stBest } from "../core.js";
import { L } from "../i18n.js";
import { ic, toast, openSheet, attachBtn } from "../ui.js";
import { challenges, submitClaim, refreshClaim, myClaims } from "../hub.js";
import { shareCard } from "../card.js";
import { sysShare } from "../share.js";

const APP_TAG = "#SapaPoSapa";
export const programOf = id => (D.programs || []).find(p => p.id === id);
export function progState(pg, dogId) {
  const d = dogId || (dog()||{}).id, sk = pg.steps.filter(id => SK[id]);
  const mastered = sk.filter(id => stBest(id, d).done).length;
  const ses = list("ses", r => r.dog === d && sk.includes(r.sk));
  return {total: sk.length, mastered, done: mastered === sk.length, sessions: ses.length, days: new Set(ses.map(s => dkey(s.at))).size};
}
export const programCard = pg => shareCard({kicker: L("Program svladan", "Programme completed"), title: pg.name, sub: L(`${dog().name} je prošao/la sve korake: ${pg.sub.toLowerCase()}.`, `${dog().name} completed every step: ${pg.sub.toLowerCase()}.`)},
  L(`🏆 ${dog().name} je svladao/la program „${pg.name}”! Trening bez sile uz aplikaciju Šapa po šapa. ${APP_TAG}`, `🏆 ${dog().name} completed the “${pg.name}” programme! Force-free training with the Paw to Paw app. ${APP_TAG}`));

export const caption = (ch, pg) => { const name = pg ? pg.name : ch.title, by = ch.phandle ? "@" + ch.phandle.replace(/^@/, "") : ch.pname;
  return (L(`🐾 ${dog().name} je svladao/la „${name}” uz aplikaciju Šapa po šapa, samo nagradama, bez sile.\nIzazov: ${ch.title} s ${by}.\n#suradnja`, `🐾 ${dog().name} mastered “${name}” with the Paw to Paw app, using rewards only, no force.\nChallenge: ${ch.title} with ${by}.\n#ad #suradnja`) + ` ${APP_TAG} ${ch.tags || ""}`).trim(); };

let pendingVid = null;
export async function openChallenge(cid) {
  const ch = (await challenges()).find(c => c.id === cid); if (!ch) { toast("alert", "Izazov više nije aktivan"); return; }
  const pg = programOf(ch.program), s = pg ? progState(pg) : {done: false, days: 0, mastered: 0, total: 0};
  const okDays = s.days >= (ch.mindays || 7), mine = myClaims().filter(c => c.ch === ch.id);
  const vids = list("media", r => r.dog === dog().id && r.kind === "vid").sort((a,b) => b.at - a.at).slice(0, 6);
  if (!pendingVid && vids[0]) pendingVid = vids[0].id;
  const chk = (ok, t) => `<li class="${ok?"ok":""}">${ic(ok?"check":"lock")} ${t}</li>`;
  openSheet("Izazov partnera", `<div class="card w"><p class="small mute">${esc(ch.pname)}</p><h2 style="margin:4px 0">${esc(ch.title)}</h2>
    <p><b>Nagrada:</b> ${esc(ch.reward)}</p>${ch.terms ? `<p class="small mute">${esc(ch.terms)}</p>` : ""}</div>
   <h3 style="margin-top:18px">1. Uvjeti</h3><ul class="chklist">
    ${chk(s.done, `Program „${esc(pg ? pg.name : ch.program)}” svladan (${s.mastered}/${s.total})`)}
    ${chk(okDays, `Trening u barem ${ch.mindays || 7} različitih dana (${s.days})`)}</ul>
   ${pg && !s.done ? `<button class="btn ghost" data-go="trening">${ic("play")}Nastavi program</button>` : ""}
   <h3 style="margin-top:18px">2. Video</h3><p class="small mute">Kratki video gdje pas izvodi vještinu iz programa. Bez povlačenja, vikanja ili opreme koja nanosi bol: partner odbija takve objave.</p>
   ${vids.length ? `<div class="thumbs">${vids.map(v => `<button class="thumb vid ${v.id===pendingVid?"sel":""}" data-chvid="${v.id}" aria-pressed="${v.id===pendingVid}" aria-label="Video ${dkey(v.at)}">${ic(v.id===pendingVid?"check":"play")}</button>`).join("")}</div>` : ""}
   <div style="margin-top:8px">${attachBtn("chal", "Snimi ili dodaj video")}</div>
   <h3 style="margin-top:18px">3. Objavi</h3>
   <p class="small mute">Objavi video javno na Instagramu, TikToku ili Facebooku s ovim tekstom. Oznaka <b>#suradnja</b> je obavezna jer objavu radiš za nagradu; ako mreža nudi oznaku „Plaćeno partnerstvo”, uključi i nju.</p>
   <textarea id="chCap" rows="4" readonly>${esc(caption(ch, pg))}</textarea>
   <div class="row wrapr" style="margin-top:8px"><button class="btn ghost" id="chCopy">${ic("doc")}Kopiraj tekst</button><button class="btn" id="chShare" ${pendingVid?"":"disabled"}>${ic("send")}Podijeli video</button></div>
   <h3 style="margin-top:18px">4. Pošalji poveznicu</h3>
   <form id="chF"><label class="f" for="chUrl">Poveznica na objavu</label><input id="chUrl" type="url" required placeholder="https://www.instagram.com/p/…">
    <label class="f" for="chH">Tvoj korisnički profil (da partner pronađe objavu)</label><input id="chH" type="text" placeholder="@korisnik" autocomplete="off">
    <label class="f" for="chE">E-mail (neobavezno, ako partner kod šalje i e-mailom)</label><input id="chE" type="email" autocomplete="email">
    <p class="small mute">Šalje se samo poveznica, profil, e-mail ako ga upišeš i podatak koliko je programa svladano. Prijava se briše 6 mjeseci nakon odluke. Kod stiže ovdje u aplikaciju.</p>
    <button class="btn" ${s.done && okDays ? "" : "disabled"}>${ic("send")}Pošalji prijavu</button></form>
   ${mine.length ? `<h3 style="margin-top:18px">Moje prijave</h3>${mine.map(claimRow).join("")}` : ""}`);
  $("#chCopy").onclick = () => navigator.clipboard.writeText($("#chCap").value).then(() => toast("check", "Tekst kopiran"));
  $("#chShare").onclick = () => pendingVid && sysShare($("#chCap").value, [pendingVid]).catch(() => {});
  document.querySelectorAll("[data-chvid]").forEach(b => b.onclick = e => { e.stopPropagation(); pendingVid = b.dataset.chvid; openChallenge(cid); });
  window.APP.pendingAttach = ids => { const v = ids.find(id => (get(id)||{}).kind === "vid"); if (v) pendingVid = v; else toast("alert", "Za izazov treba video"); openChallenge(cid); };
  $("#chF").onsubmit = async e => { e.preventDefault(); const b = e.submitter || $("#chF button"); b.disabled = true;
    try { await submitClaim(ch, {url: $("#chUrl").value.trim(), handle: $("#chH").value.trim(), contact: $("#chE").value.trim(), proof: Object.assign({program: ch.program}, s)});
      toast("check", "Prijava poslana. Partner je pregledava."); openChallenge(cid); }
    catch (err) { toast("alert", err.message); b.disabled = false; } };
  for (const c of mine.filter(c => c.status === "pending")) refreshClaim(c).then(n => { if (n && n.status !== "pending") openChallenge(cid); }).catch(() => {});
}
function claimRow(c) {
  const lab = {pending: "Čeka pregled", approved: "Odobreno", rejected: "Odbijeno"}[c.status] || c.status;
  return `<div class="card w" style="margin-top:8px"><div class="row"><b>${esc(c.reward)}</b><span class="sp tag ${c.status==="approved"?"c":""}">${lab}</span></div>
   ${c.code ? `<p style="margin:8px 0">Kod: <b class="code">${esc(c.code)}</b> <button class="btn ghost sm" data-copy="${esc(c.code)}">${ic("doc")}Kopiraj</button></p>` : ""}
   ${c.note ? `<p class="small mute">${esc(c.note)}</p>` : ""}<a class="small" href="${esc(c.url)}" target="_blank" rel="noopener">Objava</a></div>`;
}
/* blok za program u Trening → Programi (puni se asinkrono) */
export async function fillChallenges(root) {
  const list_ = await challenges(); if (!root || !list_.length) return;
  root.querySelectorAll("[data-chslot]").forEach(el => {
    const cs = list_.filter(c => c.program === el.dataset.chslot); if (!cs.length) return;
    el.innerHTML = cs.map(c => `<button class="li chal" data-chal="${esc(c.id)}">${ic("star")}<span><b>Izazov: ${esc(c.title)}</b><br><span class="small mute">${esc(c.pname)} · nagrada: ${esc(c.reward)}</span></span>${ic("next","sp")}</button>`).join("");
  });
}
