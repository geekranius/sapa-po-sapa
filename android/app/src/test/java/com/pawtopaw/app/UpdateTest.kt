package com.pawtopaw.app

import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.security.MessageDigest

/* Nadogradnja: opis izdanja i provjera preuzete datoteke. Cijeli put na emulatoru: android/update-test.py. */
class UpdateTest {
    private val data = ByteArray(200_000) { (it % 251).toByte() }
    private val sha = MessageDigest.getInstance("SHA-256").digest(data).joinToString("") { "%02x".format(it) }
    private val info = UpdateInfo(112, "0.3.12", data.size.toLong(), sha)

    @Test fun readsReleaseDescription() { assertEquals(info, UpdateInfo.parse("code=112\nname=0.3.12\nsize=${data.size}\nsha256=$sha\n")); assertEquals(info, UpdateInfo.parse(info.text())) }
    @Test fun rejectsBrokenDescription() {
        for (s in listOf("", "<html>Not Found</html>", "code=112", info.text().replace(sha, "abc"), info.text().replace("code=112", "code=x"), info.text().replace("size=", "size=-"), "\\u00zz")) assertNull(s, UpdateInfo.parse(s))
    }
    @Test fun offersOnlyNewer() { assertTrue(info.newerThan(111)); assertFalse(info.newerThan(112)); assertFalse(info.newerThan(113)) }

    private fun copy(b: ByteArray): Boolean { val o = ByteArrayOutputStream(); val c = ApkCopy(info, o) {}; c.feed(ByteArrayInputStream(b)); val ok = c.matches(); if (ok) assertArrayEquals(b, o.toByteArray()); return ok }
    @Test fun acceptsOnlyExactFile() {
        assertTrue(copy(data)); assertFalse(copy(data.copyOf(data.size - 1))); assertFalse(copy(data + 1)); assertFalse(copy(data.clone().also { it[500] = 99 }))
    }
    @Test fun progressEndsAt100() { val p = mutableListOf<Int>(); ApkCopy(info, ByteArrayOutputStream()) { p.add(it) }.feed(ByteArrayInputStream(data)); assertEquals(100, p.last()); assertEquals(p.sorted().distinct(), p) }

    /* veza puca svakih 60 kB, a ipak stigne cijela, ispravna datoteka */
    @Test fun resumesAfterBreaks() {
        val o = ByteArrayOutputStream(); val c = ApkCopy(info, o) {}; val waits = mutableListOf<Long>()
        retrying({ c.sum }, { waits.add(it) }) {
            c.feed(ByteArrayInputStream(data, c.sum.toInt(), 60_000)); if (!c.full) throw IOException("prekid")
        }
        assertTrue(c.matches()); assertArrayEquals(data, o.toByteArray()); assertEquals(listOf(1000L, 1000L, 1000L), waits)
    }
    @Test fun givesUpWithoutProgress() {
        val waits = mutableListOf<Long>(); var n = 0
        try { retrying(wait = { waits.add(it) }) { n++; throw IOException("nema mreže") }; fail() } catch (e: IOException) { assertEquals("nema mreže", e.message) }
        assertEquals(6, n); assertEquals(30_000L, waits.sum())
    }
}
