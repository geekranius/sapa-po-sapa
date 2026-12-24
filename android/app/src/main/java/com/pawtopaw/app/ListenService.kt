package com.pawtopaw.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.content.ContextCompat
import org.json.JSONObject

/* Slušanje pucnjave (uključuje korisnik, vidljiva obavijest cijelo vrijeme, najviše 4 sata).
   Zvuk se obrađuje u memoriji i ne sprema se ni ne šalje. Pamti se samo: kada, koliko puta, koliko glasno i u kojem
   području (oko 1 km). Ništa se ne prijavljuje samo: obavijest otvara pripremljenu prijavu koju korisnik potvrdi. */
class ListenService : Service(), LocationListener {
    private val h = Handler(Looper.getMainLooper())
    @Volatile private var running = false
    private var worker: Thread? = null
    private var lock: PowerManager.WakeLock? = null
    @Volatile private var here: Location? = null
    private val log = BangLog { "bang-" + java.lang.Long.toString(System.currentTimeMillis(), 36) + "-" + (Math.random() * 1e6).toInt() }
    private val limit = Runnable { finish() }

    override fun onBind(i: Intent?): IBinder? = null
    override fun onCreate() { super.onCreate(); WalkService.channels(this) }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == A_STOP) { if (running) finish() else stopSelf(); return START_NOT_STICKY }
        if (running) return START_NOT_STICKY
        byWalk = i?.action == A_WALK
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                var t = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                if (has(this, Manifest.permission.ACCESS_COARSE_LOCATION)) t = t or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
                startForeground(N_LISTEN, note(), t)
            } else startForeground(N_LISTEN, note())
        } catch (e: Exception) {
            /* sustav ne dopušta mikrofon dok aplikacija nije otvorena: ponudi uključivanje dodirom */
            offer(this); stopSelf(); return START_NOT_STICKY
        }
        running = true; active = true
        lock = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "paw:listen").apply { acquire(MAX) }
        location()
        worker = Thread({ listen() }, "bang").also { it.start() }
        h.postDelayed(limit, MAX)
        return START_NOT_STICKY
    }

    @SuppressLint("MissingPermission")
    private fun location() {
        val lm = getSystemService(LOCATION_SERVICE) as LocationManager
        for (p in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) try {
            lm.getLastKnownLocation(p)?.let { if (System.currentTimeMillis() - it.time < 10 * 60_000 && it.time > (here?.time ?: 0L)) here = it }
            lm.requestLocationUpdates(p, 30_000L, 30f, this, Looper.getMainLooper())
        } catch (_: Exception) {}
    }
    override fun onLocationChanged(l: Location) { if (!l.hasAccuracy() || l.accuracy < 1500) here = l }
    @Deprecated("API < 29") override fun onStatusChanged(p: String?, s: Int, b: android.os.Bundle?) {}
    override fun onProviderEnabled(p: String) {}
    override fun onProviderDisabled(p: String) {}

    @SuppressLint("MissingPermission")
    private fun listen() {
        var rec: AudioRecord? = null; var model: BangModel? = null
        try {
            model = BangModel(this)
            val raw = (getSystemService(AUDIO_SERVICE) as AudioManager).getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED) == "true"
            val src = if (raw) MediaRecorder.AudioSource.UNPROCESSED else MediaRecorder.AudioSource.VOICE_RECOGNITION   // bez automatskog pojačanja
            val min = AudioRecord.getMinBufferSize(BangDetector.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
            rec = AudioRecord(src, BangDetector.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, 4 * BangDetector.RATE))
            check(rec.state == AudioRecord.STATE_INITIALIZED)
            rec.startRecording()
            val m = model
            val det = BangDetector { c -> if (m.isBang(c.window)) { val t = System.currentTimeMillis(); h.post { heard(t, c.db) } } }
            val buf = ShortArray(3200)
            /* Android 11–13 usluzi pokrenutoj iz pozadine daje potpunu tišinu umjesto greške: ponudi uključivanje dodirom */
            var silent = 0
            while (running) {
                val n = rec.read(buf, 0, buf.size); if (n < 0) error("mic $n")
                if ((0 until n).all { buf[it].toInt() == 0 }) { silent += n; if (silent > 10 * BangDetector.RATE) { h.post { if (running) { offer(this); finish() } }; break } } else silent = 0
                det.feed(buf, n)
            }
        } catch (e: Throwable) {
            android.util.Log.w("bang", e); h.post { if (running) { failed(); finish() } }
        } finally {
            try { rec?.stop() } catch (_: Exception) {}
            rec?.release(); model?.close()
        }
    }

    private fun heard(t: Long, db: Double) {
        if (!running) return
        val l = here; val e = log.add(t, db, l?.latitude ?: Double.NaN, l?.longitude ?: Double.NaN) ?: return
        WalkService.nm(this).notify(N_LISTEN, note())
        if (e.worthTelling) { Store.putBang(this, e.id, json(e)); tell(e) }
    }

    private fun json(e: Episode): JSONObject = JSONObject().put("v", 1).put("id", e.id).put("start", e.start).put("end", e.end).put("n", e.n).put("near", e.near).apply {
        if (!e.lat.isNaN()) { put("lat", coarse(e.lat)); put("lon", coarse(e.lon)) }
    }

    /* prvi put sa zvukom, poslije se ista obavijest samo tiho dopunjuje */
    private fun tell(e: Episode) {
        val n = Notification.Builder(this, WalkService.CH_BANG).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(if (e.near > 0) R.string.bang_near else R.string.bang_far))
            .setContentText(getString(R.string.bang_count, e.n) + " " + getString(R.string.bang_tap))
            .setContentIntent(HandoffActivity.bangs(this)).setAutoCancel(true).setOnlyAlertOnce(e.told).build()
        WalkService.nm(this).notify(N_HEARD, n); e.told = true
    }

    private fun note(): Notification {
        val stop = PendingIntent.getService(this, 6, Intent(this, ListenService::class.java).setAction(A_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Builder(this, WalkService.CH_REC).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(R.string.listening)).setContentText(getString(R.string.listening_text, log.episodes.sumOf { it.n }))
            .setContentIntent(WalkService.open(this)).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(Notification.Action.Builder(null, getString(R.string.listen_stop), stop).build()).build()
    }

    private fun failed() = WalkService.nm(this).notify(N_HEARD, Notification.Builder(this, WalkService.CH_REC).setSmallIcon(R.drawable.ic_paw)
        .setContentTitle(getString(R.string.listen_failed)).setContentText(getString(R.string.listen_failed_text)).setContentIntent(WalkService.open(this)).setAutoCancel(true).build())

    private fun finish() { cleanup(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
    private fun cleanup() {
        running = false; active = false; h.removeCallbacks(limit)
        try { (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(this) } catch (_: Exception) {}
        try { if (lock?.isHeld == true) lock?.release() } catch (_: Exception) {}
        lock = null
    }
    override fun onDestroy() { cleanup(); super.onDestroy() }

    companion object {
        const val A_STOP = "com.pawtopaw.app.LISTEN_STOP"; const val A_WALK = "com.pawtopaw.app.LISTEN_WALK"
        const val N_LISTEN = 5; const val N_HEARD = 6; const val N_OFFER = 7
        const val MAX = 4 * 3600_000L
        @Volatile var active = false; private set
        @Volatile private var byWalk = false
        private fun has(c: Context, p: String) = ContextCompat.checkSelfPermission(c, p) == PackageManager.PERMISSION_GRANTED
        fun micOk(c: Context) = has(c, Manifest.permission.RECORD_AUDIO)
        private fun intent(c: Context) = Intent(c, ListenService::class.java)
        fun start(c: Context) = ContextCompat.startForegroundService(c, intent(c))
        fun stop(c: Context) { if (active) c.startService(intent(c).setAction(A_STOP)) }
        /* uz šetnju, ako je korisnik to uključio; startService (ne startForegroundService) jer sustav mikrofon smije i odbiti */
        fun startWithWalk(c: Context) {
            if (!Store.listen(c) || active || !micOk(c)) return
            try { c.startService(intent(c).setAction(A_WALK)) } catch (_: Exception) { offer(c) }
        }
        fun walkEnded(c: Context) { if (active && byWalk) stop(c) }
        private fun offer(c: Context) {
            val go = PendingIntent.getForegroundService(c, 7, intent(c).setAction(A_WALK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            WalkService.nm(c).notify(N_OFFER, Notification.Builder(c, WalkService.CH_ASK).setSmallIcon(R.drawable.ic_paw)
                .setContentTitle(c.getString(R.string.listen_offer)).setContentText(c.getString(R.string.listen_offer_text)).setContentIntent(go).setAutoCancel(true).build())
        }
    }
}
