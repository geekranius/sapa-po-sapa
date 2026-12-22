// Jedinični testovi logike praćenja (bez preglednika i poslužitelja)
import { dist, inPolygon, evalFences, parseFix, simplify, analyse, validFence, fenceDepth } from "../public/js/track-core.js";
import { fhIsHub, fhOkUrl, fhParse, fhMatch } from "../public/js/findhub.js";
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error("✗", m); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
// udaljenost: Zagreb glavni kolodvor → Trg bana Jelačića ≈ 1,0 km
ok(near(dist({lat: 45.8048, lon: 15.9787}, {lat: 45.8131, lon: 15.9772}), 930, 40), "haversine");
const home = {lat: 45.8, lon: 15.95};
const circle = {id: "c", name: "Dvorište", kind: "circle", lat: home.lat, lon: home.lon, r: 100, mode: "safe"};
const poly = {id: "p", name: "Cesta", kind: "poly", mode: "nogo", pts: [[45.803, 15.949], [45.803, 15.951], [45.804, 15.951], [45.804, 15.949]]};
ok(validFence(circle) && validFence(poly), "valjane zone");
ok(!validFence({kind: "circle", lat: 0, lon: 0, r: 2}) && !validFence({kind: "poly", pts: [[1, 1]]}), "neispravne zone odbijene");
ok(inPolygon({lat: 45.8035, lon: 15.95}, poly.pts) && !inPolygon({lat: 45.8, lon: 15.95}, poly.pts), "točka u mnogokutu");
ok(fenceDepth({lat: home.lat, lon: home.lon}, circle) > 90, "dubina u krugu");
// prijelazi s histerezom
const step = (p, st) => evalFences(p, [circle, poly], st);
let r = step({lat: home.lat, lon: home.lon, acc: 5}, {});            ok(!r.events.length && r.state.c === true && r.state.p === false, "početno stanje bez upozorenja");
r = step({lat: home.lat + 0.00095, lon: home.lon, acc: 5}, r.state); ok(!r.events.length, "rub zone (unutar histereze) ne javlja");
r = step({lat: home.lat + 0.0013, lon: home.lon, acc: 5}, r.state);  ok(r.events.length === 1 && r.events[0].type === "exit", "izlazak iz sigurne zone");
r = step({lat: 45.8035, lon: 15.95, acc: 5}, r.state);               ok(r.events.some(e => e.type === "enter"), "ulazak u zabranjenu zonu");
r = step({lat: home.lat, lon: home.lon, acc: 5}, r.state);           ok(r.events.some(e => e.type === "back") && r.events.some(e => e.type === "left"), "povratak");
r = step({lat: home.lat + 0.0013, lon: home.lon, acc: 400}, r.state); ok(!r.events.length, "neprecizna točka (400 m) ne izaziva lažni izlazak");
// Find Hub: poveznice i prepoznavanje psa
{ const own = fhParse("I want to share Argo with you in Find Hub  Argo 📍  https://findhub.app.google/primjer."), D = [{id: 1, name: "Argo"}, {id: 2, name: "Đuro"}, {id: 3, name: "Max"}, {id: 4, name: "Maxi"}];
  ok(own.url === "https://findhub.app.google/primjer" && own.kind === "own" && own.own, "Find Hub: pozivnica za suvlasništvo");
  ok(fhParse("Lokacija predmeta: https://findhub.app.google/x").kind === "loc" && fhParse("https://findhub.app.google/lost-location").kind === "", "Find Hub: lokacija, gola poveznica ostaje neodređena");
  ok(fhParse("https://example.com/a https://findhub.app.google/b").url === "https://findhub.app.google/b", "Find Hub: bira svoju poveznicu među više njih");
  ok(fhIsHub("https://www.google.com/android/find/shared/x") && !fhIsHub("https://www.google.com/search?q=pas") && !fhIsHub("https://findhub.app.google.evil.com/x") && !fhIsHub("http://findhub.app.google/x") && !fhOkUrl("javascript:alert(1)"), "Find Hub: samo prave adrese");
  ok(fhMatch(own.words, D).id === 1 && fhMatch("Argova ogrlica", D).id === 1 && fhMatch("duro tag", D).id === 2 && fhMatch("Maxi tag", D).id === 4 && fhMatch("Max tag", D).id === 3 && fhMatch("Ključevi", D) === null, "Find Hub: pas iz imena oznake"); }
// parsiranje
const a = parseFix({id: "x", lat: "45.8", lon: "15.95", timestamp: "1733490000", batt: "77", speed: "1.2", accuracy: "8"});
ok(a && a.t === 1733490000000 && a.batt === 77 && a.acc === 8, "OsmAnd parametri");
const b = parseFix({location: {timestamp: "2026-12-06T10:00:00Z", coords: {latitude: 45.8, longitude: 15.95, accuracy: 12, speed: 0}, battery: {level: 0.42}}});
ok(b && b.batt === 42 && b.src === "traccar", "Traccar JSON");
ok(parseFix({lat: 0, lon: 0}) === null && parseFix({lat: 99, lon: 1}) === null && parseFix({lat: "x"}) === null, "neispravne točke odbijene");
ok(parseFix({lat: 45, lon: 15, timestamp: Date.now() + 9e6}).t <= Date.now(), "vrijeme iz budućnosti ograničeno");
// pojednostavljenje i analiza
const line = Array.from({length: 50}, (_, i) => ({lat: 45.8 + i * 1e-5, lon: 15.95, t: i * 60000}));
ok(simplify(line).length === 2, "ravna linija → 2 točke");
const day = [...Array.from({length: 10}, (_, i) => ({lat: 45.8, lon: 15.95, t: i * 60000})), ...Array.from({length: 10}, (_, i) => ({lat: 45.8 + (i + 1) * 0.001, lon: 15.95, t: (10 + i) * 60000}))];
const an = analyse(day, {home});
ok(an.stays.length === 1 && near(an.dist, 1112, 15) && an.maxHome > 1100, "analiza dana (zadržavanje, udaljenost)");
if (fail) { console.error(fail + " neuspjelih"); process.exit(1); } console.log("Jedinični testovi praćenja OK");
