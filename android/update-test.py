"""Stvarna nadogradnja iz aplikacije na emulatoru (samo CI): python3 android/update-test.py <mapa>
Mapa sadrži stari.apk te PawToPaw.apk i version.properties nove verzije. Lokalni poslužitelj glumi izdanje na GitHubu."""
import functools, http.server, os, re, subprocess, sys, threading, time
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

srv = http.server.ThreadingHTTPServer(("0.0.0.0", 8099), functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIR))
threading.Thread(target=srv.serve_forever, daemon=True).start()

try:
    adb("install", "-r", os.path.join(DIR, "stari.apk"))
    old = version(); assert old < NEW, (old, NEW)
    sdk = int(sh("getprop", "ro.build.version.sdk"))
    sh("appops", "set", PKG, "REQUEST_INSTALL_PACKAGES", "allow")

    # 1. datoteka koja ne odgovara opisu ne smije se instalirati
    open(props, "w").write(re.sub(r"sha256=\w+", "sha256=" + "0" * 64, good))
    start(); find(r"^New version: "); tap(find(r"^Update now"))
    find(r"^The update didn’t work"); assert version() == old
    print("OK: neispravan APK je odbijen")

    # 2. ispravna nadogradnja
    open(props, "w").write(good)
    tap(find(r"^Update now"))
    if sdk < 31: tap(find(r"(?i)^(install|update)$"))   # stariji Android uvijek traži potvrdu
    end = time.time() + 90
    while version() != NEW and time.time() < end: time.sleep(2)
    if version() != NEW: find(r"^\0$", 1)   # ispiši što je na zaslonu
    print(f"OK: nadograđeno {old} -> {NEW} (Android API {sdk})")

    # 3. nova verzija radi i zna da je najnovija
    time.sleep(3); start()
    for _ in range(12):
        hit = [n for n in nodes() if n.get("text") == "Check for a new version"]
        if hit: break
        sh("input", "swipe", "300", "1000", "300", "200", "150")
    else: raise SystemExit("Nema gumba za provjeru verzije")
    time.sleep(1); tap(find(r"^Check for a new version$")); find(r"^You have the latest version")
    print("OK: nova verzija radi")
except BaseException:
    print(adb("logcat", "-d", "-t", "400", "update:V", "AndroidRuntime:E", "PackageInstaller:V", "PackageInstallerSession:V", "*:S", ok=False))
    raise
