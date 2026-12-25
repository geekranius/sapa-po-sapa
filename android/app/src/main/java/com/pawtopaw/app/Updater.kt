package com.pawtopaw.app

import android.app.Notification
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/* Nadogradnja iz same aplikacije: pročita opis najnovijeg izdanja, preuzme APK s GitHuba, provjeri otisak i preda ga
   sustavu (PackageInstaller). Android sam odbija APK s drugim potpisom ili starijom verzijom.
   Preuzima se samo na dodir korisnika; sama se provjerava samo dostupna verzija. */
object Updater {
    enum class State { IDLE, CHECKING, LATEST, DOWNLOADING, INSTALLING, WALK, OFFLINE, FAILED, HANDED }

    @Volatile var state = State.IDLE; private set
    @Volatile var percent = 0; private set
    /* veza je zapela i čeka se novi pokušaj */
    @Volatile var waiting = false; private set
    /* zašto zadnja nadogradnja nije uspjela (kratko, za prijavu problema) */
    @Volatile var error = ""; private set
    /* sustavski prozor „Želite li ažurirati?” koji čeka da aplikacija bude na zaslonu */
    @Volatile var confirm: Intent? = null
    /* zaslon koji prikazuje stanje (samo dok je vidljiv); poziva se na glavnoj niti */
    var onChange: (() -> Unit)? = null
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var checking = false
    const val N_UPDATE = 20

    private fun set(s: State) { state = s; changed() }
    private fun changed() { main.post { onChange?.invoke() } }
    val busy get() = state == State.CHECKING || state == State.DOWNLOADING || state == State.INSTALLING

    fun installedName(c: Context): String = c.packageManager.getPackageInfo(c.packageName, 0).versionName ?: "?"
    private fun installedCode(c: Context) = PackageInfoCompat.getLongVersionCode(c.packageManager.getPackageInfo(c.packageName, 0))
    /* novija verzija za koju već znamo (pamti se, pa se vidi i bez interneta) */
    fun available(c: Context): UpdateInfo? = UpdateInfo.parse(Store.update(c))?.takeIf { it.newerThan(installedCode(c)) }
    fun apkUrl(c: Context) = c.getString(R.string.update_base) + "/PawToPaw.apk"

    /* izdanje je zamijenjeno manjim usred preuzimanja */
    private class Changed : RuntimeException()
    /* from > 0: nastavak od tog bajta */
    private fun open(url: String, from: Long = 0): HttpURLConnection {
        val u = URL(url).openConnection() as HttpURLConnection
        u.connectTimeout = 15_000; u.readTimeout = 30_000; u.useCaches = false
        if (from > 0) u.setRequestProperty("Range", "bytes=$from-")
        u.setRequestProperty("Accept-Encoding", "identity")
        val code = u.responseCode
        if (code == 416) { u.disconnect(); throw Changed() }
        if (code != 200 && !(from > 0 && code == 206)) { u.disconnect(); throw java.io.IOException("HTTP $code") }
        if (from > 0 && code == 200) {   // poslužitelj ne zna nastaviti: preskoči ono što već imamo
            var left = from; val skip = ByteArray(64 * 1024)
            while (left > 0) { val n = u.inputStream.read(skip, 0, minOf(left, skip.size.toLong()).toInt()); if (n < 0) throw java.io.IOException("kraj"); left -= n }
        }
        return u
    }
    private fun fetch(c: Context): UpdateInfo {
        val u = open(c.getString(R.string.update_base) + "/version.properties")
        val info = try { UpdateInfo.parse(u.inputStream.bufferedReader().use { it.readText() }) } finally { u.disconnect() }
        checkNotNull(info) { "version.properties" }
        Store.setUpdate(c, info.text()); Store.setUpdateAt(c, System.currentTimeMillis())
        return info
    }

    /* tiha provjera: na otvaranju aplikacije najviše jednom na sat, iz usluge u pozadini jednom dnevno (uz obavijest) */
    fun auto(c: Context, background: Boolean) {
        val app = c.applicationContext; val now = System.currentTimeMillis(); val at = Store.updateAt(app)
        if (busy || checking || at <= now && now - at < (if (background) 24 else 1) * 3600_000L) return
        checking = true
        Thread {
            try { fetch(app); if (background) notifyNew(app) else changed() }
            catch (e: Exception) { android.util.Log.w("update", e); if (background) Store.setUpdateAt(app, now - 21 * 3600_000L) }   // bez mreže: ponovno za 3 h
            finally { checking = false }
        }.start()
    }
    /* na dodir „Provjeri ima li nove verzije” */
    fun check(c: Context) {
        if (busy) return
        val app = c.applicationContext; set(State.CHECKING)
        Thread {
            try { fetch(app); set(if (available(app) != null) State.IDLE else State.LATEST) }
            catch (e: Exception) { android.util.Log.w("update", e); set(State.OFFLINE) }
        }.start()
    }

    fun install(c: Context) {
        if (busy) return
        if (WalkService.recording) { set(State.WALK); return }   // nadogradnja gasi aplikaciju, a s njom i snimanje
        val app = c.applicationContext; percent = 0; waiting = false; error = ""; set(State.DOWNLOADING)
        Thread {
            try { if (!run(app)) { percent = 0; changed(); check(run(app)) { "SHA-256" } } }   // izdanje se promijenilo usred preuzimanja: još jednom od početka
            catch (e: Exception) { android.util.Log.w("update", e); fail(e.message ?: e.javaClass.simpleName) }
        }.start()
    }

    private fun fail(why: String) { waiting = false; error = why.take(80); set(State.FAILED) }
    private fun pause(ms: Long) { waiting = true; changed(); Thread.sleep(ms) }
    private fun resumed() { if (waiting) { waiting = false; changed() } }

    /* false = preuzeta datoteka ne odgovara opisu izdanja */
    private fun run(c: Context): Boolean {
        val info = retrying(wait = this::pause) { fetch(c) }; resumed()
        if (available(c) == null) { set(State.LATEST); return true }
        val apk = File(c.cacheDir, "update/PawToPaw.apk")
        if (!sameFile(apk, info) && !download(c, info, apk)) return false   // već preuzeto i ispravno: ne preuzima se ponovno
        waiting = false
        if (WalkService.recording) { set(State.WALK); return true }   // šetnja je počela tijekom preuzimanja
        Store.setUpdating(c, true); set(State.INSTALLING)
        if (xiaomi || Store.viaSystem(c)) handToSystem(c) else commit(c, info, apk)
        return true
    }

    private fun sameFile(f: File, info: UpdateInfo) = f.length() == info.size &&
        ApkCopy(info, object : java.io.OutputStream() { override fun write(b: Int) {}; override fun write(b: ByteArray, o: Int, n: Int) {} }) {}.let { x -> f.inputStream().use { x.feed(it) }; x.matches() }

    private fun download(c: Context, info: UpdateInfo, to: File): Boolean {
        to.parentFile!!.mkdirs()
        val ok = try {
            to.outputStream().use { out ->
                val copy = ApkCopy(info, out) { p -> percent = p; waiting = false; changed() }
                /* prekid (slab signal, zaslon, prelazak s Wi-Fija) nastavlja preuzimanje od mjesta na kojem je stalo */
                retrying({ copy.sum }, this::pause) {
                    val u = open(apkUrl(c), copy.sum)
                    try { u.inputStream.use { copy.feed(it) } } finally { u.disconnect() }
                    if (!copy.full) throw java.io.IOException("${copy.sum}/${info.size}")
                }
                copy.matches()
            }
        } catch (_: Changed) { false }
        if (!ok) to.delete()
        return ok
    }

    /* uobičajeni put: sesija instalacije, na Androidu 12+ bez dodatne potvrde */
    private fun commit(c: Context, info: UpdateInfo, apk: File) {
        val pi = c.packageManager.packageInstaller
        pi.mySessions.forEach { try { pi.abandonSession(it.sessionId) } catch (_: Exception) {} }   // ostaci prekinutih pokušaja
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(c.packageName); setSize(info.size)
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = pi.createSession(params); var done = false
        try {
            pi.openSession(id).use { s ->
                s.openWrite("PawToPaw.apk", 0, info.size).use { out -> apk.inputStream().use { it.copyTo(out) }; s.fsync(out) }
                /* sustav u namjeru upisuje rezultat, zato mora biti promjenjiva; cilj je izričito naš prijamnik */
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                s.commit(PendingIntent.getBroadcast(c, 20, Intent(c, UpdateReceiver::class.java), flags).intentSender); done = true
            }
        } finally { if (!done) try { pi.abandonSession(id) } catch (_: Exception) {} }
    }

    /* Xiaomi (MIUI, HyperOS) sesije drugih aplikacija zna odbiti ili prekinuti („Permission denied”), pa ondje provjerenu
       datoteku otvaramo u sustavskom programu za instalaciju, kao iz upravitelja datoteka. Isto vrijedi za svaki mobitel
       na kojem sesija jednom ne uspije. */
    private val xiaomi = listOf(Build.MANUFACTURER, Build.BRAND).any { b -> listOf("xiaomi", "redmi", "poco", "blackshark").any { it.equals(b, true) } }
    private fun handToSystem(c: Context) {
        val uri = FileProvider.getUriForFile(c, c.packageName + ".update", File(c.cacheDir, "update/PawToPaw.apk"))
        /* vlastiti zadatak: prozor za instalaciju ne smije nestati kad sustav ugasi našu aplikaciju */
        confirm = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        set(State.HANDED)
    }

    fun result(status: Int, i: Intent, c: Context) {
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                @Suppress("DEPRECATION") val ask = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                confirm = ask; if (ask == null) fail("potvrda") else set(State.IDLE)
            }
            PackageInstaller.STATUS_SUCCESS -> set(State.LATEST)
            else -> {
                val msg = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE).orEmpty()
                android.util.Log.w("update", "status $status $msg")
                confirm = null; Store.setViaSystem(c, true)   // sljedeći pokušaj ide preko sustavskog programa
                when {
                    status == PackageInstaller.STATUS_FAILURE_ABORTED && !msg.contains("denied", true) -> { Store.setUpdating(c, false); set(State.IDLE) }   // korisnik je odustao
                    status == PackageInstaller.STATUS_FAILURE_STORAGE -> { Store.setUpdating(c, false); fail("Android $status $msg") }
                    else -> try { handToSystem(c) } catch (e: Exception) { Store.setUpdating(c, false); fail("Android $status $msg") }
                }
            }
        }
    }

    private fun note(c: Context, title: String, text: String) {
        WalkService.channels(c)
        WalkService.nm(c).notify(N_UPDATE, Notification.Builder(c, WalkService.CH_UPDATE).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(title).setContentText(text).setContentIntent(WalkService.open(c)).setAutoCancel(true).build())
    }
    private fun notifyNew(c: Context) {
        val i = available(c) ?: return; if (Store.updateTold(c) >= i.code) return   // jedna obavijest po verziji
        Store.setUpdateTold(c, i.code); note(c, c.getString(R.string.upd_new, i.name), c.getString(R.string.upd_tap))
    }
    /* nova verzija je instalirana (aplikaciju je pritom sustav zatvorio) */
    fun replaced(c: Context) {
        WalkService.nm(c).cancel(N_UPDATE); File(c.cacheDir, "update").deleteRecursively()
        if (Store.updating(c)) { Store.setUpdating(c, false); note(c, c.getString(R.string.upd_done, installedName(c)), c.getString(R.string.upd_done_text)) }
    }
}

/* odgovor sustava na instalaciju; nije dostupan drugim aplikacijama */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = Updater.result(i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE), i, c)
}
