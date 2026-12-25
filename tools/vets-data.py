#!/usr/bin/env python3
"""Popis za pretragu veterinara (public/data/vets-hr.json) iz službenih upisnika.

Izvor: https://data.gov.hr/ckan/hr/dataset/upisnik-veterinarskih-sluzbi (Ministarstvo poljoprivrede,
šumarstva i ribarstva, Otvorena dozvola). Osvježavanje: preuzmi XLSX upisnike (prakse, stanice, klinike,
bolnice, ambulante; ne „veterinarske službe”, to su farme i tvornice) i pokreni:
    pip install openpyxl && python3 -I tools/vets-data.py public/data/vets-hr.json *.xlsx
Uzima se samo ono što treba za kontakt: bez OIB-a i bez imena vlasnika iz naziva („vl. …”).
"""
import json, re, sys
import openpyxl

LOW = "veterinarska veterinarske veterinarski veterinarskog stanica stanice klinika bolnica ambulanta ambulante ambulanti praksa prakse područna područne za male velike i u sastavu sjedištu životinje privatne opća specijalistička specijalizirana zajednička obrt grada fakulteta sveučilišta poslovna jedinica podružnica".split()
KEEP = {"d.o.o.", "j.d.o.o.", "d.d."}
text = lambda v: re.sub(r"\s+", " ", str(v if v is not None else "")).strip()


def case(s):
    """NAZIV VELIKIM SLOVIMA → Naziv velikim slovima (kratice i vlastita imena koliko se može)"""
    if ", " in s:
        return ", ".join(p[:1].upper() + p[1:] for p in map(case, s.split(", ")))
    letters = [c for c in s if c.isalpha()]
    if sum(c.isupper() for c in letters) < .6 * max(1, len(letters)):
        return s
    out = []
    for w in s.split(" "):
        lw = w.lower(); bare = lw.strip('",.()')
        if bare in LOW: out.append(lw)
        elif lw.strip(",") in KEEP: out.append(lw)
        elif lw in ("na", "za", "u", "i"): out.append(lw)
        elif w.isupper() and len(bare) > 3 and "." not in w.strip(".,"): out.append(re.sub(r"[^\W\d_]+", lambda m: m[0].capitalize(), lw))
        else: out.append(w)
    r = " ".join(out)
    return r[:1].upper() + r[1:]


def name(s, city):
    s = text(s)
    s = re.sub(r",?\s*\b(vl|vlasnik|vlasnica)\b\.?:?\s.*$", "", s, flags=re.I)
    s = re.sub(r",?\s*(jednostavno )?društvo s?o? ?ograničenom odgovornošću.*?(?=, (?:\w+ )*(?:ambulanta|praksa|klinika)\b|$)", "", s, flags=re.I)
    s = re.sub(r"(d\. ?o\. ?o\.),?\s+za\s.*?(?=, (?:\w+ )*(?:ambulanta|praksa|klinika)\b|$)", r"\1", s, flags=re.I)
    s = re.sub(r",?\s*obrt za .*$", "", s, flags=re.I)
    s = case(text(s).strip(" ,;"))
    if re.fullmatch(r"veterinarska (stanica|ambulanta|praksa),?( d\.o\.o\.)?", s, re.I):
        s = re.sub(r",?( d\.o\.o\.)?$", "", s) + " " + city
    return s


def phones(v):
    ps = [text(p) for p in re.split(r"[;,\n]|(?<=\d)\s+(?=0\d{1,2}\s?/)", str(v or ""))]
    return [p for p in ps if len(re.sub(r"\D", "", p)) >= 8][:2]


def rows(path):
    ws = openpyxl.load_workbook(path, data_only=True).worksheets[0]
    head, ver = None, ""
    for r in ws.iter_rows(values_only=True):
        c = [text(x) for x in r]
        if head is None:
            m = re.search(r"VERSION (\d+)\.\s*(\d+)\.\s*(\d{4})", " ".join(c))
            if m: ver = f"{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}"
            if "Naziv" in c: head = c
        elif len(c) > 1 and c[1]:
            yield ver, dict(zip(head, r))


def merge(lst):
    """ista adresa i isti telefon ili e-mail u više upisnika (stanica i njezina ambulanta) = jedan prijedlog s kraćim nazivom"""
    out = {}
    for r in sorted(lst, key=lambda r: len(r[0])):
        g = out.setdefault((r[1].lower(), r[2].lower()), [])
        same = next((o for o in g if set(o[3:4] + o[4:5] + o[6:]) & set(r[3:4] + r[4:5] + r[6:]) - {""}), None)
        if same:
            for i in (3, 4, 5): same[i] = same[i] or r[i]
        else: g.append(r)
    return [r for g in out.values() for r in g]


def main(out, files):
    seen, lst, dates = set(), [], []
    for f in files:
        for ver, x in rows(f):
            if text(x.get("Aktivna")).lower() == "ne": continue
            city = case(text(x["Grad"])); nm = name(x["Naziv"], city)
            street = case(re.sub(r"\b\d{11}\b", "", text(x["Ulica"])).strip()); no = text(x["Kućni Broj"])
            addr = street if not no or street.endswith(" " + no) else f"{street} {no}".strip()
            addr = re.sub(r"(bb){2,}$", "bb", addr)
            ps = phones(x["Kontakt telefon"])
            mail = next((m for m in re.split(r"[;,\s]+", text(x["Kontakt mail"])) if re.fullmatch(r"[^@\s]+@[^@\s]+\.[a-z]{2,}", m, re.I)), "")
            web = text(x["Web adresa"]).split(" ")[0]
            if not re.match(r"(https?://)?[\w-]+(\.[\w-]+)+", web): web = ""
            k = (nm.lower(), addr.lower(), city.lower())
            dates.append(ver)
            if not nm or k in seen: continue
            seen.add(k)
            lst.append([nm, addr, f"{text(x['Poštanski broj'])} {city}".strip(), ps[0] if ps else "", mail, web] + ps[1:2])
    lst = merge(lst)
    lst.sort(key=lambda r: (r[0].lower(), r[2]))
    if len(lst) < 300: sys.exit(f"Premalo zapisa: {len(lst)}")
    head = {"src": "https://data.gov.hr/ckan/hr/dataset/upisnik-veterinarskih-sluzbi", "licence": "Otvorena dozvola RH", "date": max(dates)}
    with open(out, "w", encoding="utf-8") as o:
        o.write(json.dumps(head, ensure_ascii=False)[:-1] + ', "list": [\n' + ",\n".join(json.dumps(r, ensure_ascii=False) for r in lst) + "\n]}\n")
    print(len(lst), "zapisa,", head["date"])


main(sys.argv[1], sys.argv[2:])
