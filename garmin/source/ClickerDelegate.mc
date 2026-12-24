import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

/* Klik je na pritisak, ne na otpuštanje tipke. Na satovima s dodirom gornja polovica zaslona je DA, donja NE. */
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
        _down = e.getKey();
        _clicker.click(k);
        return true;
    }
    /* sat koji ne javlja sam pritisak: klik na otpuštanje */
    function onKey(e as WatchUi.KeyEvent) as Boolean {
        var k = kind(e.getKey());
        if (k.equals("")) { return false; }
        if (_down != e.getKey()) { _clicker.click(k); }
        _down = -1;
        return true;
    }
    function onTap(e as WatchUi.ClickEvent) as Boolean {
        _clicker.click(e.getCoordinates()[1] < System.getDeviceSettings().screenHeight / 2 ? "yes" : "no");
        return true;
    }
    function onBack() as Boolean {
        var now = System.getTimer();
        if (now - backAt < 2500) { return false; }
        backAt = now;
        WatchUi.requestUpdate();
        return true;
    }
    function onMenu() as Boolean {
        var m = new WatchUi.Menu2({ :title => Rez.Strings.MenuTitle });
        m.addItem(new WatchUi.MenuItem(Rez.Strings.MenuPhone, null, :phone, null));
        m.addItem(new WatchUi.MenuItem(Rez.Strings.MenuWatch, null, :watch, null));
        m.setFocus(_clicker.watchSound ? 1 : 0);
        WatchUi.pushView(m, new SoundMenuDelegate(_clicker), WatchUi.SLIDE_IMMEDIATE);
        return true;
    }
}

class SoundMenuDelegate extends WatchUi.Menu2InputDelegate {
    private var _clicker as Clicker;
    function initialize(clicker as Clicker) {
        Menu2InputDelegate.initialize();
        _clicker = clicker;
    }
    function onSelect(item as WatchUi.MenuItem) as Void {
        _clicker.setWatchSound(item.getId() == :watch);
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }
}
