// /api/proxy (bez mreže): samo vlastito porijeklo, dopušteni hostovi, potrebna zaglavlja i siguran odgovor.
import { onRequest } from "../functions/api/proxy.js";
let calls = [];
let reply = () => new Response('{"ok":true}', {status: 200, headers: {"content-type": "application/json", "set-cookie": "a=b; HttpOnly", "x-secret": "1"}});
const real = globalThis.fetch;
globalThis.fetch = async (u, init) => { calls.push({u: String(u), init}); return reply(); };
const errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const call = (url, {method = "GET", origin, sfs, headers = {}, body} = {}) => {
  const h = new Headers(headers); if (origin) h.set("origin", origin); if (sfs) h.set("sec-fetch-site", sfs);
  return onRequest({request: new Request("https://paw-to-paw.com/api/proxy?url=" + encodeURIComponent(url), {method, headers: h, body})});
};
const APP = "https://paw-to-paw.com";
try {
  // dopušteni host, vlastito porijeklo: prosljeđuje samo odabrana zaglavlja
  let r = await call("https://api.openai.com/v1/chat/completions", {method: "POST", origin: APP, headers: {authorization: "Bearer sk-test", "content-type": "application/json", "x-evil": "1", cookie: "x=1"}, body: "{}"});
  ok(r.status === 200, "dopušteni host i vlastito porijeklo: 200");
  ok(r.headers.get("access-control-allow-origin") === APP, "CORS vraća točno porijeklo aplikacije");
  ok(r.headers.get("x-content-type-options") === "nosniff", "nosniff");
  ok(!r.headers.get("set-cookie") && !r.headers.get("x-secret"), "nepotrebna zaglavlja odgovora se ne prosljeđuju");
  const up = calls[calls.length - 1];
  ok(up.init.headers.get("authorization") === "Bearer sk-test", "autorizacija se prosljeđuje");
  ok(!up.init.headers.get("x-evil") && !up.init.headers.get("cookie") && !up.init.headers.get("origin"), "druga zaglavlja se ne prosljeđuju");
  ok(up.init.redirect === "manual", "preusmjeravanja se ne slijede automatski");
  // sigurnosni HTML se ne prikazuje kao HTML
  reply = () => new Response("<html><script>alert(1)</script></html>", {status: 200, headers: {"content-type": "text/html"}});
  r = await call("https://world.openpetfoodfacts.org/cgi/search.pl", {origin: APP});
  ok(r.status === 200 && /^text\/plain/.test(r.headers.get("content-type") || ""), "HTML se vraća kao čisti tekst");
  // strani host i strana stranica se odbijaju
  let n = calls.length; r = await call("https://evil.example/x", {origin: APP}); ok(r.status === 403 && calls.length === n, "nepoznat host: 403 bez poziva");
  n = calls.length; r = await call("https://api.openai.com/v1/models", {origin: "https://evil.example"}); ok(r.status === 403 && calls.length === n, "strano porijeklo: 403 bez poziva");
  r = await call("https://api.openai.com/v1/models", {origin: "https://paw-to-paw.com.evil.example"}); ok(r.status === 403, "lažno porijeklo: 403");
  r = await call("https://api.openai.com/v1/models", {sfs: "cross-site"}); ok(r.status === 403, "cross-site bez porijekla: 403");
  r = await call("https://api.openai.com/v1/models", {sfs: "same-origin"}); ok(r.status === 200, "same-origin bez porijekla: 200");
  r = await call("https://lh3.googleusercontent.com/x", {origin: APP}); ok(r.status === 403, "stari wildcard googleusercontent odbijen");
  // preusmjeravanje s dopuštenog hosta na drugi host: odbija se
  reply = () => new Response(null, {status: 302, headers: {location: "https://evil.example/"}});
  r = await call("https://api.openai.com/v1/models", {origin: APP}); ok(r.status === 502, "preusmjeravanje: 502");
  // metode, preflight
  r = await call("https://api.openai.com/v1/models", {method: "DELETE", origin: APP}); ok(r.status === 405, "nedopuštena metoda: 405");
  r = await call("https://api.openai.com/v1/models", {method: "OPTIONS", origin: APP});
  ok(r.status === 200 && r.headers.get("access-control-allow-origin") === APP && !/allow-headers.*\*/.test(r.headers.get("access-control-allow-headers") || ""), "preflight: točno porijeklo i popis zaglavlja bez zvjezdice");
  r = await call("https://api.openai.com/v1/models", {method: "OPTIONS", origin: "https://evil.example"}); ok(r.status === 403, "preflight sa stranog porijekla: 403");
} catch (e) { errs.push(String(e.stack || e)); }
globalThis.fetch = real;
if (errs.length) { console.error(errs.map(x => "✗ " + x).join("\n")); process.exit(1); }
console.log("Proxy test OK"); process.exit(0);
