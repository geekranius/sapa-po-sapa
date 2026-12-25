package com.pawtopaw.app

import org.junit.Assert.*
import org.junit.Test
import java.net.HttpURLConnection
import java.net.Socket
import java.net.URL

/* Klik s Garmin sata: pravovremen klikne jednom, zakašnjeli i ponovljeni ne klikaju. */
class WatchTest {
    @Test fun steadyDelayClicks() {
        val g = WatchGate(); assertTrue(g.fresh("a", 1, 1000, 901_000))
        assertTrue(g.fresh("a", 2, 5000, 905_300)); assertTrue(g.fresh("a", 3, 9000, 909_000 + WatchGate.MAX_LATE))
    }
    @Test fun lateMessageDoesNotClick() {
        val g = WatchGate(); g.fresh("a", 1, 1000, 901_000)
        assertFalse(g.fresh("a", 2, 5000, 905_010 + WatchGate.MAX_LATE)); assertTrue(g.fresh("a", 3, 20_000, 920_100))
    }
    @Test fun slowFirstMessageIsNotTheYardstick() {
        val g = WatchGate(); g.fresh("a", 1, 1000, 906_000); assertTrue(g.fresh("a", 2, 9000, 909_200)); assertFalse(g.fresh("a", 3, 12_000, 915_000))
    }
    /* satovi se razilaze i do 100 ms na 1000 s: nakon dana otvorene aplikacije klik i dalje vrijedi, a zakašnjeli ne */
    @Test fun clockDriftOverDays() {
        val g = WatchGate(); var n = 0L; var t = 0L
        repeat(48) { t += 1_800_000; assertTrue(g.fresh("a", ++n, t, 5_000_000 + t + t / 10_000)) }
        assertFalse(g.fresh("a", ++n, t + 10_000, 5_000_000 + t + t / 10_000 + 10_000 + 2000))
    }
    @Test fun repeatedMessageClicksOnce() {
        val g = WatchGate(); assertTrue(g.fresh("a", 1, 1000, 2000)); assertFalse(g.fresh("a", 1, 1000, 2010))
    }
    @Test fun restartedWatchStartsOver() {
        val g = WatchGate(); g.fresh("a", 9, 900_000, 1_000_000); assertTrue(g.fresh("b", 1, 500, 1_100_000))
    }

    private val got = java.util.Collections.synchronizedList(ArrayList<String>())
    private fun server() = WatchServer(0) { k, s, n, t -> got.add("$k $s $n $t"); if (k == "no") "nooff" else "ok" }
    private fun get(url: String): Pair<Int, String> {
        val c = URL(url).openConnection() as HttpURLConnection
        return c.responseCode to (if (c.responseCode == 200) c.inputStream else c.errorStream).bufferedReader().readText()
    }
    @Test fun answersTheWatch() {
        val w = server(); val u = "http://127.0.0.1:${w.port}/clicker"
        assertEquals(200 to "{\"r\":\"ok\"}", get("$u?k=yes&s=17&n=2&t=-345")); assertEquals(200 to "{\"r\":\"nooff\"}", get("$u?t=5&n=3&s=17&k=no"))
        assertEquals(listOf("yes 17 2 -345", "no 17 3 5"), got.toList())
        for (bad in listOf("$u?k=boom&s=1&n=1&t=1", "$u?k=yes&s=1&n=x&t=1", "$u?k=yes", "http://127.0.0.1:${w.port}/")) assertEquals(404, get(bad).first)
        assertEquals(2, got.size); w.close()
    }
    @Test fun webPageCannotClick() {
        val w = server()
        for (h in listOf("Origin: https://example.com", "Sec-Fetch-Mode: no-cors")) Socket("127.0.0.1", w.port).use {
            it.getOutputStream().write("GET /clicker?k=yes&s=1&n=1&t=1 HTTP/1.1\r\nHost: x\r\n$h\r\n\r\n".toByteArray())
            assertTrue(it.getInputStream().bufferedReader().readLine().contains("404"))
        }
        assertTrue(got.isEmpty()); w.close()
    }
}
