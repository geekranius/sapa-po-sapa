#!/bin/bash
# Gradi kliker za sve satove iz manifesta (u CI-ju, u slici connectiq-tester): bin/PawKliker-<sat>.prg
# Ključ: DEVELOPER_KEY (base64 DER) ako postoji, inače privremeni. Za Connect IQ trgovinu treba uvijek isti ključ.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p bin
if [ -n "${DEVELOPER_KEY:-}" ]; then printf '%s' "$DEVELOPER_KEY" | base64 -d > /tmp/key.der
else openssl genrsa 4096 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER -out /tmp/key.der; fi
MC=$(command -v monkeyc || find / -name monkeyc -type f 2>/dev/null | head -1)
export MC   # svaki sat u svojoj kopiji: prevoditelj međudatoteke piše uz izlaz, pa se istodobne izgradnje inače pomiješaju
grep -oP 'product id="\K[^"]+' manifest.xml | xargs -P 4 -I{} bash -c 'w=/tmp/b/{}; mkdir -p $w; cp -r manifest.xml monkey.jungle source resources* $w; o=$(cd $w && "$MC" -f monkey.jungle -d {} -o out/{}.prg -y /tmp/key.der -r -w 2>&1) && cp $w/out/{}.prg bin/PawKliker-{}.prg && echo "✓ {}" || { echo "✗ {}: $(head -c 1500 <<<"$o")"; exit 1; }'
# paket za Connect IQ trgovinu (svi satovi u jednoj datoteci)
mkdir -p /tmp/iq; cp -r manifest.xml monkey.jungle source resources* /tmp/iq; (cd /tmp/iq && "$MC" -e -f monkey.jungle -o out/PawKliker.iq -y /tmp/key.der -r -w && ls -l out)
[ -z "${DEVELOPER_KEY:-}" ] || cp /tmp/iq/out/PawKliker.iq bin/   # s privremenim ključem trgovina ne bi primila iduću verziju
rm -f /tmp/key.der bin/*.debug.xml bin/*.json; ls -l bin
