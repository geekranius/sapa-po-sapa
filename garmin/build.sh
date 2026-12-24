#!/bin/bash
# Gradi kliker za sve satove iz manifesta (u CI-ju, u slici connectiq-tester): bin/PawKliker-<sat>.prg
# Ključ: DEVELOPER_KEY (base64 DER) ako postoji, inače privremeni. Za Connect IQ trgovinu treba uvijek isti ključ.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p bin
if [ -n "${DEVELOPER_KEY:-}" ]; then printf '%s' "$DEVELOPER_KEY" | base64 -d > /tmp/key.der
else openssl genrsa 4096 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER -out /tmp/key.der; fi
MC=$(command -v monkeyc || find / -name monkeyc -type f 2>/dev/null | head -1)
export MC
grep -oP 'product id="\K[^"]+' manifest.xml | xargs -P 4 -I{} bash -c 'o=$("$MC" -f monkey.jungle -d {} -o bin/PawKliker-{}.prg -y /tmp/key.der -r -w 2>&1) && echo "✓ {}" || { echo "✗ {}: $(head -c 1500 <<<"$o")"; exit 1; }'
rm -f bin/*.debug.xml bin/*.json; ls -l bin
