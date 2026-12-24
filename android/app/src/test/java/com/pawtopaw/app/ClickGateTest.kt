package com.pawtopaw.app

import org.junit.Assert.*
import org.junit.Test

/* Tipka za glasnoću kao kliker: jedan pritisak je jedan klik, držanje ne klika dalje. */
class ClickGateTest {
    @Test fun eachPressClicksOnce() {
        val g = ClickGate(); var t = 1000L; var n = 0
        repeat(5) { if (g.press(1, t)) n++; g.press(0, t + 60); t += 200 }
        assertEquals(5, n)
    }
    @Test fun holdingClicksOnlyOnce() {
        val g = ClickGate(); g.press(1, 0); g.press(0, 50)
        assertTrue(g.press(-1, 1000))
        for (k in 1..20) assertFalse(g.press(-1, 1000L + 400 + k * 50))
        g.press(0, 2500); assertTrue(g.press(-1, 2550))
    }
    @Test fun worksWithoutReleaseEvents() {
        val g = ClickGate()
        assertTrue(g.press(1, 1000)); assertFalse(g.press(1, 1050)); assertFalse(g.press(1, 1100)); assertTrue(g.press(1, 1300))
    }
    @Test fun otherButtonIsAlwaysNewPress() {
        val g = ClickGate(); g.press(1, 0); g.press(0, 40); assertTrue(g.press(1, 500)); assertTrue(g.press(-1, 530)); assertFalse(g.press(-1, 580))
    }
    @Test fun missedReleaseDoesNotBlock() {
        val g = ClickGate(); g.press(1, 0); g.press(0, 50); assertTrue(g.press(1, 500)); assertTrue(g.press(1, 2000))
    }
    @Test fun oneClickerEveryButtonClicks() { for (k in ClickKeys.DEFAULTS.keys) assertEquals("yes", ClickKeys.kind(false, "off", k)) }
    @Test fun twoClickersUseChosenButton() {
        assertEquals("yes", ClickKeys.kind(true, null, "up")); assertEquals("no", ClickKeys.kind(true, null, "down"))
        assertEquals("no", ClickKeys.kind(true, "no", "up")); assertEquals("off", ClickKeys.kind(true, "off", "down")); assertEquals("no", ClickKeys.kind(true, "?", "prev"))
    }
}
