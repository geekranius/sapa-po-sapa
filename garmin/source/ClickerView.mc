import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

/* Natpisi DA i NE stoje uz svoje tipke; na Instinctu je DA u okruglom prozorčiću uz START. */
class ClickerView extends WatchUi.View {
    private var _clicker as Clicker;

    function initialize(clicker as Clicker) {
        View.initialize();
        _clicker = clicker;
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth(), h = dc.getHeight(), mid = Graphics.TEXT_JUSTIFY_VCENTER;
        var now = _clicker.flash(), yes = now.equals("yes"), no = now.equals("no");
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);

        var sub = WatchUi has :getSubscreen ? WatchUi.getSubscreen() : null;
        if (sub != null) {
            var r = (sub.width as Number) / 2, cx = (sub.x as Number) + r, cy = (sub.y as Number) + r;
            dc.fillCircle(cx, cy, r);
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy, Graphics.FONT_MEDIUM, str(Rez.Strings.Yes), Graphics.TEXT_JUSTIFY_CENTER | mid);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        } else {
            dc.drawText(w * 0.90, h * 0.27, Graphics.FONT_MEDIUM, str(Rez.Strings.Yes), Graphics.TEXT_JUSTIFY_RIGHT | mid);
        }
        dc.drawText(w * 0.14, h * 0.79, Graphics.FONT_MEDIUM, str(Rez.Strings.No), Graphics.TEXT_JUSTIFY_LEFT | mid);

        var x = sub != null ? w * 0.33 : w * 0.5;
        dc.drawText(x, h * 0.40, Graphics.FONT_LARGE, str(yes ? Rez.Strings.Yes : (no ? Rez.Strings.No : Rez.Strings.Title)), Graphics.TEXT_JUSTIFY_CENTER | mid);
        lines(dc, w / 2, h * 0.60, status());
    }

    private function lines(dc as Graphics.Dc, x as Numeric, y as Numeric, text as String) as Void {
        dc.drawText(x, y, Graphics.FONT_XTINY, text, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
    private function status() as String {
        if (System.getTimer() - ClickerDelegate.backAt < 2500) { return str(Rez.Strings.Again); }
        if (_clicker.watchSound) { return str(Rez.Strings.BeepOn); }
        switch (_clicker.state) {
            case Clicker.READY: return str(Rez.Strings.Ready) + "\n" + (_clicker.trip / 1000.0).format("%.1f") + " s";
            case Clicker.NO_PHONE: return str(Rez.Strings.NoPhone);
            case Clicker.OFF: return str(Rez.Strings.Off);
            case Clicker.LATE: return str(Rez.Strings.Late);
            case Clicker.NO_IS_OFF: return str(Rez.Strings.NoIsOff);
            case Clicker.BUSY: return str(Rez.Strings.Busy);
        }
        return str(Rez.Strings.Wait);
    }
    private function str(id as ResourceId) as String { return WatchUi.loadResource(id) as String; }
}
