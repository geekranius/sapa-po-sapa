#!/bin/bash
# Opis izdanja za Suputnik (GarminCable.kt), u slici connectiq-tester nakon build.sh: bin/garmin.properties
# app = verzija aplikacije na satu (Clicker.APP); <sat>.sha256; <sat>.parts = Garminovi brojevi dijelova iz opisa sata u SDK-u
set -euo pipefail
cd "$(dirname "$0")"
DEV=$(dirname "$(dirname "$(find / -path '*/Devices/instinct2/compiler.json' -type f 2>/dev/null | head -1)")")
{
  echo "app=$(grep -oP 'const APP = \K\d+' source/Clicker.mc)"
  for w in $(grep -oP 'product id="\K[^"]+' manifest.xml); do
    parts=$(grep -oP '006-B\d{4,5}-\d{2}' "$DEV/$w/compiler.json" | sort -u | paste -sd, )
    [ -n "$parts" ] || { echo "nema broja dijela: $w" >&2; exit 1; }
    echo "$w.sha256=$(sha256sum "bin/PawKliker-$w.prg" | cut -d' ' -f1)"; echo "$w.parts=$parts"
  done
} > bin/garmin.properties
cat bin/garmin.properties
