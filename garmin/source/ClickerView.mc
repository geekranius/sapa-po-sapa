import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

/* Pokazuje vrijeme, datum i bateriju, da aplikacija može ostati otvorena umjesto prikaza sata. Natpisi DA i NE stoje uz svoje tipke; na Instinctu je DA u okruglom prozorčiću uz START. */
class ClickerView extends WatchUi.View {
    private var _clicker as Clicker;

    function initialize(clicker as Clicker) {
        View.initialize();
        _clicker = clicker;
    }

    /* svi natpisi: [tekst, font, x, y sredine, poravnanje]; Tests.mc provjerava da se ne preklapaju i da stanu na zaslon */
    static function layout(w as Number, h as Number, sub as Array<Number>?, yes as String, no as String, title as String, status as String) as Array<Array> {
        var c = Graphics.TEXT_JUSTIFY_CENTER;
        var items = [
            sub != null ? [yes, Graphics.FONT_MEDIUM, sub[0], sub[1], c] : [yes, Graphics.FONT_MEDIUM, w * 90 / 100, h * 27 / 100, Graphics.TEXT_JUSTIFY_RIGHT],
            [no, Graphics.FONT_MEDIUM, w * 18 / 100, h * 82 / 100, Graphics.TEXT_JUSTIFY_LEFT],
            [title, Graphics.FONT_LARGE, sub != null ? w * 33 / 100 : w / 2, h * 42 / 100, c]
        ] as Array<Array>;
        var cut = status.find("\n");
        items.add([cut == null ? status : status.substring(0, cut), Graphics.FONT_XTINY, w / 2, h * 58 / 100, c]);
        if (cut != null) { items.add([status.substring(cut + 1, status.length()), Graphics.FONT_XTINY, w / 2, h * 68 / 100, c]); }
        return items;
    }
    /* okrugli prozorčić Instincta: [x sredine, y sredine, polumjer] */
    static function window() as Array<Number>? {
        var sub = WatchUi has :getSubscreen ? WatchUi.getSubscreen() : null;
        if (sub == null) { return null; }
        var r = (sub.width as Number) / 2;
        return [(sub.x as Number) + r, (sub.y as Number) + r, r];
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var now = _clicker.flash(), sub = window();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        if (sub != null && _clicker.on) { dc.fillCircle(sub[0], sub[1], sub[2]); }
        var title = now.equals("yes") ? str(Rez.Strings.Yes) : (now.equals("no") ? str(Rez.Strings.No) : time());
        var items = layout(dc.getWidth(), dc.getHeight(), sub, _clicker.on ? str(Rez.Strings.Yes) : "", _clicker.on ? str(Rez.Strings.No) : "", title, status());
        for (var i = 0; i < items.size(); i++) {
            var t = items[i];
            dc.setColor(i == 0 && sub != null ? Graphics.COLOR_BLACK : Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.drawText(t[2] as Number, t[3] as Number, t[1] as Graphics.FontDefinition, t[0] as String, (t[4] as Number) | Graphics.TEXT_JUSTIFY_VCENTER);
        }
    }

    private function time() as String {
        var c = System.getClockTime();
        return clock(c.hour, c.min, _clicker.h12);
    }
    static function clock(h as Number, min as Number, h12 as Boolean) as String {
        if (h12) { h = h % 12 == 0 ? 12 : h % 12; }
        return h.format("%d") + ":" + min.format("%02d");
    }
    private function date() as String {
        var d = Time.Gregorian.info(Time.now(), Time.FORMAT_MEDIUM);
        return Lang.format("$1$ $2$ $3$  $4$%", [d.day_of_week, d.day, d.month, System.getSystemStats().battery.format("%d")]);
    }
    /* prvi red je datum, osim kad nešto treba javiti u dva reda */
    private function status() as String {
        if (System.getTimer() - ClickerDelegate.backAt < 2500) { return str(Rez.Strings.Again); }
        if (_clicker.on && !_clicker.watchSound) {
            switch (_clicker.state) {
                case Clicker.NO_PHONE: return str(Rez.Strings.NoPhone);
                case Clicker.OFF: return str(Rez.Strings.Off);
                case Clicker.LATE: return str(Rez.Strings.Late);
                case Clicker.NO_IS_OFF: return str(Rez.Strings.NoIsOff);
                case Clicker.BUSY: return str(Rez.Strings.Busy);
                case Clicker.WAIT: return str(Rez.Strings.Wait);
            }
        }
        return date() + "\n" + below();
    }
    /* sat za neke aplikacije ne prikaže obavijest preko zaslona, pa uvijek piše koliko ih čeka */
    private function below() as String {
        var n = System.getDeviceSettings().notificationCount;
        if (n != null && n > 0) { return str(Rez.Strings.Notes) + " " + n; }
        if (!_clicker.on) { return str(Rez.Strings.Paused); }
        return _clicker.watchSound ? str(Rez.Strings.BeepOn) : str(Rez.Strings.Ready) + " " + (_clicker.trip / 1000.0).format("%.1f") + " s";
    }
    private function str(id as ResourceId) as String { return WatchUi.loadResource(id) as String; }
}
