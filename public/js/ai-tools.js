/* Izbor AI alata i otvaranje s gotovim pitanjem (gumb „AI” uz vježbe i vodiče; može ga koristiti i ostatak aplikacije).
   Način: fill = tekst se upiše i čeka slanje, send = alat ga odmah pošalje, copy = alat ne prima tekst iz poveznice, pa se kopira.
   Provjereno u studenom 2026. prema objavljenim testovima; ?q= proizvođači uglavnom ne dokumentiraju, zato uvijek postoje i „Kopiraj” i „Podijeli”.
   mcp = običan korisnik može dodati vlastiti MCP poslužitelj (negdje samo uz plaćeni plan). Odabrani alat pamti se na uređaju (ključ askAi). */
import { esc, local } from "./core.js";
import { L } from "./i18n.js";
import { ic, toast } from "./ui.js";

const X = (id, name, url, mode, mcp) => ({id, name, url, mode, mcp});
export const AI_TOOLS = [
  X("claude", "Claude", "https://claude.ai/new?q=", "fill", true), X("chatgpt", "ChatGPT", "https://chatgpt.com/?q=", "fill", true), X("gemini", "Gemini", "https://gemini.google.com/app", "copy", false),
  X("copilot", "Copilot", "https://copilot.microsoft.com/", "copy", false), X("mistral", "Mistral", "https://chat.mistral.ai/chat?q=", "send", true), X("perplexity", "Perplexity", "https://www.perplexity.ai/search?q=", "send", true),
  X("grok", "Grok", "https://grok.com/", "copy", true), X("meta", "Meta AI", "https://www.meta.ai/", "copy", false), X("deepseek", "DeepSeek", "https://chat.deepseek.com/", "copy", false), X("pi", "Pi", "https://pi.ai/talk", "copy", false)];
export const aiTool = () => AI_TOOLS.find(a => a.id === local.get("askAi", "")) || AI_TOOLS[0];
export const setAiTool = id => local.set("askAi", id);
export const aiHref = (a, text) => a.mode === "copy" ? a.url : a.url + encodeURIComponent(text);
const HOW = {fill: () => L("Pitanje će biti već upisano. Pošalji ga i nastavi razgovor.", "The question will already be typed in. Send it and carry on the conversation."), send: () => L("Pitanje se šalje čim se otvori, a ti nastavljaš razgovor.", "The question is sent as soon as it opens, and you carry on the conversation."), copy: () => L("Pitanje će se kopirati. Zalijepi ga u razgovor i nastavi.", "The question will be copied. Paste it into the chat and carry on.")};

/* crta izbor alata i gumbe u el; textFor(alat) vraća cijeli tekst, onChange(alat) javlja promjenu. Vraća funkciju koja osvježi poveznicu. */
export function aiPicker(el, textFor, onChange) {
  el.innerHTML = `<div class="chips aitools" role="group" aria-label="${L("Odaberi AI", "Choose an AI")}">${AI_TOOLS.map(a => `<button class="chip" data-ait="${a.id}">${a.name}</button>`).join("")}</div>
   <a class="btn aiopen" data-aiopen target="_blank" rel="noopener"></a><p class="small mute" data-aihow></p>
   <div class="row wrapr"><button class="btn ghost sm" data-aicopy>${ic("copy")}${L("Kopiraj", "Copy")}</button>${navigator.share ? `<button class="btn ghost sm" data-aishare>${ic("send")}${L("Podijeli u drugu aplikaciju", "Share to another app")}</button>` : ""}</div>
   <textarea data-aita rows="4" readonly hidden aria-label="${L("Tekst za kopiranje", "Text to copy")}"></textarea>`;
  const q = s => el.querySelector(s);
  const sync = () => { const a = aiTool(), o = q("[data-aiopen]"); el.querySelectorAll("[data-ait]").forEach(b => b.setAttribute("aria-pressed", b.dataset.ait === a.id));
    o.href = aiHref(a, textFor(a)); o.innerHTML = ic("ext") + esc(L("Otvori: ", "Open: ") + a.name); q("[data-aihow]").textContent = HOW[a.mode](); onChange && onChange(a); };
  const copy = msg => { const x = textFor(aiTool()); return Promise.resolve().then(() => navigator.clipboard.writeText(x)).then(() => toast("check", msg), () => { const t = q("[data-aita]"); t.hidden = false; t.value = x; t.select(); toast("alert", L("Označi i kopiraj tekst iz polja.", "Select and copy the text from the box.")); }); };
  el.querySelectorAll("[data-ait]").forEach(b => b.onclick = () => { setAiTool(b.dataset.ait); sync(); });
  /* prava poveznica, a ne window.open: na mobitelu tako otvara instaliranu aplikaciju */
  q("[data-aiopen]").addEventListener("click", () => { const a = aiTool(); if (a.mode === "copy") copy(L("Kopirano, zalijepi u ", "Copied, paste it into ") + a.name); });
  q("[data-aicopy]").onclick = () => copy(L("Kopirano", "Copied"));
  if (q("[data-aishare]")) q("[data-aishare]").onclick = () => navigator.share({text: textFor(aiTool())}).catch(() => {});
  sync(); return sync;
}
