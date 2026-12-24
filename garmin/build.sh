#!/bin/bash
# Gradi kliker za sve satove iz manifesta (u CI-ju, u slici connectiq-tester): bin/PawKliker-<sat>.prg
# Ključ: DEVELOPER_KEY (base64 DER) ako postoji, inače privremeni. Za Connect IQ trgovinu treba uvijek isti ključ.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p bin
if [ -n "${DEVELOPER_KEY:-}" ]; then printf '%s' "$DEVELOPER_KEY" | base64 -d > /tmp/key.der
else openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -outform DER -out /tmp/key.der; fi
MC=$(command -v monkeyc || find / -name monkeyc -type f 2>/dev/null | head -1)
for d in $(grep -oP 'product id="\K[^"]+' manifest.xml); do
  echo "== $d"; "$MC" -f monkey.jungle -d "$d" -o "bin/PawKliker-$d.prg" -y /tmp/key.der -r -w
done
rm -f bin/*.debug.xml bin/*.json; ls -l bin
