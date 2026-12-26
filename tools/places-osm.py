#!/usr/bin/env python3
"""Izdvaja mjesta za pse iz OpenStreetMapa (ODbL) za tools/places-data.mjs.

Izvadak zemlje: https://download.geofabrik.de/europe/croatia-latest.osm.pbf (jednom po osvježavanju).
    pip install osmium && python3 -I tools/places-osm.py croatia-latest.osm.pbf osm.json
Izlaz je kao Overpass „out center tags”: {elements: [{type, id, lat, lon, tags}]}, s poljem k (mjesto, naselje, ime).
"""
import json, re, sys
try: import osmium
except ImportError: osmium = None   # za Overpass JSON nije potreban

DOG = {"yes", "designated", "leashed", "unleashed"}
WALK = re.compile(r"Maksimir|Jarun|Bundek|Tuškanac|Medvednica|Anindol|Žumberak|Marjan|Petka|Ante|Krka|Plitvička|Paklenica|Risnjak|Učka|Papuk|Biokovo|Vransko|Kopački|Lonjsko|Golubinjak|Lungomare|Franza Josefa|Zlatni [Rr]t|Punta Corrente|Šijan|Dravska|Drava|Tomislava|Zrinskih|Adica|Trakošćan")


def kind(t):
    a, s = t.get("amenity"), t.get("shop")
    if t.get("leisure") == "dog_park" or a in ("veterinary", "animal_shelter", "animal_boarding", "animal_training") or s in ("pet", "pet_grooming"):
        return "mjesto"
    if t.get("dog") in DOG and (t.get("natural") == "beach" or t.get("leisure") in ("beach_resort", "park") or t.get("tourism") or a in ("cafe", "bar", "restaurant", "pub", "ice_cream")):
        return "mjesto"
    if t.get("place") in ("city", "town", "village", "suburb", "quarter", "neighbourhood") and "name" in t:
        return "naselje"
    if "name" in t and WALK.search(t["name"]) and any(k in t for k in ("leisure", "boundary", "natural", "landuse", "highway", "water", "tourism")):
        return "ime"
    return None


out = []
def add(typ, oid, lat, lon, t, k):
    out.append({"type": typ, "id": oid, "lat": round(lat, 6), "lon": round(lon, 6), "tags": t, "k": k})


if sys.argv[1].endswith(".json"):   # odgovori Overpassa (out center tags), više datoteka: ulaz1.json … izlaz.json
    seen = set()
    for f in sys.argv[1:-1]:
        for e in json.load(open(f))["elements"]:
            c = e.get("center", e); t = e.get("tags", {}); k = kind(t)
            if k and (e["type"], e["id"]) not in seen: seen.add((e["type"], e["id"])); add(e["type"], e["id"], c["lat"], c["lon"], t, k)
    json.dump({"elements": out}, open(sys.argv[-1], "w"), ensure_ascii=False); print(len(out)); sys.exit()

keys = osmium.filter.KeyFilter("leisure", "amenity", "shop", "dog", "place", "name")
for o in osmium.FileProcessor(sys.argv[1]).with_locations().with_areas(osmium.filter.KeyFilter("leisure", "amenity", "shop", "natural", "tourism", "boundary", "landuse", "water")).with_filter(keys):
    t = dict(o.tags); k = kind(t)
    if not k: continue
    if o.is_node(): add("node", o.id, o.lat, o.lon, t, k); continue
    if o.is_area(): pts = [n for r in o.outer_rings() for n in r]; typ, oid = ("way" if o.from_way() else "relation"), o.orig_id()
    elif o.is_way() and not o.is_closed(): pts = list(o.nodes); typ, oid = "way", o.id
    else: continue
    pts = [(n.lat, n.lon) for n in pts if n.location.valid()]
    if pts: a = [p[0] for p in pts]; b = [p[1] for p in pts]; add(typ, oid, (min(a) + max(a)) / 2, (min(b) + max(b)) / 2, t, k)
json.dump({"elements": out}, open(sys.argv[2], "w"), ensure_ascii=False)
print(len(out))
