/* Prijava problema, prijedlog ili upit za suradnju („?” u zaglavlju). Šalje se na /api/feedback:
   poslužitelj napravi GitHub issue (bez e-adrese) i pošalje e-mail autoru. „Moje prijave” pamte se samo na ovom uređaju. */
import { $, esc, local } from "./core.js";
import { L, LOCALE } from "./i18n.js";
import { openSheet, toast, ic } from "./ui.js";

const KINDS = () => [
  ["bug", "alert", L("Problem", "Problem"), L("Što se dogodilo, na kojem ekranu i što si očekivao? Svaki problem pogledamo i popravimo što prije.", "What happened, on which screen, and what did you expect? We look at every problem and fix it as soon as we can.")],
  ["idea", "star", L("Prijedlog", "Idea"), L("Što bi ti pomoglo? Svaki prijedlog pročitamo: neke napravimo odmah, neke kasnije, a neke ne.", "What would help you? We read every idea: some get built right away, some later, and some not at all.")],
  ["partner", "heart", L("Suradnja", "Partnership"), L("Pet centar, trgovina, sklonište, veterinar, trener, sponzorstvo hranom ili donacija: napiši tko ste i što predlažete.", "Pet centre, shop, shelter, vet, trainer, food sponsorship or a donation: tell us who you are and what you have in mind.")]
];
const mine = () => local.get("fb", []);
const draft = {kind: "bug", text: "", org: "", contact: ""};

/* tehnički podaci bez osobnih podataka (bez imena pasa i ljudi) */
async function diag() {
  let sw = ""; try { sw = (await caches.keys()).filter(k => /^sapa-v/.test(k)).sort().pop() || ""; } catch (e) {}
  return {app: sw, page: location.hash || "#", lang: document.documentElement.lang, host: location.host, ua: navigator.userAgent,
    screen: `${innerWidth}x${innerHeight}@${Math.round((devicePixelRatio || 1) * 100) / 100}`, installed: matchMedia("(display-mode: standalone)").matches,
    online: navigator.onLine, errors: (window.__errs || []).slice(-5), time: new Date().toISOString()};
}

export function openFeedback(o = {}) {
  if (o.kind) draft.kind = o.kind; if (o.text) draft.text = o.text;
  const K = KINDS(), cur = () => K.find(k => k[0] === draft.kind) || K[0];
  openSheet(L("Prijavi problem ili predloži", "Report a problem or suggest"), `
    <div class="chips" role="radiogroup" aria-label="${L("Vrsta", "Type")}">${K.map(k => `<button type="button" class="chip" role="radio" data-fbk="${k[0]}" aria-checked="${k[0] === draft.kind}">${ic(k[1])} ${k[2]}</button>`).join("")}</div>
    <p class="small mute" id="fbHint" style="margin-top:10px">${cur()[3]}</p>
    <div id="fbOrgBox" ${draft.kind === "partner" ? "" : "hidden"}><label class="f" for="fbOrg">${L("Organizacija ili trgovina", "Organisation or shop")}</label><input id="fbOrg" maxlength="120" autocomplete="organization" value="${esc(draft.org)}"></div>
    <label class="f" for="fbText">${L("Opis", "Description")}</label>
    <textarea id="fbText" rows="6" maxlength="5000" required>${esc(draft.text)}</textarea>
    <label class="f" for="fbMail">${L("E-adresa za odgovor (neobavezno)", "Email for a reply (optional)")}</label>
    <input id="fbMail" type="email" maxlength="200" autocomplete="email" inputmode="email" placeholder="${L("ime@primjer.hr", "name@example.com")}" value="${esc(draft.contact)}">
    <label class="chk" style="margin-top:6px"><input type="checkbox" id="fbDiag" ${draft.kind === "bug" ? "checked" : ""}><span>${L("Priloži tehničke podatke", "Attach technical details")}<br><span class="small mute">${L("Verzija, ekran, jezik, preglednik i zadnje greške. Bez imena i podataka o psu.", "Version, screen, language, browser and recent errors. No names or data about your dog.")}</span></span></label>
    <input id="fbHp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
    <button class="btn" id="fbSend" style="margin-top:8px">${ic("send")}${L("Pošalji", "Send")}</button>
    <p class="small mute" style="margin-top:10px">${L("Opis vidi samo autor aplikacije. E-adresa služi samo za odgovor i nikad se ne objavljuje.", "Only the app’s author sees the description. Your email is used only to reply and is never published.")} <a href="${L("/privatnost.html", "/privacy.html")}">${L("Pravila privatnosti", "Privacy policy")}</a></p>
    <div id="fbMine" style="margin-top:18px"></div>`);
  const sync = () => { draft.text = $("#fbText").value; draft.org = $("#fbOrg").value; draft.contact = $("#fbMail").value; };
  document.querySelectorAll("[data-fbk]").forEach(b => b.onclick = () => {
    sync(); draft.kind = b.dataset.fbk;
    document.querySelectorAll("[data-fbk]").forEach(x => { const on = x === b; x.setAttribute("aria-checked", on); });
    $("#fbHint").textContent = cur()[3]; $("#fbOrgBox").hidden = draft.kind !== "partner"; $("#fbDiag").checked = draft.kind === "bug";
  });
  ["fbText", "fbOrg", "fbMail"].forEach(id => $("#" + id).addEventListener("input", sync));
  $("#fbSend").onclick = () => send();
  showMine();
}

async function send() {
  const text = $("#fbText").value.trim(), mail = $("#fbMail").value.trim(), btn = $("#fbSend");
  if (text.length < 10) { toast("alert", L("Napiši barem jednu rečenicu.", "Please write at least one sentence.")); $("#fbText").focus(); return; }
  if (mail && !$("#fbMail").checkValidity()) { toast("alert", L("E-adresa nije ispravna.", "That email address isn’t valid.")); $("#fbMail").focus(); return; }
  btn.disabled = true;
  try {
    const body = {kind: draft.kind, text, contact: mail, org: draft.kind === "partner" ? $("#fbOrg").value.trim() : "", lang: document.documentElement.lang === "en" ? "en" : "hr",
      page: (location.hash || "").slice(1), hp: $("#fbHp").value, diag: $("#fbDiag").checked ? await diag() : null};
    const r = await fetch("/api/feedback", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(r.status === 429 ? L("Previše prijava u kratkom vremenu. Pokušaj malo kasnije.", "Too many reports in a short time. Please try again a bit later.") : L("Slanje nije uspjelo. Provjeri vezu i pokušaj ponovno.", "Sending failed. Check your connection and try again."));
    local.set("fb", [{id: j.id, kind: draft.kind, title: text.split("\n")[0].slice(0, 80), at: Date.now(), issue: j.issue || null}].concat(mine()).slice(0, 30));
    Object.assign(draft, {text: "", org: ""});
    $("#fbText").value = ""; $("#fbOrg").value = "";
    toast("check", draft.kind === "partner" ? L("Hvala! Javit ćemo ti se.", "Thank you! We’ll get back to you.") : L("Hvala! Prijava je zaprimljena.", "Thank you! Your report has been received."));
    showMine();
  } catch (e) { toast("alert", e.message); }
  finally { btn.disabled = false; }
}

const status = x => x.state === "closed"
  ? (x.reason === "not_planned" ? ["c", L("Neće se raditi", "Won’t do")] : ["b", x.kind === "bug" ? L("Riješeno", "Fixed") : L("Napravljeno", "Done")])
  : (x.labels || []).includes("u-izradi") ? ["a", L("U izradi", "In progress")] : (x.labels || []).includes("planirano") ? ["a", L("Planirano", "Planned")] : ["", L("Zaprimljeno", "Received")];

async function showMine() {
  const box = $("#fbMine"), list = mine(); if (!box || !list.length) return;
  const row = x => { const s = status(x), k = KINDS().find(k => k[0] === x.kind) || KINDS()[0];
    return `<div class="li" style="align-items:flex-start">${ic(k[1])}<span style="flex:1;min-width:0"><b>${esc(x.title)}</b><br><span class="small mute">${k[2]} · ${new Date(x.at).toLocaleDateString(LOCALE)}</span>${x.reply ? `<br><span class="small"><b>${L("Odgovor", "Reply")}:</b> ${esc(x.reply)}</span>` : ""}</span><span class="tag ${s[0]}" style="flex:none">${s[1]}</span></div>`; };
  const draw = items => { box.innerHTML = `<h3>${L("Moje prijave", "My reports")}</h3><div class="list">${items.map(row).join("")}</div>`; };
  draw(list);
  try {
    const r = await fetch("/api/feedback/status?ids=" + list.map(x => x.id).join(",")); if (!r.ok) return;
    const st = Object.fromEntries((await r.json()).items.map(x => [x.id, x]));
    const merged = list.map(x => Object.assign({}, x, st[x.id] ? {state: st[x.id].state, reason: st[x.id].reason, labels: st[x.id].labels, reply: st[x.id].reply} : {}));
    local.set("fb", merged); if ($("#fbMine") === box) draw(merged);
  } catch (e) {}
}
