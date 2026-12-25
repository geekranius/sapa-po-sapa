import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Test;
import Toybox.WatchUi;

(:test)
function repliesBecomeStates(log as Test.Logger) as Boolean {
    Test.assertEqual(Clicker.read(200, { "r" => "ok" }), Clicker.READY);
    Test.assertEqual(Clicker.read(200, { "r" => "late" }), Clicker.LATE);
    Test.assertEqual(Clicker.read(200, { "r" => "nooff" }), Clicker.NO_IS_OFF);
    Test.assertEqual(Clicker.read(200, null), Clicker.OFF);
    Test.assertEqual(Clicker.read(404, null), Clicker.OFF);
    Test.assertEqual(Clicker.read(-104, null), Clicker.NO_PHONE);
    Test.assertEqual(Clicker.read(-101, null), Clicker.BUSY);
    return true;
}

(:test)
function buttonsAreYesAndNo(log as Test.Logger) as Boolean {
    Test.assertEqual(ClickerDelegate.kind(WatchUi.KEY_ENTER), "yes");
    Test.assertEqual(ClickerDelegate.kind(WatchUi.KEY_DOWN), "no");
    Test.assertEqual(ClickerDelegate.kind(WatchUi.KEY_UP), "");
    Test.assertEqual(ClickerDelegate.kind(WatchUi.KEY_ESC), "");
    return true;
}

(:test)
function clockIs24HourByDefault(log as Test.Logger) as Boolean {
    Test.assert(!new Clicker().h12);
    Test.assertEqual(ClickerView.clock(13, 5, false), "13:05");
    Test.assertEqual(ClickerView.clock(0, 7, false), "0:07");
    Test.assertEqual(ClickerView.clock(13, 5, true), "1:05");
    Test.assertEqual(ClickerView.clock(0, 7, true), "12:07");
    return true;
}

/* površina samo za mjerenje slova; stariji satovi nemaju get(), pa bez provjere tipova */
(:debug, :typecheck(false))
function measureDc() as Graphics.Dc {
    var opt = { :width => 8, :height => 8 };
    if (Graphics has :createBufferedBitmap) { return Graphics.createBufferedBitmap(opt).get().getDc(); }
    return new Graphics.BufferedBitmap(opt).getDc();
}

/* okvir prozorčića pokriva još trećinu polumjera.
   mjeri natpise pravim fontovima sata: nijedan ne smije preko drugoga, preko prozorčića ni izvan zaslona */
(:test)
function labelsFitTheScreen(log as Test.Logger) as Boolean {
    var set = System.getDeviceSettings(), w = set.screenWidth, h = set.screenHeight, sub = ClickerView.window(), good = true;
    var dc = measureDc();
    log.debug(w + "x" + h + " sub " + (sub == null ? "-" : sub.toString()));
    var nf = [Graphics.FONT_NUMBER_THAI_HOT, Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD, Graphics.FONT_LARGE] as Array<Graphics.FontDefinition>;
    for (var i = 0; i < nf.size(); i++) { log.debug("font " + i + " " + dc.getTextDimensions("23:58", nf[i]).toString() + " ascent " + Graphics.getFontAscent(nf[i])); }
    Test.assert(ClickerView.bigFont(dc, "23:58", w * 88 / 100, h * 25 / 100) != Graphics.FONT_LARGE);
    var texts = [
        ["YES", "NO", "23:58", "Turn on the clicker\nin Companion"], ["YES", "NO", "23:58", "Wed 30 Sep  100%\nReady 12.3 s"], ["YES", "NO", "YES", "NO is off\non your phone"],
        ["DA", "NE", "23:58", "Uključi kliker\nu Suputniku"], ["DA", "NE", "23:58", "Sri 30 Ruj  100%\nObavijesti: 12"]
        , ["", "", "23:58", "Pon 30 Stu  100%\nKliker isključen"], ["DA", "NE", "NE", "NE je isključen\nna mobitelu"]
    ];
    for (var n = 0; n < texts.size(); n++) {
        var t = texts[n], items = ClickerView.layout(dc, w, h, sub, t[0], t[1], t[2], t[3]), boxes = [] as Array<Array<Number> >;
        for (var i = 0; i < items.size(); i++) {
            var it = items[i], d = dc.getTextDimensions(it[0] as String, it[1] as Graphics.FontDefinition), x = it[2] as Number, y = it[3] as Number;
            if (it[4] == Graphics.TEXT_JUSTIFY_CENTER) { x -= d[0] / 2; } else if (it[4] == Graphics.TEXT_JUSTIFY_RIGHT) { x -= d[0]; }
            var half = ClickerView.half(it[1] as Graphics.FontDefinition), b = [x, y - half, x + d[0], y + half];
            var bad = b[0] < 0 || b[2] > w || b[1] < 0 || b[3] > h;
            if (set.screenShape == System.SCREEN_SHAPE_ROUND) {
                for (var q = 0; q < 4; q++) { var ex = b[q % 2 * 2] - w / 2, ey = b[q / 2 * 2 + 1] - h / 2; bad = bad || ex * ex + ey * ey > w * w / 4; }
            }
            if (sub != null && i > 0) { bad = bad || (b[2] > sub[0] - sub[2] * 4 / 3 && b[1] < sub[1] + sub[2] * 4 / 3); }
            for (var o = 0; o < boxes.size(); o++) { var p = boxes[o]; bad = bad || (b[0] < p[2] && p[0] < b[2] && b[1] < p[3] && p[1] < b[3]); }
            boxes.add(b);
            if (bad) { good = false; log.error((it[0] as String) + " " + b.toString() + " / " + boxes.toString()); }
        }
    }
    return good;
}
