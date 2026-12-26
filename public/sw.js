/* Service worker: rad bez interneta za ljusku aplikacije */
const V = "sapa-v71";
const SHELL = ["/", "/index.html", "/css/app.css", "/css/fonts.css", "/fonts/nunito-latin-wght-normal.woff2", "/fonts/nunito-latin-ext-wght-normal.woff2", "/js/data.js", "/js/data-play.js", "/js/data-more.js", "/js/data-click.js", "/js/data-care.js", "/js/stage-care.js", "/js/care-fx.js", "/js/care-art.js", "/js/views/hygiene.js", "/js/data-fear.js", "/js/stage-fear.js", "/js/fear-fx.js", "/js/fear-art.js", "/js/fear-core.js", "/js/fear-sounds.js", "/js/views/fears.js", "/js/favs.js", "/js/askai.js", "/js/ai-tools.js", "/js/views/favs.js", "/js/click-sounds.js", "/js/garmin-watches.js", "/js/clicker.js", "/js/views/clicker.js", "/js/companion.js", "/js/companion-core.js", "/js/companion-art.js", "/js/views/companion.js", "/js/stage-plan.js", "/js/stage3d.js", "/js/views/skillfind.js", "/js/search-core.js", "/js/views/search.js", "/js/data-breeds.js", "/js/dog2.js", "/js/views/avatar.js", "/js/video.js", "/js/dog3d.js", "/js/hub.js", "/js/card.js", "/js/views/challenge.js", "/js/art.js", "/js/main.js", "/js/feedback.js", "/js/harness-viz.js", "/js/reg.js", "/js/docdates.js", "/js/tracks.js", "/js/garmin.js", "/js/android.js", "/js/tour.js", "/js/core.js", "/js/ui.js", "/js/sync.js", "/js/gcal.js", "/js/ai.js", "/js/share.js",
  "/js/views/train.js", "/js/views/learn.js", "/js/views/walk.js", "/js/views/care.js", "/js/views/journal.js", "/js/views/today.js", "/js/views/settings.js", "/js/views/track.js", "/js/track-api.js","/js/props.js","/js/mascot.js","/js/scene.js","/js/actions.js","/js/aiflow.js","/js/action-schema.js","/js/mcp-client.js","/js/views/mcp.js","/js/views/admin.js", "/js/views/shop.js", "/js/views/foods.js", "/js/views/vets.js", "/js/vet-core.js", "/js/vet-find.js", "/js/views/vetshare.js", "/js/vet-crypt.js", "/js/food-core.js", "/js/views/cards.js", "/js/code-draw.js", "/vendor/zxing/zxing.min.js", "/js/views/game.js", "/js/gamelink.js", "/js/price-core.js", "/js/barcode.js", "/js/track-core.js", "/js/i18n.js", "/js/i18n-core.js", "/js/i18n/en-ui.js", "/js/i18n/en-extra.js", "/js/i18n/en-data.js", "/js/findhub.js", "/js/bang-core.js", "/js/bangs.js", "/js/install.js", "/js/views/bangs.js", "/js/places-core.js", "/js/views/places.js", "/data/places-hr.json",
  "/manifest.webmanifest", "/icons/icon.svg", "/icons/brodske-sape.jpg", "/icons/mark.svg", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== "sapa-cfg").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate" && u.search) { e.respondWith(fetch(e.request).catch(() => caches.match("/index.html"))); return; }   // npr. podijeljeni odgovor AI-a: ne sprema se u predmemoriju
  if (u.pathname === "/news.json") { e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); return; }
  /* mreža prvo, cache kao rezerva: nove verzije stižu odmah, a aplikacija radi i offline */
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("/index.html"))));
});
self.addEventListener("notificationclick", e => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "/#danas";
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(cs => { const c = cs[0]; if (c) { c.focus(); if (url !== "/#danas" && "navigate" in c) return c.navigate(url).catch(() => {}); return; } return self.clients.openWindow(url); }));
});
/* Praćenje psa i cijena: obavijest bez sadržaja (Web Push), pa dohvat događaja s poslužitelja */
self.addEventListener("push", e => {
  e.waitUntil((async () => {
    const cfg = await caches.open("sapa-cfg"), r = await cfg.match("/__tracksub"), st = r ? await r.json() : null, en = st && st.lang === "en";
    let shown = 0;
    if (st) {
      try {
        const res = await fetch(`/api/track/inbox?sid=${encodeURIComponent(st.sid)}&k=${encodeURIComponent(st.secret)}&since=${(st.since || Date.now() - 900000) - 1000}`, {cache: "no-store"});
        const j = await res.json(), list = (j.alerts || []).sort((a, b) => a.t - b.t);
        for (const a of list.slice(-3)) {
          const map = a.lat != null ? `https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lon}` : null;
          await self.registration.showNotification(a.msg, {body: new Date(a.t).toLocaleTimeString(en ? "en-GB" : "hr-HR", {hour: "2-digit", minute: "2-digit"}) + (map ? (en ? " · tap for the map" : " · dodirni za kartu") : ""), tag: "trk-" + a.trk + "-" + a.type, renotify: true, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: {url: "/#pracenje"}, vibrate: a.type === "exit" || a.type === "enter" ? [300, 100, 300, 100, 300] : [200]});
          shown++;
        }
        if (list.length) { st.since = list[list.length - 1].t; await cfg.put("/__tracksub", new Response(JSON.stringify(st), {headers: {"content-type": "application/json"}})); }
      } catch (err) {}
    }
    /* Kupnja i cijene: pad cijene, akcija, ponovno dostupno (pravila provjerava poslužitelj) */
    const pr = await cfg.match("/__pricesub"), ps = pr ? await pr.json() : null, pen = ps && ps.lang === "en";
    let prShown = 0;
    if (ps) {
      try {
        const res = await fetch(`/api/prices/inbox?sid=${encodeURIComponent(ps.sid)}&k=${encodeURIComponent(ps.secret)}&since=${(ps.since || Date.now() - 864e5) - 1000}`, {cache: "no-store"});
        const j = await res.json(), list = (j.notes || []).sort((a, b) => a.t - b.t);
        const money = (v, c) => v == null ? "" : (pen ? v.toFixed(2) : v.toFixed(2).replace(".", ",")) + " " + (!c || c === "EUR" ? "€" : c);
        const R = {drop: ["Cijena je pala", "Price dropped"], sale: ["Akcija", "On sale"], below: ["Ispod tvoje cijene", "Below your price"], anchor: ["Ispod sidrene cijene", "Below the anchor price"], back: ["Ponovno dostupno", "Back in stock"], cheapest: ["Najjeftinije među tvojim trgovinama", "Cheapest among your shops"]};
        for (const n of list.slice(-3)) {
          const why = (R[n.reason] || R.drop)[pen ? 1 : 0], ch = n.old && n.price < n.old ? ` (−${Math.round((n.old - n.price) / n.old * 100)} %)` : "";
          await self.registration.showNotification(`${why}: ${n.name || n.host}`, {body: (n.old != null && n.old !== n.price ? money(n.old, n.cur) + " → " : "") + money(n.price, n.cur) + ch + " · " + n.host, tag: "price-" + n.tid, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: {url: "/#kupnja"}});
          prShown++;
        }
        if (list.length) { ps.since = list[list.length - 1].t; await cfg.put("/__pricesub", new Response(JSON.stringify(ps), {headers: {"content-type": "application/json"}})); }
      } catch (err) {}
    }
    if (!shown && !prShown) await self.registration.showNotification(st || !ps ? (en ? "Paw to Paw: tracking" : "Šapa po šapa: praćenje") : (pen ? "Paw to Paw: prices" : "Šapa po šapa: cijene"), {body: st || !ps ? (en ? "New tracking event. Tap to open." : "Novi događaj praćenja. Dodirni za otvaranje.") : (pen ? "Prices have changed. Tap to open." : "Cijene su se promijenile. Dodirni za otvaranje."), tag: st || !ps ? "trk" : "price", icon: "/icons/icon-192.png", data: {url: st || !ps ? "/#pracenje" : "/#kupnja"}});
  })());
});
