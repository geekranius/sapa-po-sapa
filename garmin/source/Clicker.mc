import Toybox.Application;
import Toybox.Attention;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

/* Klik i veza s mobitelom. Zahtjev ide preko Garmin Connecta na http://127.0.0.1 mobitela, gdje ga čeka
   ClickerService u Suputniku (WatchServer.kt). Klik se nikad ne šalje ponovno: zakašnjeli klik nagradi krivi trenutak. */
class Clicker {
    enum { WAIT, READY, NO_PHONE, OFF, LATE, NO_IS_OFF, BUSY }

    static const APP = 4;          // verzija aplikacije na satu: povećaj uz svaku promjenu, Suputnik po njoj nudi nadogradnju
    static const URL = "http://127.0.0.1:48732/clicker";
    static const FLASH = 700;      // ms koliko dugo piše DA ili NE
    static const RETRY = 10000;    // ms između provjera dok mobitel ne odgovara; minutu nakon zadnje tipke šest puta rjeđe
    static const FAST = 60000;

    var state as Number = WAIT;
    var trip as Number = 0;        // ms od pritiska do odgovora mobitela, zadnji put
    var watchSound as Boolean = false;
    var h12 as Boolean = false;    // 12-satni prikaz; zadan je 24-satni, bez obzira na postavku sata
    var on as Boolean = true;      // držanje UP: isključeni kliker samo pokazuje vrijeme
    private var _last as String = "";
    private var _lastAt as Number = 0;
    private var _session as String;
    private var _seq as Number = 0;
    private var _waiting as Number = 0;
    private var _askedAt as Number = 0;
    private var _usedAt as Number = 0;
    private var _pace as Number = 0;
    private var _timer as Timer.Timer?;

    function initialize() {
        Math.srand(System.getTimer());
        _session = Math.rand().format("%d");
    }

    function start() as Void {
        var saved = Application.Storage.getValue("watchSound");
        watchSound = saved instanceof Boolean && saved;
        saved = Application.Storage.getValue("h12");
        h12 = saved instanceof Boolean && saved;
        if (!watchSound) { send("hi"); }
        _timer = new Timer.Timer();
        touch();
    }
    /* sekundu po sekundu samo kratko nakon tipke; inače se zaslon osvježava rijetko, da otvorena aplikacija štedi bateriju */
    function touch() as Void {
        _usedAt = System.getTimer();
        pace(1000);
    }
    private function pace(ms as Number) as Void {
        if (_timer == null || _pace == ms) { return; }
        _pace = ms;
        (_timer as Timer.Timer).stop();
        (_timer as Timer.Timer).start(method(:tick), ms, true);
    }
    function toggle() as Void {
        on = !on;
        touch();
        if (Attention has :vibrate) { Attention.vibrate([new Attention.VibeProfile(75, on ? 120 : 500)]); }
        if (on && !watchSound) { state = WAIT; send("hi"); }
        WatchUi.requestUpdate();
    }
    function stop() as Void {
        if (_timer != null) { (_timer as Timer.Timer).stop(); _timer = null; _pace = 0; }
    }
    function setH12(on as Boolean) as Void {
        h12 = on;
        Application.Storage.setValue("h12", on);
        WatchUi.requestUpdate();
    }
    function setWatchSound(on as Boolean) as Void {
        watchSound = on;
        Application.Storage.setValue("watchSound", on);
        if (!on) { state = WAIT; send("hi"); }
        WatchUi.requestUpdate();
    }

    /* dok je sve u redu ne šalje ništa osim klikova: provjera u redu čekanja usporila bi klik */
    function tick() as Void {
        var now = System.getTimer(), idle = now - _usedAt > FAST;
        if (on && !watchSound && state != READY && _waiting == 0 && now - _askedAt > (idle ? RETRY * 6 : RETRY)) { send("hi"); }
        if (now - _usedAt > 10000) { pace(10000); }
        WatchUi.requestUpdate();
    }

    function click(kind as String) as Void {
        if (!on) { return; }
        if (watchSound) { beep(kind); } else { send(kind); buzz(kind); }
        _last = kind;
        _lastAt = System.getTimer();
        touch();
        WatchUi.requestUpdate();
    }
    /* „yes” ili „no” kratko nakon pritiska, inače prazno */
    function flash() as String {
        return System.getTimer() - _lastAt < FLASH ? _last : "";
    }

    private function send(kind as String) as Void {
        var now = System.getTimer();
        _seq += 1; _waiting += 1; _askedAt = now;
        Communications.makeWebRequest(URL, { "k" => kind, "s" => _session, "n" => _seq, "t" => now, "v" => APP }, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON,
            :context => now
        }, method(:onReply));
    }
    function onReply(code as Number, data as Dictionary or String or Null, sentAt as Object) as Void {
        if (_waiting > 0) { _waiting -= 1; }
        state = read(code, data);
        if (code == 200) { trip = System.getTimer() - (sentAt as Number); }
        WatchUi.requestUpdate();
    }
    static function read(code as Number, data as Object?) as Number {
        if (code == Communications.BLE_QUEUE_FULL) { return BUSY; }
        if (code == Communications.BLE_CONNECTION_UNAVAILABLE || code == Communications.BLE_HOST_TIMEOUT || code == Communications.BLE_SERVER_TIMEOUT) { return NO_PHONE; }
        if (code != 200 || !(data instanceof Dictionary)) { return OFF; }
        var r = (data as Dictionary)["r"];
        if (!(r instanceof String)) { return OFF; }
        if (r.equals("late")) { return LATE; }
        if (r.equals("nooff")) { return NO_IS_OFF; }
        return r.equals("ok") ? READY : OFF;
    }

    /* uvijek ista visina i trajanje; DA visoko i kratko, NE dublje i dulje */
    private function beep(kind as String) as Void {
        if (!(Attention has :playTone)) { buzz(kind); return; }
        var yes = kind.equals("yes");
        if (Attention has :ToneProfile) {
            Attention.playTone({ :toneProfile => [new Attention.ToneProfile(yes ? 3200 : 900, yes ? 60 : 200)] });
        } else {
            Attention.playTone(yes ? Attention.TONE_KEY : Attention.TONE_LOUD_BEEP);
        }
    }
    private function buzz(kind as String) as Void {
        if (Attention has :vibrate) { Attention.vibrate([new Attention.VibeProfile(50, kind.equals("yes") ? 50 : 200)]); }
    }
}
