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
import androidx.core.content.pm.PackageInfoCompat
import java.net.HttpURLConnection
import java.net.URL

/* Nadogradnja iz same aplikacije: pročita opis najnovijeg izdanja, preuzme APK s GitHuba, provjeri otisak i preda ga
   sustavu (PackageInstaller). Android sam odbija APK s drugim potpisom ili starijom verzijom.
   Preuzima se samo na dodir korisnika; sama se provjerava samo dostupna verzija. */
object Updater {
    enum class State { IDLE, CHECKING, LATEST, DOWNLOADING, INSTALLING, WALK, OFFLINE, FAILED }

    @Volatile var state = State.IDLE; private set
    @Volatile var percent = 0; private set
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

    private fun open(url: String): HttpURLConnection {
        val u = URL(url).openConnection() as HttpURLConnection
        u.connectTimeout = 15_000; u.readTimeout = 30_000; u.useCaches = false
        if (u.responseCode != 200) { val code = u.responseCode; u.disconnect(); throw java.io.IOException("HTTP $code") }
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
        val app = c.applicationContext; percent = 0; set(State.DOWNLOADING)
        Thread { try { run(app) } catch (e: Exception) { android.util.Log.w("update", e); set(State.FAILED) } }.start()
    }

    private fun run(c: Context) {
        val info = fetch(c)
        if (available(c) == null) { set(State.LATEST); return }
        val pi = c.packageManager.packageInstaller
        pi.mySessions.forEach { try { pi.abandonSession(it.sessionId) } catch (_: Exception) {} }   // ostaci prekinutih pokušaja
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(c.packageName); setSize(info.size)
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = pi.createSession(params); var done = false
        try {
            pi.openSession(id).use { s ->
                val u = open(apkUrl(c))
                try {
                    val ok = s.openWrite("PawToPaw.apk", 0, info.size).use { out ->
                        u.inputStream.use { copyChecked(it, out, info) { p -> percent = p; changed() } }.also { if (it) s.fsync(out) }
                    }
                    check(ok) { "APK ne odgovara opisu izdanja" }
                } finally { u.disconnect() }
                if (WalkService.recording) { set(State.WALK); return }   // šetnja je počela tijekom preuzimanja
                Store.setUpdating(c, true); set(State.INSTALLING)
                /* sustav u namjeru upisuje rezultat, zato mora biti promjenjiva; cilj je izričito naš prijamnik */
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                s.commit(PendingIntent.getBroadcast(c, 20, Intent(c, UpdateReceiver::class.java), flags).intentSender); done = true
            }
        } finally { if (!done) try { pi.abandonSession(id) } catch (_: Exception) {} }
    }

    fun result(status: Int, i: Intent, c: Context) {
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                @Suppress("DEPRECATION") val ask = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                confirm = ask; set(if (ask == null) State.FAILED else State.IDLE)
            }
            PackageInstaller.STATUS_SUCCESS -> set(State.LATEST)
            else -> {
                android.util.Log.w("update", "status $status " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE))
                Store.setUpdating(c, false); confirm = null; set(if (status == PackageInstaller.STATUS_FAILURE_ABORTED) State.IDLE else State.FAILED)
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
        WalkService.nm(c).cancel(N_UPDATE)
        if (Store.updating(c)) { Store.setUpdating(c, false); note(c, c.getString(R.string.upd_done, installedName(c)), c.getString(R.string.upd_done_text)) }
    }
}

/* odgovor sustava na instalaciju; nije dostupan drugim aplikacijama */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = Updater.result(i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE), i, c)
}
