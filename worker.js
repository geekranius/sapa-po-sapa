// Cloudflare Worker: poslužuje aplikaciju iz public/ i API rute iz functions/
import * as config from "./functions/api/config.js";
import * as token from "./functions/api/google/token.js";
import * as refresh from "./functions/api/google/refresh.js";
import * as proxy from "./functions/api/proxy.js"; import * as hub from "./functions/api/hub.js"; import * as track from "./functions/api/track.js"; import * as mcp from "./functions/api/mcp.js"; import * as beta from "./functions/api/beta.js"; import * as feedback from "./functions/api/feedback.js"; import * as users from "./functions/api/users.js"; import * as prices from "./functions/api/prices.js"; import * as vetview from "./functions/api/vetview.js"; import * as companion from "./functions/api/companion.js"; import * as places from "./functions/api/places.js"; import * as placesPage from "./functions/api/places-page.js";

const ROUTES = { "/api/config": config, "/api/google/token": token, "/api/google/refresh": refresh, "/api/proxy": proxy };

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(Promise.all([track.scheduled(env), mcp.scheduled(env), feedback.scheduled(env), users.scheduled(env), prices.scheduled(env), vetview.scheduled(env), companion.scheduled(env), places.scheduled(env)])); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    /* www.paw-to-paw.com → paw-to-paw.com (jedna adresa: jedna lokalna baza, jedna instalacija) */
    if (/^www\./i.test(url.hostname)) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }
    /* Android aplikacija (android/): potvrda da smije otvarati paw-to-paw.com kao svoju web aplikaciju (Trusted Web Activity) */
    if (url.pathname === "/.well-known/assetlinks.json") return Response.json([{relation: ["delegate_permission/common.handle_all_urls"],
      target: {namespace: "android_app", package_name: "com.pawtopaw.app", sha256_cert_fingerprints: ["A1:B2:5B:45:66:7F:27:1D:73:75:52:93:F4:8C:08:39:E8:51:43:07:18:3B:C8:EC:E4:24:3E:2F:59:40:58:75"]}}],
      {headers: {"cache-control": "public, max-age=3600"}});
    /* Web Bot Auth: javni ključ bota za praćenje cijena (trgovine njime provjeravaju potpis zahtjeva) */
    if (url.pathname === "/.well-known/http-message-signatures-directory") { try { return await prices.botDirectory(request, env); } catch (e) { return serverError(e); } }
    const mod = ROUTES[url.pathname];
    if (mod) {
      const c = { request, env, ctx, params: {} };
      const m = request.method.toUpperCase();
      const h = mod["onRequest" + m[0] + m.slice(1).toLowerCase()] || mod.onRequest;
      return h ? h(c) : new Response("Method not allowed", { status: 405 });
    }
    if (url.pathname.startsWith("/api/track")) { try { return await track.handle(request, env, ctx); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/")) ctx.waitUntil(maybeSweep(env));
    if (url.pathname.startsWith("/api/beta/")) { try { return await beta.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname === "/api/feedback" || url.pathname.startsWith("/api/feedback/")) { try { return await feedback.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/prices/")) { try { return await prices.handle(request, env, ctx); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/vetview/")) { try { return await vetview.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/companion/")) { try { return await companion.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname === "/api/places" || url.pathname.startsWith("/api/places/")) { try { return await places.handle(request, env, ctx); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/users/")) { try { return await users.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/mcp/")) { try { return await mcp.handle(request, env); } catch (e) { return serverError(e, { "access-control-allow-origin": "*" }); } }
    if (url.pathname.startsWith("/api/hub/")) { try { return await hub.handle(request, env); } catch (e) { return serverError(e); } }
    if (url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    if (placesPage.isPage(url.pathname)) { try { return secure(await placesPage.page(request, env)); } catch (e) { return serverError(e); } }
    return brand(request, env, url);
  }
};

/* Interna greška se bilježi, a korisniku se ne otkrivaju detalji baze/okoline. */
function serverError(e, headers = {}) {
  console.error(e);
  return Response.json({ error: "Greška poslužitelja" }, { status: 500, headers });
}

/* Povremeni poslovi i bez cron okidača: uz bilo koji API zahtjev, najviše svakih 10 min (dogovor među instancama preko D1). */
let sweptAt = 0;
async function maybeSweep(env) {
  if (!env.DB || Date.now() - sweptAt < 120000) return; sweptAt = Date.now();
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS cfg(k TEXT PRIMARY KEY, v TEXT)").run();
    const r = await env.DB.prepare("SELECT v FROM cfg WHERE k = 'sweep'").first();
    if (r && Date.now() - Number(r.v) < 600000) return;
    await env.DB.prepare("INSERT OR REPLACE INTO cfg(k, v) VALUES('sweep', ?)").bind(String(Date.now())).run();
    await Promise.all([track.scheduled(env), mcp.scheduled(env), feedback.scheduled(env), users.scheduled(env), prices.scheduled(env), vetview.scheduled(env), companion.scheduled(env), places.scheduled(env)]);
  } catch (e) {}
}

/* Naziv aplikacije je „Paw to Paw” (engleski je zadan); „Šapa po šapa” je samo hrvatska inačica:
   na hrvatskoj domeni (sapa-po-sapa.*) ili uz ?lang=hr. Korisnik jezik mijenja u aplikaciji;
   ovo je samo početni naslov, opis i manifest (naziv na početnom zaslonu). */
const HR_HOST = /sapa-po-sapa/i;
/* glavna adresa (paw-to-paw.com): jezik preglednika, zadano engleski (aplikacija na uređaju isto bira prema pregledniku) */
const NEUTRAL_HOST = /^paw-to-paw\.com$/i;
/* kao u aplikaciji (i18n.js): hrvatski (ili srodni jezik) bilo gdje na popisu jezika preglednika */
const hrBrowser = request => (request.headers.get("accept-language") || "").split(",").some(x => /^\s*(hr|bs|sr|sh|cnr)\b/i.test(x) && !/;\s*q=0(\.0+)?\s*$/.test(x));
const EN_META = { title: "Paw to Paw", desc: "Reward-based dog training, walks, food, health and a journal for the whole household.",
  ogTitle: "Paw to Paw: train your dog with rewards", ogDesc: "Training plans with animations and videos, walks, food, health and a journal. For the whole household, free." };
/* sigurnosna zaglavlja za stranice koje prolaze kroz Worker (statične datoteke ih dobivaju iz public/_headers) */
const SEC = { "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "strict-transport-security": "max-age=31536000",
  "content-security-policy": "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" };
function secure(res, vary) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SEC)) if (!r.headers.has(k)) r.headers.set(k, v);
  if (vary) r.headers.append("vary", "Accept-Language");
  return r;
}
async function brand(request, env, url) {
  const ql = url.searchParams.get("lang"), neutral = NEUTRAL_HOST.test(url.hostname) && !ql;
  const en = ql === "en" || (ql !== "hr" && !HR_HOST.test(url.hostname) && !(neutral && hrBrowser(request)));
  return secure(await brandRes(request, env, url, en), neutral);
}
async function brandRes(request, env, url, en) {
  if (url.pathname === "/manifest.webmanifest" && en) return env.ASSETS.fetch(new Request(new URL("/manifest-en.webmanifest", url), request));
  if (en && /^\/(privatnost|uvjeti)(\.html)?$/.test(url.pathname)) return Response.redirect(new URL(url.pathname.startsWith("/privatnost") ? "/privacy" : "/terms", url), 302);
  const res = await env.ASSETS.fetch(request);
  if (!(url.pathname === "/" || url.pathname === "/index.html") || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  /* pregled poveznice (Open Graph): apsolutne adrese za ovu domenu */
  const og = new HTMLRewriter()
    .on('meta[property="og:image"]', { element(e) { e.setAttribute("content", `${url.origin}/icons/og-${en ? "en" : "hr"}.png`); } })
    .on('meta[property="og:type"]', { element(e) { e.after(`<meta property="og:url" content="${url.origin}/">`, { html: true }); } });
  if (!en) return og.transform(res);
  return og
    .on('meta[property="og:site_name"]', { element(e) { e.setAttribute("content", EN_META.title); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute("content", EN_META.ogTitle); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute("content", EN_META.ogDesc); } })
    .on('meta[property="og:locale"]', { element(e) { e.setAttribute("content", "en_GB"); } })
    .on("html", { element(e) { e.setAttribute("lang", "en"); } })
    .on("title", { element(e) { e.setInnerContent(EN_META.title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute("content", EN_META.desc); } })
    .on('meta[name="apple-mobile-web-app-title"]', { element(e) { e.setAttribute("content", EN_META.title); } })
    .on(".logotxt", { element(e) { e.setInnerContent(EN_META.title); } })
    .on("a.logo", { element(e) { e.setAttribute("aria-label", "Paw to Paw, home"); } })
    .transform(res);
}
