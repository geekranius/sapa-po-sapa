package com.pawtopaw.app

import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.io.StringReader
import java.security.MessageDigest
import java.util.Properties

/* Opis najnovijeg APK-a: datoteka version.properties uz izdanje android-latest (piše je android/version-file.sh u CI-ju). */
data class UpdateInfo(val code: Long, val name: String, val size: Long, val sha256: String) {
    fun newerThan(installed: Long) = code > installed
    fun megabytes() = maxOf(1L, Math.round(size / 1e6))
    fun text() = "code=$code\nname=$name\nsize=$size\nsha256=$sha256\n"

    companion object {
        private const val MAX = 300_000_000L
        /* neispravan ili nepotpun opis = kao da ga nema */
        fun parse(s: String): UpdateInfo? {
            val p = Properties(); try { p.load(StringReader(s)) } catch (_: IllegalArgumentException) { return null }
            val code = p.getProperty("code")?.trim()?.toLongOrNull() ?: return null
            val size = p.getProperty("size")?.trim()?.toLongOrNull() ?: return null
            val name = p.getProperty("name")?.trim().orEmpty(); val sha = p.getProperty("sha256")?.trim()?.lowercase().orEmpty()
            if (code <= 0 || size !in 1..MAX || !name.matches(Regex("[0-9A-Za-z.\\-]{1,30}")) || !sha.matches(Regex("[0-9a-f]{64}"))) return null
            return UpdateInfo(code, name, size, sha)
        }
    }
}

/* Prepisuje preuzeti APK i usput računa otisak. Kad veza pukne, feed baci IOException, a sljedeći feed nastavlja od [sum]. */
class ApkCopy(private val info: UpdateInfo, private val to: OutputStream, private val progress: (Int) -> Unit) {
    private val md = MessageDigest.getInstance("SHA-256"); private val buf = ByteArray(64 * 1024); private var last = -1
    var sum = 0L; private set
    val full get() = sum >= info.size

    /* from počinje od bajta sum; vraća se na kraju toka ili čim ima više podataka nego što opis kaže */
    fun feed(from: InputStream) {
        while (sum <= info.size) {
            val n = from.read(buf); if (n < 0) return
            md.update(buf, 0, n); to.write(buf, 0, n); sum += n
            val pct = minOf(100, (sum * 100 / info.size).toInt()); if (pct != last) { last = pct; progress(pct) }
        }
    }
    /* je li preuzeto točno ono iz opisa izdanja (poziva se jednom, na kraju) */
    fun matches() = sum == info.size && md.digest().joinToString("") { "%02x".format(it) } == info.sha256
}

/* Ponavlja posao kad veza zapne: čeka 1, 2, 4, 8 pa 15 s. Kad je u međuvremenu bilo napretka, brojanje kreće ispočetka. */
fun <T> retrying(progress: () -> Long = { 0L }, wait: (Long) -> Unit, job: () -> T): T {
    val pauses = longArrayOf(1, 2, 4, 8, 15); var i = 0; var at = progress()
    while (true) {
        try { return job() } catch (e: IOException) {
            val now = progress(); if (now > at) { at = now; i = 0 }
            if (i >= pauses.size) throw e
            wait(pauses[i++] * 1000)
        }
    }
}
