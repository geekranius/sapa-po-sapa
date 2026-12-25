#!/bin/bash
# Slike zaslona iz simulatora (samo CI, nakon build.sh): bin/shots/<sat>.png
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p bin/shots
apt-get update -qq; apt-get install -y -qq imagemagick xvfb xdotool python3-minimal >/dev/null
# glumi Suputnika, pa simulator prolazi cijeli put do odgovora mobitela
python3 -u -c '
from http.server import *
class H(BaseHTTPRequestHandler):
    def do_GET(s):
        b = b"{\"r\":\"ok\"}"; s.send_response(200); s.send_header("Content-Type", "application/json"); s.send_header("Content-Length", str(len(b))); s.end_headers(); s.wfile.write(b)
HTTPServer(("127.0.0.1", 48732), H).serve_forever()' &
DO=$(command -v monkeydo || find / -name monkeydo -type f 2>/dev/null | head -1); SIM="$(dirname "$DO")/connectiq"
export DISPLAY=:7; Xvfb :7 -screen 0 1280x1024x24 >/dev/null 2>&1 & sleep 2
"$SIM" >/dev/null 2>&1 & sleep 6
for d in "$@"; do
  timeout 12 "$DO" "bin/PawKliker-$d.prg" "$d"
  timeout 10 "$DO" "bin/PawKliker-$d.prg" "$d" & M=$!; sleep 8; import -window root "bin/shots/$d.png"
  xdotool mousemove 5 5 key Return; import -window root "bin/shots/$d-da.png"; wait $M
done
ls -l bin/shots
for f in bin/shots/*.png; do echo "BEGIN $(basename "$f")"; convert "$f" -trim -strip PNG8:- | base64 -w 4000; echo END; done
