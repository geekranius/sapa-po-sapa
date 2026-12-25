import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

/* Klik je na pritisak, ne na otpuštanje tipke. Držanje UP pali i gasi kliker; dok je ugašen, START otvara izbornik (zvuk i prikaz vremena). Na satovima s dodirom gornja polovica zaslona je DA, donja NE. */
class ClickerDelegate extends WatchUi.BehaviorDelegate {
    private var _clicker as Clicker;
    private var _down as Number = -1;      // tipka čiji je pritisak već kliknuo
    static var backAt as Number = -10000;  // prvi pritisak na BACK: izlaz tek na drugi, da trening ne prekine slučajan dodir

    function initialize(clicker as Clicker) {
        BehaviorDelegate.initialize();
        _clicker = clicker;
    }

    static function kind(key as Number) as String {
        if (key == WatchUi.KEY_ENTER || key == WatchUi.KEY_START) { return "yes"; }
        return key == WatchUi.KEY_DOWN ? "no" : "";
    }
    function onKeyPressed(e as WatchUi.KeyEvent) as Boolean {
        var k = kind(e.getKey());
        if (k.equals("")) { return false; }
        if (!_clicker.on) { return true; }   // izbornik tek na otpuštanje, inače bi otpuštanje već odabralo stavku
        _down = e.getKey();
        _clicker.click(k);
        return true;
    }
    /* sat koji ne javlja sam pritisak: klik na otpuštanje */
    function onKey(e as WatchUi.KeyEvent) as Boolean {
        var k = kind(e.getKey());
        if (k.equals("")) { return false; }
        if (_down != e.getKey()) { if (_clicker.on) { _clicker.click(k); } else if (k.equals("yes")) { menu(); } }
        _down = -1;
        return true;
    }
    function onTap(e as WatchUi.ClickEvent) as Boolean {
        if (!_clicker.on) { menu(); return true; }
        _clicker.click(e.getCoordinates()[1] < System.getDeviceSettings().screenHeight / 2 ? "yes" : "no");
        return true;
    }
    function onBack() as Boolean {
        var now = System.getTimer();
        if (now - backAt < 2500) { return false; }
        backAt = now;
        _clicker.touch();
        WatchUi.requestUpdate();
        return true;
    }
    function onMenu() as Boolean {
        _clicker.toggle();
        return true;
    }
    private function menu() as Void {
        var m = new WatchUi.Menu2({ :title => Rez.Strings.MenuTitle });
        m.addItem(new WatchUi.MenuItem(Rez.Strings.MenuPhone, null, :phone, null));
        m.addItem(new WatchUi.MenuItem(Rez.Strings.MenuWatch, null, :watch, null));
        m.addItem(new WatchUi.ToggleMenuItem(Rez.Strings.MenuH12, null, :h12, _clicker.h12, null));
        m.setFocus(_clicker.watchSound ? 1 : 0);
        WatchUi.pushView(m, new SoundMenuDelegate(_clicker), WatchUi.SLIDE_IMMEDIATE);
    }
}

class SoundMenuDelegate extends WatchUi.Menu2InputDelegate {
    private var _clicker as Clicker;
    function initialize(clicker as Clicker) {
        Menu2InputDelegate.initialize();
        _clicker = clicker;
    }
    function onSelect(item as WatchUi.MenuItem) as Void {
        if (item instanceof WatchUi.ToggleMenuItem) { _clicker.setH12(item.isEnabled()); return; }
        _clicker.setWatchSound(item.getId() == :watch);
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }
}
