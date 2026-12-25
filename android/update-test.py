"""Stvarna nadogradnja iz aplikacije na emulatoru (samo CI): python3 android/update-test.py <mapa>
Mapa sadrži stari.apk te PawToPaw.apk i version.properties nove verzije. Lokalni poslužitelj glumi izdanje na GitHubu."""
import http.server, os, re, subprocess, sys, threading, time
import xml.etree.ElementTree as ET

DIR, PKG = sys.argv[1], "com.pawtopaw.app"
props = os.path.join(DIR, "version.properties")
good = open(props).read()
NEW = int(re.search(r"code=(\d+)", good)[1])

def adb(*a, ok=True):
    r = subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180)
    if ok and r.returncode: raise SystemExit(f"adb {a}: {r.stdout}{r.stderr}")
    return r.stdout
def sh(*a, ok=True): return adb("shell", *a, ok=ok)
def version(): return int(re.search(r"versionCode=(\d+)", sh("dumpsys", "package", PKG))[1])
def nodes():
    sh("uiautomator", "dump", "/sdcard/ui.xml", ok=False)
    try: return list(ET.fromstring(adb("exec-out", "cat", "/sdcard/ui.xml", ok=False)).iter("node"))
    except ET.ParseError: return []
def find(rx, secs=60):
    end = time.time() + secs
    while time.time() < end:
        ns = nodes()
        for n in ns:
            if re.search(rx, n.get("text", "")): return n
        time.sleep(1)
    raise SystemExit(f"Na zaslonu nema: {rx}\n" + "\n".join(n.get("text", "") for n in ns if n.get("text")))
def tap(n):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
    sh("input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
def start(): sh("am", "start", "-W", "-n", PKG + "/.MainActivity")

class Release(http.server.BaseHTTPRequestHandler):
    """Izdanje na GitHubu, s nastavkom preuzimanja (Range). Kvarovi: down = toliko odgovora 503, cut = toliko prekida usred APK-a."""
    down = cut = apks = 0
    def do_GET(self):
        name = os.path.basename(self.path)
        if name not in ("version.properties", "PawToPaw.apk"): return self.send_error(404)
        if Release.down: Release.down -= 1; return self.send_error(503)
        Release.apks += name.endswith(".apk")
        data = open(os.path.join(DIR, name), "rb").read(); rng = self.headers.get("Range")
        start = int(re.match(r"bytes=(\d+)-", rng)[1]) if rng else 0
        self.send_response(206 if rng else 200); self.send_header("Content-Length", str(len(data) - start))
        if rng: self.send_header("Content-Range", f"bytes {start}-{len(data) - 1}/{len(data)}")
        self.end_headers(); body = data[start:]
        if name.endswith(".apk") and Release.cut: Release.cut -= 1; body = body[:len(body) // 3]; self.close_connection = True
        self.wfile.write(body)
    def log_message(self, f, *a): print("  poslužitelj:", f % a, self.headers.get("Range") or "", flush=True)

srv = http.server.ThreadingHTTPServer(("0.0.0.0", 8099), Release)
threading.Thread(target=srv.serve_forever, daemon=True).start()

try:
    adb("install", "-r", os.path.join(DIR, "stari.apk"))
    old = version(); assert old < NEW, (old, NEW)
    sdk = int(sh("getprop", "ro.build.version.sdk"))

    # mreža emulatora proradi tek koju sekundu nakon pokretanja
    for _ in range(60):
        if " 0% packet loss" in sh("ping", "-c", "1", "-W", "2", "10.0.2.2", ok=False): break
        time.sleep(1)
    else: print("Upozorenje: emulator ne vidi računalo")

    # 1. datoteka koja ne odgovara opisu ne smije se instalirati
    open(props, "w").write(re.sub(r"sha256=\w+", "sha256=" + "0" * 64, good))
    start(); find(r"^New version: "); tap(find(r"^Update now"))
    # prvi put treba dopuštenje; nakon povratka iz postavki nadogradnja mora krenuti sama, i kad Android usput ugasi aplikaciju
    tap(find(r"(?i)^open settings$")); sw = find(r"^Allow from this source"); pid = sh("pidof", PKG, ok=False).strip()
    tap(sw); time.sleep(2)
    print("OK: dopušteno; Android je pritom aplikaciju", "ostavio" if sh("pidof", PKG, ok=False).strip() == pid else "ugasio")
    sh("input", "keyevent", "BACK")
    find(r"^The update didn’t work"); assert version() == old
    print("OK: neispravan APK je odbijen")

    # 2. ispravna nadogradnja na jedan dodir, iako poslužitelj prvo ne odgovara, a veza dvaput pukne usred preuzimanja
    Release.down, Release.cut = 2, 2
    open(props, "w").write(good)
    tap(find(r"^Update now"))
    if sdk < 31:   # stariji Android uvijek traži potvrdu
        # odustajanje, pa drugi pokušaj: ide preko sustavskog programa za instalaciju (kao na Xiaomiju), bez novog preuzimanja
        find(r"(?i)^(install|update)$"); tap(find(r"(?i)^cancel$")); n = Release.apks
        tap(find(r"^Update now")); tap(find(r"(?i)^(install|update)$"))
        assert Release.apks == n, "APK je nepotrebno preuzet ponovno"
        print("OK: sustavski program za instalaciju")
    end = time.time() + 90
    while version() != NEW and time.time() < end: time.sleep(2)
    if version() != NEW: find(r"^\0$", 1)   # ispiši što je na zaslonu
    assert Release.down == Release.cut == 0
    print(f"OK: nadograđeno {old} -> {NEW} (Android API {sdk})")

    # 3. nova verzija radi i zna da je najnovija
    time.sleep(3); start()
    w, h = map(int, re.findall(r"(\d+)x(\d+)", sh("wm", "size"))[-1])
    for _ in range(25):
        hit = [n for n in nodes() if n.get("text") == "Check for a new version"]
        if hit: break
        sh("input", "swipe", str(w // 2), str(h * 3 // 4), str(w // 2), str(h // 4), "200")
    else: raise SystemExit("Nema gumba za provjeru verzije")
    time.sleep(1); tap(find(r"^Check for a new version$")); find(r"^You have the latest version")
    print("OK: nova verzija radi")
except BaseException:
    print(adb("logcat", "-d", "update:V", "AndroidRuntime:E", "PackageInstaller:V", "PackageInstallerSession:V", "*:S", ok=False))
    raise
