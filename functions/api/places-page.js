// Javna karta mjesta za pse: /mjesta (hrvatski) i /places (engleski), /mjesta/<grad>, /mjesta/m/<id>, /mjesta-sitemap.xml.
// Poslužuje istu aplikaciju (public/index.html), a u nju upisuje naslov, opis i sadržaj koji tražilice čitaju bez JavaScripta;
// kad se aplikacija učita, prikaže kartu (public/js/views/places.js, PUB). Mjesta koja su dodali korisnici ulaze u tražilice tek nakon potvrde.
import { fromRow, typeName, TYPES, slug, levelOf, isFenced } from "../../public/js/places-core.js";
import { publicData } from "./places.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[m]));
const LV = {hr: ["", "skoro prazno", "malo ljudi i pasa", "umjereno", "dosta gužve", "jako napučeno"], en: ["", "almost empty", "a few people and dogs", "moderate", "quite busy", "very crowded"]};
const SCHEMA = {vet: "VeterinaryCare", shop: "PetStore", beach: "Beach", park: "Park", cafe: "FoodEstablishment", stay: "LodgingBusiness", shelter: "AnimalShelter"};
const HOME = "https://paw-to-paw.com";
let base = null;
async function data(env, url) {
  if (!base) base = (await (await env.ASSETS.fetch(new Request(new URL("/data/places-hr.json", url)))).json()).list.map(fromRow);
  let d = {places: [], stat: {}}; if (env.DB) try { d = await publicData(env.DB, "hr"); } catch (e) { console.error("places page", e.message); }
  return {list: base.concat(d.places.map(p => Object.assign({src: "user", hr: p.note, en: p.note}, p))), stat: d.stat};
}
export const isPage = p => /^\/(mjesta|places)(\/|$)/.test(p) || p === "/mjesta-sitemap.xml";
const href = (en, tail = "") => `/${en ? "places" : "mjesta"}${tail}`;

export async function page(request, env) {
  const url = new URL(request.url); if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", {status: 405});
  const {list, stat} = await data(env, url), pub = list.filter(p => p.src !== "user" || p.ok), cities = new Map();
  for (const p of pub) { const s = slug(p.city); if (!cities.has(s)) cities.set(s, {name: p.city, items: []}); cities.get(s).items.push(p); }
  if (url.pathname === "/mjesta-sitemap.xml") {
    const tails = ["", ...[...cities.keys()].map(s => "/" + s), ...pub.map(p => "/m/" + p.id)];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${tails.flatMap(t => [false, true].map(en => `<url><loc>${HOME}${href(en, t)}</loc><xhtml:link rel="alternate" hreflang="hr" href="${HOME}${href(false, t)}"/><xhtml:link rel="alternate" hreflang="en" href="${HOME}${href(true, t)}"/></url>`)).join("\n")}\n</urlset>\n`, {headers: {"content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600"}});
  }
  let seg; try { seg = decodeURIComponent(url.pathname).split("/").filter(Boolean); } catch (e) { seg = ["mjesta", "?"]; }
  const en = seg[0] === "places", T = (hr, e) => en ? e : hr, app = en ? "Paw to Paw" : "Šapa po šapa", name = p => p.name || typeName(p.type, en);
  const tail = seg.length > 1 ? "/" + seg.slice(1).map(encodeURIComponent).join("/") : "", one = seg[1] === "m" && seg.length === 3 ? list.find(p => p.id === seg[2]) : null, city = seg.length === 2 ? cities.get(seg[1]) : null;
  const found = seg.length === 1 || !!one || !!city;
  const li = p => { const l = levelOf(stat[p.id]); return `<li><a href="${href(en, "/m/" + p.id)}">${esc(name(p))}</a>, ${esc(p.city)} (${typeName(p.type, en)}${isFenced(p, stat[p.id]) === 1 ? T(", ograđeno", ", fenced") : ""}${l ? `, ${T("gužva", "crowding")}: ${LV[en ? "en" : "hr"][l]}` : ""})</li>`; };
  let title, desc, body, ld;
  if (one) {
    const l = levelOf(stat[one.id]), ph = (stat[one.id] || {}).ph || [], note = en ? one.en || one.hr : one.hr;
    title = `${name(one)}, ${one.city} · ${typeName(one.type, en)}`; desc = [note, l ? T("Gužva prema korisnicima: ", "Crowding according to users: ") + LV[en ? "en" : "hr"][l] + "." : "", T("Lokacija na karti, upute i ocjena gužve.", "Location on the map, directions and crowding rating.")].filter(Boolean).join(" ").slice(0, 300);
    body = `<h1>${esc(name(one))}</h1><p>${esc(typeName(one.type, en))}, <a href="${href(en, "/" + slug(one.city))}">${esc(one.city)}</a></p>${note ? `<p>${esc(note)}</p>` : ""}${one.addr ? `<p>${esc(one.addr)}</p>` : ""}${ph.map(x => `<img src="/api/places/photo/${esc(x)}" alt="${esc(name(one))}" width="320" loading="lazy">`).join("")}<p><a href="https://www.openstreetmap.org/?mlat=${one.lat}&amp;mlon=${one.lon}#map=17/${one.lat}/${one.lon}">OpenStreetMap</a></p>`;
    ld = {"@context": "https://schema.org", "@type": SCHEMA[one.type] || "Place", name: name(one), url: HOME + href(en, "/m/" + one.id), address: {"@type": "PostalAddress", addressLocality: one.city, streetAddress: one.addr || undefined, addressCountry: "HR"}, geo: {"@type": "GeoCoordinates", latitude: one.lat, longitude: one.lon}, telephone: one.phone || undefined, image: ph.length ? ph.map(x => `${HOME}/api/places/photo/${x}`) : undefined};
  } else if (city) {
    const by = TYPES.map(k => [k, city.items.filter(p => p.type === k)]).filter(x => x[1].length);
    title = T(`${city.name}: mjesta za pse na karti`, `${city.name}: dog places on the map`); desc = `${city.name}: ${by.map(([k, a]) => `${typeName(k, en, true).toLowerCase()} (${a.length})`).join(", ")}. ${T("Karta s ocjenom gužve.", "Map with crowding ratings.")}`;
    body = `<h1>${esc(title)}</h1>${by.map(([k, a]) => `<h2>${typeName(k, en, true)}</h2><ul>${a.map(li).join("")}</ul>`).join("")}<p><a href="${href(en)}">${T("Sva mjesta za pse u Hrvatskoj", "All dog places in Croatia")}</a></p>`;
  } else {
    title = found ? T("Karta mjesta za pse u Hrvatskoj: parkovi, šetnje, plaže, veterinari", "Map of dog places in Croatia: parks, walks, beaches, vets") : T("Mjesto nije nađeno", "Place not found");
    desc = T("Besplatna karta parkova za pse, šetnji, plaža, veterinara i trgovina u Hrvatskoj. Pogledaj koliko je gužve i dodaj mjesto koje nedostaje.", "A free map of dog parks, walks, beaches, vets and pet shops in Croatia. See how busy a place is and add any that are missing.");
    body = `<h1>${esc(title)}</h1><p>${esc(desc)}</p><h2>${T("Gradovi i naselja", "Towns")}</h2><ul>${[...cities].sort((a, b) => a[1].name.localeCompare(b[1].name, "hr")).map(([s, c]) => `<li><a href="${href(en, "/" + s)}">${esc(c.name)}</a> (${c.items.length})</li>`).join("")}</ul>`;
  }
  const index = found && !(one && one.src === "user" && !one.ok), full = `${title} · ${app}`;
  const head = `<link rel="canonical" href="${esc(HOME + href(en, found ? tail : ""))}"><link rel="alternate" hreflang="hr" href="${esc(HOME + href(false, found ? tail : ""))}"><link rel="alternate" hreflang="en" href="${esc(HOME + href(true, found ? tail : ""))}">${index ? "" : '<meta name="robots" content="noindex">'}${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}`;
  const set = v => ({element(e) { e.setAttribute("content", v); }}), src = await env.ASSETS.fetch(new Request(new URL("/", url)));
  const res = new HTMLRewriter().on("html", {element(e) { e.setAttribute("lang", en ? "en" : "hr"); }}).on("title", {element(e) { e.setInnerContent(full); }}).on("head", {element(e) { e.append(head, {html: true}); }})
    .on('meta[name="description"]', set(desc)).on('meta[property="og:title"]', set(full)).on('meta[property="og:description"]', set(desc)).on('meta[property="og:site_name"]', set(app)).on('meta[property="og:image"]', set(`${url.origin}/icons/og-${en ? "en" : "hr"}.png`)).on('meta[property="og:locale"]', set(en ? "en_GB" : "hr_HR"))
    .on(".logotxt", {element(e) { e.setInnerContent(app); }}).on("a.logo", {element(e) { e.setAttribute("href", "/"); }})
    .on("main#main", {element(e) { e.setInnerContent(`<section class="sec"><div class="wrap">${body}<p class="small mute">© OpenStreetMap contributors</p></div></section>`, {html: true}); }}).transform(src);
  const out = new Response(res.body, {status: found ? 200 : 404, headers: res.headers}); out.headers.set("cache-control", "public, max-age=300"); out.headers.delete("etag"); return out;
}
