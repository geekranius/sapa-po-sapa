// /api/proxy?url= - prosljedivanje samo prema dopustenim servisima kad preglednik blokira izravni poziv (CORS).
// Kljucevi se ne spremaju; zahtjev se samo proslijedi. Radi samo za vlastitu aplikaciju (provjera Origin/Referer)
// i prosljeduje samo potrebna zaglavlja, bez kolačića, preusmjeravanja i HTML sadrzaja.
import { appOrigin } from "./guard.js";
const ALLOW = ["api.telegram.org", "api.openai.com", "api.anthropic.com", "generativelanguage.googleapis.com", "api.x.ai", "openrouter.ai", "api.groq.com", "api.nomi.ai", "world.openpetfoodfacts.org", "images.openpetfoodfacts.org", "personal.connectapi.garmin.com"];
const METHODS = ["GET", "POST", "HEAD"];
const REQ_HEADERS = ["authorization", "x-api-key", "x-goog-api-key", "anthropic-version", "anthropic-dangerous-direct-browser-access", "content-type", "accept", "accept-language"];
const RES_HEADERS = ["content-type", "cache-control", "etag", "last-modified", "content-disposition", "content-language"];
const html = ct => /text\/html|application\/xhtml|image\/svg\+xml/i.test(ct || "");
function cors(origin) {
  const h = { "vary": "Origin" };
  if (origin) Object.assign(h, {
    "access-control-allow-origin": origin,
    "access-control-allow-headers": REQ_HEADERS.join(", "),
    "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
    "access-control-max-age": "600"
  });
  return h;
}
const fail = (msg, status, origin) => new Response(msg, { status, headers: Object.assign({ "cache-control": "no-store" }, cors(origin)) });
export async function onRequest({ request }) {
  const originHdr = request.headers.get("origin"), origin = appOrigin(request), sfs = request.headers.get("sec-fetch-site");
  // Zahtjevi iz drugih stranica (cross-site) i s nepoznatog porijekla se odbijaju.
  if (originHdr ? !origin : !!(sfs && sfs !== "same-origin" && sfs !== "none")) return fail("origin not allowed", 403, origin);
  if (request.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
  if (!METHODS.includes(request.method)) return fail("method not allowed", 405, origin);
  const target = new URL(request.url).searchParams.get("url") || "";
  let u; try { u = new URL(target); } catch (e) { return fail("bad url", 400, origin); }
  if (u.protocol !== "https:" || !ALLOW.includes(u.hostname)) return fail("host not allowed", 403, origin);
  const headers = new Headers();
  for (const h of REQ_HEADERS) { const v = request.headers.get(h); if (v != null) headers.set(h, v); }
  let r;
  try {
    r = await fetch(u.toString(), { method: request.method, headers, body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body, redirect: "manual" });
  } catch (e) { return fail("upstream unavailable", 502, origin); }
  if (r.status >= 300 && r.status < 400) return fail("upstream redirect not allowed", 502, origin);
  const out = new Headers(cors(origin));
  for (const h of RES_HEADERS) { const v = r.headers.get(h); if (v != null && !(h === "content-disposition" && /attach/i.test(v))) out.set(h, v); }
  const ct = r.headers.get("content-type") || "application/octet-stream";
  out.set("content-type", html(ct) ? "text/plain; charset=utf-8" : ct);
  out.set("x-content-type-options", "nosniff");
  return new Response(r.body, { status: r.status, headers: out });
}
