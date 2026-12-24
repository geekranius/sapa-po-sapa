package com.pawtopaw.app

import org.junit.Assert.*
import org.junit.Test
import java.util.Random
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/* Slušanje pucnjave bez mobitela: umjetni zvukovi, epizode, udaljenost i smjer. */
class BangTest {
    private val r = Random(7)
    /* šum razine a (0–32767), trajanje u sekundama */
    private fun noise(sec: Double, a: Double) = DoubleArray((sec * 16000).toInt()) { r.nextGaussian() * a }
    private fun DoubleArray.bang(atSec: Double, a: Double) = also { for (i in 0 until 6000) { val k = (atSec * 16000).toInt() + i; if (k < size) it[k] += r.nextGaussian() * a * exp(-i / 900.0) } }
    private fun run(x: DoubleArray): List<Candidate> {
        val l = ArrayList<Candidate>(); val d = BangDetector { l.add(it) }
        val s = ShortArray(x.size) { x[it].toInt().coerceIn(-32768, 32767).toShort() }
        var i = 0; while (i < s.size) { val n = minOf(777, s.size - i); d.feed(s.copyOfRange(i, i + n), n); i += n }
        return l
    }

    @Test fun findsBangsAndTime() {
        val l = run(noise(8.0, 60.0).bang(3.0, 9000.0).bang(5.5, 1500.0))
        assertEquals(2, l.size)
        assertTrue(Math.abs(l[0].atMs - 3000) <= 20 && Math.abs(l[1].atMs - 5500) <= 20)
        assertTrue(l[0].db > l[1].db && l[0].snr > 30)
        assertEquals(BangDetector.WINDOW, l[0].window.size)
        /* pucanj je 0,3 s od početka isječka */
        val w = l[0].window; val k = w.indices.first { Math.abs(w[it]) > 0.05f }
        assertTrue("početak na $k", k in 4600..5000)
    }
    @Test fun ignoresSteadyAndSlowSounds() {
        assertEquals(0, run(noise(6.0, 800.0)).size)
        val swell = DoubleArray(16000 * 6) { val t = it / 16000.0; sin(2 * PI * 300 * t) * 6000 * sin(PI * t / 6) + r.nextGaussian() * 40 }   // auto koji prolazi
        assertEquals(0, run(swell).size)
    }
    @Test fun normalizeKeepsLoudAndLiftsQuiet() {
        assertEquals(0.5f, BangDetector.normalize(floatArrayOf(0.1f, -0.05f))[0], 1e-4f)
        assertEquals(0.9f, BangDetector.normalize(floatArrayOf(0.9f))[0], 1e-6f)
        assertEquals(0.03f, BangDetector.normalize(floatArrayOf(0.001f))[0], 1e-5f)
    }
    @Test fun modelDecision() {
        val s = FloatArray(521); assertFalse(bangScores(s))
        s[426] = 0.6f; assertTrue(bangScores(s))
        s[70] = 0.8f; assertFalse("lavež je jači", bangScores(s))
    }
    @Test fun episodes() {
        var n = 0; val log = BangLog { "e" + n++ }
        val a = log.add(1000, -45.0, 45.81, 15.97)!!
        assertFalse("jedan daleki prasak", a.worthTelling)
        assertNull("odjek", log.add(1100, -47.0, 45.81, 15.97))
        assertSame(a, log.add(60_000, -30.0, 45.811, 15.97)); assertTrue(a.worthTelling)
        assertEquals(2, a.n); assertEquals(1, a.near); assertEquals(45.811, a.lat, 1e-9)
        assertNotSame("nakon stanke", a, log.add(60_000 + 11 * 60_000, -45.0, 45.811, 15.97))
        assertEquals("druga četvrt", 3, run { log.add(60_000 + 12 * 60_000, -45.0, 45.83, 15.97); log.episodes.size })
        assertNotNull("bez lokacije", log.add(60_000 + 13 * 60_000, -45.0, Double.NaN, Double.NaN))
    }
    @Test fun distanceAndDirection() {
        assertEquals(1112.0, distance(45.80, 15.97, 45.81, 15.97), 2.0)
        assertEquals(0, compass(45.80, 15.97, 45.81, 15.97)); assertEquals(2, compass(45.80, 15.97, 45.80, 15.99))
        assertEquals(4, compass(45.80, 15.97, 45.79, 15.97)); assertEquals(7, compass(45.80, 15.97, 45.81, 15.956))
        assertEquals(45.8, tile(45.8), 1e-9); assertEquals(45.8, tile(45.8999), 1e-9); assertEquals(45.82, coarse(45.8178), 1e-9)
    }
    @Test fun nearestReport() {
        val now = 10_000_000L
        val l = listOf(Report("far", now, 45.85, 15.97, 65), Report("near", now - 60_000, 45.805, 15.97, 65), Report("old", now - 40 * 60_000, 45.801, 15.97, 65))
        assertEquals("near", nearestNew(l, 45.80, 15.97, 2000, emptySet(), now)!!.id)
        assertNull(nearestNew(l, 45.80, 15.97, 2000, setOf("near"), now))
        assertEquals("far", nearestNew(l, 45.80, 15.97, 10000, setOf("near"), now)!!.id)
    }
}
