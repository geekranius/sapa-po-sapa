package com.pawtopaw.app

import org.junit.Assert.*
import org.junit.Test
import java.security.MessageDigest

/* Instalacija na Garmin sat kabelom: prava datoteka za pravi sat, a sat se ne dira dok nešto nije u redu. */
class GarminTest {
    private val prg = ByteArray(5000) { it.toByte() }
    private val sha = MessageDigest.getInstance("SHA-256").digest(prg).joinToString("") { "%02x".format(it) }
    private val release = GarminRelease.parse("app=3\ntest1.sha256=$sha\ntest1.parts=006-B9901-00,006-B9902-00\ntest2.sha256=00\ntest2.parts=006-B9903-00\n")!!
    private fun xml(part: String) = "<Device><Model><PartNumber>$part</PartNumber><SoftwareVersion>1</SoftwareVersion><Description>Test Watch</Description></Model><Id>1</Id><PartNumber>006-B0001-00</PartNumber></Device>"
    private class Fake(val xml: String?, vararg old: String) : WatchFiles {
        val files = old.associateWith { ByteArray(1) }.toMutableMap()
        override fun read(name: String) = if (name == "GarminDevice.xml") xml?.toByteArray() else null
        override fun apps() = files.keys.toList()
        override fun deleteApp(name: String) { files.remove(name) }
        override fun writeApp(name: String, data: ByteArray) { files[name] = data }
        override fun close() {}
    }
    private fun error(f: Fake): Int { val before = f.files.keys.toSet(); val e = assertThrows(CableError::class.java) { GarminInstall.run(f, release) { prg } }; assertEquals(before, f.files.keys.toSet()); return e.text }

    @Test fun replacesOnlyOurApp() {
        val f = Fake(xml("006-B9902-10"), "PawKliker-instinct2.prg", "PAWKLIKER.PRG", "Other.prg"); var asked = ""
        assertEquals("Test Watch", GarminInstall.run(f, release) { asked = it; prg })
        assertEquals("PawKliker-test1.prg", asked); assertEquals(setOf("Other.prg", "PawKliker.prg"), f.files.keys); assertArrayEquals(prg, f.files["PawKliker.prg"])
    }
    @Test fun leavesTheWatchAloneWhenUnsure() {
        assertEquals(R.string.gar_unsupported, error(Fake(xml("006-B1234-00"), "PawKliker.prg")))
        assertEquals(R.string.gar_offline, error(Fake(xml("006-B9903-00"), "PawKliker.prg")))   // otisak ne odgovara
        assertEquals(R.string.gar_unreadable, error(Fake(null, "PawKliker.prg"))); assertEquals(R.string.gar_unreadable, error(Fake("<Device/>")))
    }
    @Test fun badReleaseFile() { for (s in listOf("", "app=x", "app=3", "Not Found")) assertNull(GarminRelease.parse(s)) }
}
