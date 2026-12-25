#!/bin/bash
# Slike zaslona iz simulatora (samo CI, nakon build.sh): bin/shots/<sat>.png
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p bin/shots
apt-get update -qq; apt-get install -y -qq imagemagick xvfb xdotool >/dev/null
# simulator ne propušta http zahtjeve, pa se slike snimaju iz kopije koja se ponaša kao da je mobitel odgovorio za 0,7 s (izmjereno na Instinctu 2)
rm -rf /tmp/demo; mkdir -p /tmp/demo/out; cp -r manifest.xml monkey.jungle source resources* /tmp/demo
sed -i 's/state = read(code, data);/state = READY; trip = 700;/; s/if (code == 200) { trip = .*//' /tmp/demo/source/Clicker.mc; grep -q 'trip = 700' /tmp/demo/source/Clicker.mc || exit 1
openssl genrsa 4096 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER -out /tmp/demo.der
MC=$(command -v monkeyc || find / -name monkeyc -type f 2>/dev/null | head -1)
DO=$(command -v monkeydo || find / -name monkeydo -type f 2>/dev/null | head -1); SIM="$(dirname "$DO")/connectiq"
export DISPLAY=:7; Xvfb :7 -screen 0 1280x1024x24 >/dev/null 2>&1 & sleep 2
"$SIM" >/dev/null 2>&1 & sleep 6
for d in "$@"; do
  (cd /tmp/demo && "$MC" -f monkey.jungle -d "$d" -o "out/$d.prg" -y /tmp/demo.der -r) || exit 1
  timeout 12 "$DO" "/tmp/demo/out/$d.prg" "$d"
  timeout 10 "$DO" "/tmp/demo/out/$d.prg" "$d" & M=$!; sleep 8; import -window root "bin/shots/$d.png"
  xdotool mousemove 5 5 key Return; import -window root "bin/shots/$d-da.png"; wait $M
done
ls -l bin/shots
for f in bin/shots/*.png; do echo "BEGIN $(basename "$f")"; convert "$f" -trim -strip PNG8:- | base64 -w 4000; echo END; done
