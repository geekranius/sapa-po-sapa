"""Kliker „samo sat” na emulatoru (samo CI, nakon update-test.py): python3 android/clicker-test.py <mapa s PawToPaw.apk>
Glumi Garmin Connect: šalje klik na 127.0.0.1:48732 u mobitelu. Uz to provjerava da nema svirača i da se usluga sama vraća."""
import json, os, re, subprocess, sys, time, urllib.request
import xml.etree.ElementTree as ET

DIR, PKG = sys.argv[1], "com.pawtopaw.app"
def adb(*a, ok=True):
    r = subprocess.run(["adb", *a], capture_output=True, text=True, timeout=180)
    if ok and r.returncode: raise SystemExit(f"adb {a}: {r.stdout}{r.stderr}")
    return r.stdout
def sh(c, ok=True): return adb("shell", c, ok=ok)
def wait(what, f, secs=30):
    end = time.time() + secs
    while time.time() < end:
        try: r = f()
        except OSError: r = None
        if r is not None and r is not False: print("OK:", what); return r   # čvor bez djece vrijedi kao False
        time.sleep(1)
    raise SystemExit("Nije uspjelo: " + what)
def tap(rx):
    def hit():
        global seen
        sh("rm -f /sdcard/ui.xml"); seen = sh("uiautomator dump /sdcard/ui.xml 2>&1", ok=False)
        try: ns = list(ET.fromstring(adb("exec-out", "cat", "/sdcard/ui.xml", ok=False)).iter("node"))
        except ET.ParseError: return None
        seen += " | ".join(n.get("text") for n in ns if n.get("text"))
        n = next((n for n in ns if re.search(rx, n.get("text", ""))), None)
        if n is None: sh(f"input swipe {W // 2} {H * 6 // 10} {W // 2} {H * 4 // 10} 400")   # manji zaslon: pomakni malo niže
        return n
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", wait(rx, hit, 60).get("bounds")))
    sh(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
seq, seen = 0, ""
def ask(k, late=0):
    global seq; seq += 1
    t = int(time.monotonic() * 1000) - late
    return json.load(urllib.request.urlopen(f"http://127.0.0.1:48732/clicker?k={k}&s=ci&n={seq}&t={t}", timeout=5))["r"]
def service(): return sh(f"dumpsys activity services {PKG}/.ClickerService", ok=False)
def session(): return any(l.strip().startswith("clicker " + PKG) for l in sh("dumpsys media_session").splitlines())

try:
    sdk = int(sh("getprop ro.build.version.sdk"))
    if sdk >= 33: sh(f"pm grant {PKG} android.permission.POST_NOTIFICATIONS")
    W, H = map(int, re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1])
    sh("logcat -c"); adb("forward", "tcp:48732", "tcp:48732")
    sh(f"am start -W -a android.intent.action.VIEW -d pawtopaw://clicker -n {PKG}/.MainActivity"); time.sleep(3)

    # obične postavke: tipke mobitela klikaju, pa sesija postoji, a sat radi usporedno
    tap(r"^Turn the clicker on$"); wait("klik sa sata", lambda: ask("yes") == "ok"); wait("medijska sesija za tipke", session)
    # samo sat
    tap(r"^Watch only( OFF)?$")   # Android 10 stanje prekidača dodaje natpisu
    wait("„samo sat” radi bez svirača", lambda: not session() and ask("yes") == "ok")
    assert "isForeground=true" in service(), service()
    assert ask("no") == "nooff"; assert ask("yes", late=5000) == "late"
    sh("input keyevent HOME"); sh("input keyevent SLEEP"); time.sleep(5)
    wait("klik uz ugašen zaslon", lambda: ask("yes") == "ok")
    # nova verzija (kao i paljenje mobitela) ugasi uslugu, a prijamnik je vrati bez otvaranja aplikacije
    adb("install", "-r", os.path.join(DIR, "PawToPaw.apk"))
    wait("kliker se sam vratio", lambda: ask("yes") == "ok"); assert not session()
    # Garmin sat kabelom: bez spojenog sata samo jasna poruka
    sh("input keyevent WAKEUP"); sh("wm dismiss-keyguard"); sh(f"am start -W -a android.intent.action.VIEW -d pawtopaw://clicker -n {PKG}/.MainActivity"); time.sleep(3)   # otvara se na klikeru, blizu gumba
    tap(r"^(Install|Update) on the watch by cable$")   # „Update” kad aplikacija stigne pročitati izdanje: testni klikovi ne šalju verziju, kao prva aplikacija na satu
    tap(r"^No Garmin watch found")
    err = sh(f"logcat -d AndroidRuntime:E clicker:W *:S"); assert PKG not in err and "clicker" not in err, err
    print(f"OK: samo sat (Android API {sdk})")
except BaseException:
    print(seen); print(service()); print(adb("logcat", "-d", "clicker:V", "AndroidRuntime:E", "ActivityManager:W", "*:S", ok=False)[-6000:])
    raise
