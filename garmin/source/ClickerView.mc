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

    /* svi natpisi: [tekst, font, x, y sredine, poravnanje]; Tests.mc provjerava da se ne preklapaju i da stanu na zaslon */
    static function layout(w as Number, h as Number, sub as Array<Number>?, yes as String, no as String, title as String, status as String) as Array<Array> {
        var c = Graphics.TEXT_JUSTIFY_CENTER;
        var items = [
            sub != null ? [yes, Graphics.FONT_MEDIUM, sub[0], sub[1], c] : [yes, Graphics.FONT_MEDIUM, w * 90 / 100, h * 27 / 100, Graphics.TEXT_JUSTIFY_RIGHT],
            [no, Graphics.FONT_MEDIUM, w * 15 / 100, h * 82 / 100, Graphics.TEXT_JUSTIFY_LEFT],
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
        if (sub != null) { dc.fillCircle(sub[0], sub[1], sub[2]); }
        var title = now.equals("yes") ? Rez.Strings.Yes : (now.equals("no") ? Rez.Strings.No : Rez.Strings.Title);
        var items = layout(dc.getWidth(), dc.getHeight(), sub, str(Rez.Strings.Yes), str(Rez.Strings.No), str(title), status());
        for (var i = 0; i < items.size(); i++) {
            var t = items[i];
            dc.setColor(i == 0 && sub != null ? Graphics.COLOR_BLACK : Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.drawText(t[2] as Number, t[3] as Number, t[1] as Graphics.FontDefinition, t[0] as String, (t[4] as Number) | Graphics.TEXT_JUSTIFY_VCENTER);
        }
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
