import { isEn, t } from "./i18n.js";
/* AI: svaka osoba spaja vlastiti AI račun (API ključ ostaje samo na njezinu uređaju) */
import { local } from "./core.js";

export const PROVIDERS = {
  anthropic: {name:"Claude (Anthropic)", model:"claude-sonnet-5-5", keyUrl:"https://console.anthropic.com/settings/keys"},
  openai:    {name:"ChatGPT (OpenAI)", model:"gpt-4o-mini", keyUrl:"https://platform.openai.com/api-keys"},
  gemini:    {name:"Gemini (Google)", model:"gemini-2.5-flash", keyUrl:"https://aistudio.google.com/apikey"},
  xai:       {name:"Grok (xAI)", model:"grok-4", keyUrl:"https://console.x.ai/"},
  groq:      {name:"Groq (besplatan plan, bez čitanja slika)", model:"openai/gpt-oss-120b", keyUrl:"https://console.groq.com/keys"},
  openrouter:{name:"OpenRouter (bilo koji model)", model:"openrouter/auto", keyUrl:"https://openrouter.ai/keys"},
  custom:    {name:"Vlastiti (OpenAI-kompatibilan)", model:"", keyUrl:""}
};
export const aiCfg = () => local.get("ai", {provider:"", key:"", model:"", base:""});
export const setAi = v => local.set("ai", v);
export const aiReady = () => { const c = aiCfg(); return !!(c.provider && c.key); };

const SYSTEM_HR = `Ti si vrhunski trener pasa i savjetnik za ponašanje i brigu o psu. Radiš ISKLJUČIVO humanim metodama temeljenim na nagradi (u skladu sa stavom AVSAB-a iz 2021.): pozitivno potkrepljenje, upravljanje okolinom, desenzitizacija i kontrauvjetovanje. Nikad ne preporučuj prong, šok, sprej ili davilice, fizičko kažnjavanje, „alfa” ili dominacijske metode, zastrašivanje ni preplavljivanje. Odgovaraj na hrvatskom, toplo, jasno i konkretno; korake piši kao kratku listu. Kod ugriza, panike, samoozljeđivanja, nagle promjene ponašanja, gubitka apetita duljeg od dan-dva, povraćanja ili proljeva preporuči veterinara. Ne postavljaj dijagnoze i ne navodi doze lijekova. Preporuke o hrani daj kao procjenu i uputi na deklaraciju hrane i veterinara.`;
const SYSTEM_EN = `You are a top dog trainer and adviser on dog behaviour and care. You work EXCLUSIVELY with humane, reward-based methods (in line with the 2021 AVSAB position statement): positive reinforcement, environmental management, desensitisation and counter-conditioning. Never recommend prong, shock, spray or choke collars, physical punishment, “alpha” or dominance methods, intimidation or flooding. Answer in English (British spelling), warmly, clearly and concretely; write steps as a short list. For bites, panic, self-injury, a sudden change in behaviour, loss of appetite lasting more than a day or two, vomiting or diarrhoea, recommend a vet. Don’t diagnose and don’t give medication doses. Give food recommendations as an estimate and refer to the food label and the vet. The app’s data you receive may be partly in Croatian; always answer in English.`;
export const SYSTEM = isEn ? SYSTEM_EN : SYSTEM_HR;
/* jezik odgovora za posebne upite (čitanje dokumenata, analize) */
export const LANG_NOTE = isEn ? "\nAlways answer in English (British spelling), even if the data or documents are in another language." : "\nOdgovaraj na hrvatskom, čak i ako su podaci ili dokumenti na drugom jeziku.";

async function post(url, headers, body) {
  const init = {method:"POST", headers: Object.assign({"content-type":"application/json"}, headers), body: JSON.stringify(body)};
  let r;
  try { r = await fetch(url, init); }
  catch (e) { r = await fetch("/api/proxy?url=" + encodeURIComponent(url), init); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || j.message || ("HTTP " + r.status));
  return j;
}
const split = dataUrl => { const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl); return m ? {mime: m[1], data: m[2]} : null; };

/* msgs: [{role:"user"|"assistant", content:"…"}], images: dataURL[] priložene zadnjoj poruci */
export async function ask(msgs, {system = SYSTEM, images = [], json = false, maxTokens = 1800} = {}) {
  import("./reg.js").then(m => m.useFeat("ai")).catch(() => {});
  const c = aiCfg(); if (!c.provider || !c.key) throw new Error(t("AI nije spojen. Dodaj ključ u Postavkama."));
  const model = c.model || PROVIDERS[c.provider].model;
  const sys = system + (system === SYSTEM ? "" : LANG_NOTE) + (json ? (isEn ? "\nRespond ONLY with valid JSON, no extra text and no ``` fences." : "\nOdgovori ISKLJUČIVO valjanim JSON-om, bez dodatnog teksta i bez ``` oznaka.") : "");
  const last = msgs.length - 1;
  if (c.provider === "anthropic") {
    const messages = msgs.map((m, i) => ({role: m.role, content: i === last && images.length ? images.map(split).filter(Boolean).map(x => x.mime === "application/pdf" ? {type:"document", source:{type:"base64", media_type:x.mime, data:x.data}} : {type:"image", source:{type:"base64", media_type:x.mime, data:x.data}}).concat([{type:"text", text:m.content}]) : m.content}));
    const j = await post("https://api.anthropic.com/v1/messages", {"x-api-key": c.key, "anthropic-version":"2023-06-01", "anthropic-dangerous-direct-browser-access":"true"}, {model, max_tokens:maxTokens, system:sys, messages});
    return (j.content || []).map(p => p.text || "").join("");
  }
  if (c.provider === "gemini") {
    const contents = msgs.map((m, i) => ({role: m.role === "assistant" ? "model" : "user", parts: (i === last ? images.map(split).filter(Boolean).map(x => ({inline_data:{mime_type:x.mime, data:x.data}})) : []).concat([{text:m.content}])}));
    const body = {systemInstruction:{parts:[{text:sys}]}, contents, generationConfig: json ? {responseMimeType:"application/json"} : {}};
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(c.key)}`, {}, body);
    return ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || "").join("");
  }
  const base = c.provider === "openai" ? "https://api.openai.com/v1" : c.provider === "xai" ? "https://api.x.ai/v1" : c.provider === "groq" ? "https://api.groq.com/openai/v1" : c.provider === "openrouter" ? "https://openrouter.ai/api/v1" : (c.base || "").replace(/\/$/, "");
  if (!/^https:\/\//.test(base)) throw new Error(t("Neispravna adresa vlastitog AI servisa"));
  const messages = [{role:"system", content:sys}].concat(msgs.map((m, i) => ({role:m.role, content: i === last && images.length ? [{type:"text", text:m.content}].concat(images.map((u, k) => /^data:application\/pdf/.test(u) ? {type:"file", file:{filename: `document-${k + 1}.pdf`, file_data: u}} : {type:"image_url", image_url:{url:u}})) : m.content})));
  const body = {model, messages}; if (json && c.provider === "openai") body.response_format = {type:"json_object"};
  const j = await post(base + "/chat/completions", {Authorization: "Bearer " + c.key}, body);
  return j.choices?.[0]?.message?.content || "";
}
export function parseJson(t) {
  const s = String(t || "").replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  try { return JSON.parse(s); } catch (e) { const m = s.match(/\{[\s\S]*\}/); if (m) try { return JSON.parse(m[0]); } catch (e2) {} }
  return null;
}
export const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
/* slika (smanjena u JPEG) ili PDF (do 20 MB) kao data URL za AI */
export async function fileToDataUrl(file, max = 1800) {
  if (file.type === "application/pdf") { if (file.size > 20e6) throw new Error(t("PDF je prevelik (najviše 20 MB)")); return (await blobToDataUrl(file)).replace(/^data:[^;]*;/, "data:application/pdf;"); }
  if (!/^image\//.test(file.type)) throw new Error(t("Potrebna je slika"));
  const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width*k); c.height = Math.round(bmp.height*k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .88);
}
