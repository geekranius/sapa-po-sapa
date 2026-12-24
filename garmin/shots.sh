#!/bin/bash
# Slike zaslona iz simulatora (samo CI, nakon build.sh): bin/shots/<sat>.png
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p bin/shots
command -v import >/dev/null || { apt-get update -qq; apt-get install -y -qq imagemagick xvfb >/dev/null; }
DO=$(command -v monkeydo || find / -name monkeydo -type f 2>/dev/null | head -1); SIM="$(dirname "$DO")/connectiq"
export DISPLAY=:7; Xvfb :7 -screen 0 1280x1024x24 >/dev/null 2>&1 & sleep 2
"$SIM" >/dev/null 2>&1 & sleep 6
for d in "$@"; do
  timeout 12 "$DO" "bin/PawKliker-$d.prg" "$d"
  timeout 10 "$DO" "bin/PawKliker-$d.prg" "$d" & sleep 8; import -window root "bin/shots/$d.png"; wait $!
done
ls -l bin/shots
