package com.pawtopaw.app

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

/* prepisuje preuzeti APK i usput provjerava veličinu i otisak; false = datoteka nije ona iz opisa */
fun copyChecked(from: InputStream, to: OutputStream, info: UpdateInfo, progress: (Int) -> Unit): Boolean {
    val md = MessageDigest.getInstance("SHA-256"); val buf = ByteArray(64 * 1024); var sum = 0L; var last = -1
    while (true) {
        val n = from.read(buf); if (n < 0) break
        sum += n; if (sum > info.size) return false
        md.update(buf, 0, n); to.write(buf, 0, n)
        val pct = (sum * 100 / info.size).toInt(); if (pct != last) { last = pct; progress(pct) }
    }
    return sum == info.size && md.digest().joinToString("") { "%02x".format(it) } == info.sha256
}
