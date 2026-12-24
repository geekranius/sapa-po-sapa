import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

/* Kliker na satu: START je DA, DOWN je NE. Klik svira mobitel (Suputnik) ili sam sat; nikad oba, jer pas uči jedan zvuk. */
class PawApp extends Application.AppBase {
    private var _clicker as Clicker;

    function initialize() {
        AppBase.initialize();
        _clicker = new Clicker();
    }
    function onStart(state as Dictionary?) as Void { _clicker.start(); }
    function onStop(state as Dictionary?) as Void { _clicker.stop(); }
    function getInitialView() {
        return [new ClickerView(_clicker), new ClickerDelegate(_clicker)];
    }
}
