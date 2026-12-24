import Toybox.Lang;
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
