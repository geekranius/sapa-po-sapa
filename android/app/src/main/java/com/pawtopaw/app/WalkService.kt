package com.pawtopaw.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.content.ContextCompat

/* Usluga u pozadini.
   PRAĆENJE: sluša hardverski brojač koraka (vrlo mala potrošnja). Kad u zadnjih 5 min ima dovoljno koraka,
   a nisi na mjestu označenom „ne pitaj”, pošalje obavijest „U šetnji sa psom?”.
   SNIMANJE: nakon „Da” snima GPS trasu i korake od početka hodanja; kad 8 min nema koraka ili dodirneš „Završi”,
   šetnju spremi za predaju web aplikaciji. */
class WalkService : Service(), SensorEventListener, LocationListener {
    private val h = Handler(Looper.getMainLooper())
    private var sm: SensorManager? = null
    private var lm: LocationManager? = null
    private val samples = ArrayDeque<LongArray>()   // [vrijeme ms, ukupni broj koraka]
    private var burstStart = 0L
    private var lastStepAt = 0L
    private var walk: Walk? = null
    private var walkStepBase = -1L
    private var lastCount = -1L
    private var lastFix: Location? = null
    private val tick = object : Runnable { override fun run() { onTick(); h.postDelayed(this, 60_000) } }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate(); channels(this)
        sm = getSystemService(SENSOR_SERVICE) as SensorManager
        lm = getSystemService(LOCATION_SERVICE) as LocationManager
    }

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        foreground()   // pokrenuto preko startForegroundService: obavijest mora doći odmah
        when (i?.action) {
            A_YES -> { cancelAsk(this); startWalk(if (burstStart > 0) burstStart else System.currentTimeMillis()) }
            A_START -> startWalk(System.currentTimeMillis())
            A_STOP -> finishWalk(System.currentTimeMillis())
            else -> {}
        }
        if (walk == null && !Store.keep(this)) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); return START_NOT_STICKY }
        startSteps()
        h.removeCallbacks(tick); h.postDelayed(tick, 60_000)
        return START_STICKY
    }

    private fun foreground() {
        val rec = walk != null
        val n = if (rec) recNote() else Notification.Builder(this, CH_WATCH).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(R.string.watching)).setContentText(getString(R.string.watching_text))
            .setContentIntent(open(this)).setOngoing(true).build()
        var type = 0
        if (Build.VERSION.SDK_INT >= 29) {
            type = ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH
            if (rec && has(Manifest.permission.ACCESS_FINE_LOCATION)) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            if (Build.VERSION.SDK_INT < 34) type = if (rec) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
        }
        try {
            if (Build.VERSION.SDK_INT >= 29 && type != 0) startForeground(N_SVC, n, type) else startForeground(N_SVC, n)
        } catch (e: Exception) {
            /* npr. bez dopuštenja za lokaciju: nastavi bez GPS-a, samo s koracima */
            try { if (Build.VERSION.SDK_INT >= 34) startForeground(N_SVC, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH) else startForeground(N_SVC, n) } catch (_: Exception) { stopSelf() }
        }
    }

    private fun has(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    private fun startSteps() {
        if (!has(Manifest.permission.ACTIVITY_RECOGNITION) && Build.VERSION.SDK_INT >= 29) return
        val s = sm?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return
        sm?.unregisterListener(this)
        /* koraci stižu u paketima (do 60 s), pa procesor ne radi stalno */
        sm?.registerListener(this, s, SensorManager.SENSOR_DELAY_NORMAL, if (walk != null) 10_000_000 else 60_000_000)
    }

    override fun onSensorChanged(e: SensorEvent) {
        val now = System.currentTimeMillis()
        val count = e.values[0].toLong()
        if (lastCount >= 0 && count > lastCount) {
            lastStepAt = now
            if (burstStart == 0L || now - (samples.lastOrNull()?.get(0) ?: 0L) > 3 * 60_000) burstStart = now - 60_000
        }
        lastCount = count
        samples.addLast(longArrayOf(now, count))
        while (samples.size > 2 && now - samples.first()[0] > 6 * 60_000) samples.removeFirst()
        walk?.let { w -> if (walkStepBase < 0) walkStepBase = count; w.steps = (count - walkStepBase).toInt() + w.extraSteps }
        if (walk == null) maybeAsk(now) else foreground()
    }
    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    private fun stepsLast(ms: Long, now: Long): Long {
        val old = samples.firstOrNull { now - it[0] <= ms } ?: return 0
        return (samples.last()[1] - old[1]).coerceAtLeast(0)
    }

    private fun maybeAsk(now: Long) {
        if (!Store.auto(this) || now < Store.quietUntil(this)) return
        if (stepsLast(5 * 60_000, now) < 350 || now - burstStart < 5 * 60_000) return
        Store.setQuietUntil(this, now + 30 * 60_000)   // najviše jedno pitanje svakih 30 min
        withLocation { loc -> if (loc == null || quietPlace(loc) == null) ask(now) }
    }

    /* trenutna lokacija samo za provjeru mjesta (jedno očitanje mreže, bez stalnog GPS-a) */
    @SuppressLint("MissingPermission")
    private fun withLocation(cb: (Location?) -> Unit) {
        val last = lastLocation()
        if (last != null || Build.VERSION.SDK_INT < 30 || lm == null || !has(Manifest.permission.ACCESS_COARSE_LOCATION)) { cb(last); return }
        var done = false
        val fin = { l: Location? -> if (!done) { done = true; cb(l) } }
        try { lm!!.getCurrentLocation(LocationManager.NETWORK_PROVIDER, null, mainExecutor) { fin(it) } } catch (_: Exception) { fin(null) }
        h.postDelayed({ fin(null) }, 20_000)
    }

    private fun ask(now: Long) {
        val mins = ((now - burstStart) / 60_000).toInt()
        val yes = PendingIntent.getForegroundService(this, 1, Intent(this, WalkService::class.java).setAction(A_YES), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val no = PendingIntent.getBroadcast(this, 2, Intent(this, ActionReceiver::class.java).setAction(A_NO), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this, CH_ASK).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(R.string.ask_title)).setContentText(getString(R.string.ask_text, mins))
            .setContentIntent(yes).setAutoCancel(true)
            .addAction(Notification.Action.Builder(null, getString(R.string.yes), yes).build())
            .addAction(Notification.Action.Builder(null, getString(R.string.no), no).build())
            .build()
        nm(this).notify(N_ASK, n)
    }

    @SuppressLint("MissingPermission")
    private fun quietPlace(loc: Location): Place? {
        val out = FloatArray(1)
        return Store.places(this).firstOrNull { p -> p.quiet && run { Location.distanceBetween(loc.latitude, loc.longitude, p.lat, p.lon, out); out[0] <= p.radius } }
    }

    @SuppressLint("MissingPermission")
    private fun lastLocation(): Location? {
        if (!has(Manifest.permission.ACCESS_FINE_LOCATION) && !has(Manifest.permission.ACCESS_COARSE_LOCATION)) return null
        val m = lm ?: return null
        return listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER)
            .mapNotNull { try { m.getLastKnownLocation(it) } catch (_: Exception) { null } }
            .filter { System.currentTimeMillis() - it.time < 20 * 60_000 }
            .maxByOrNull { it.time }
    }

    @SuppressLint("MissingPermission")
    private fun startWalk(from: Long) {
        if (walk != null) return
        val w = Walk("and-" + java.lang.Long.toString(from, 36) + "-" + (Math.random() * 1e6).toInt(), from)
        /* koraci od početka hodanja do „Da”: iz uzoraka zadnjih minuta */
        w.extraSteps = stepsLast(System.currentTimeMillis() - from + 60_000, System.currentTimeMillis()).toInt()
        walk = w; recording = true; walkStepBase = -1; lastFix = null; lastStepAt = System.currentTimeMillis()
        foreground(); startSteps()
        ListenService.startWithWalk(this)
        if (has(Manifest.permission.ACCESS_FINE_LOCATION)) try {
            lm?.requestLocationUpdates(LocationManager.GPS_PROVIDER, 4000L, 4f, this, Looper.getMainLooper())
        } catch (_: Exception) {}
    }

    override fun onLocationChanged(l: Location) {
        val w = walk ?: return
        if (l.hasAccuracy() && l.accuracy > 35) return
        lastFix?.let { w.dist += it.distanceTo(l) }
        lastFix = l
        w.pts.add(doubleArrayOf(l.latitude, l.longitude, l.time.toDouble()))
        w.end = l.time
    }

    private fun onTick() {
        val now = System.currentTimeMillis()
        val w = walk
        Updater.auto(this, true)
        if (BangAlerts.due(this, w != null, now)) withLocation { l -> if (l != null) BangAlerts.check(this, l) }
        if (w != null) {
            foreground()
            if (now - lastStepAt > 8 * 60_000 && now - w.start > 10 * 60_000) finishWalk(lastStepAt)
            if (now - w.start > 4 * 3600_000L) finishWalk(now)
        }
    }

    private fun finishWalk(end: Long) {
        val w = walk ?: return
        walk = null; recording = false
        try { lm?.removeUpdates(this) } catch (_: Exception) {}
        w.end = maxOf(w.end, minOf(end, System.currentTimeMillis()))
        if (w.end - w.start >= 3 * 60_000) {
            Store.addPending(this, w.payload())
            val n = Notification.Builder(this, CH_REC).setSmallIcon(R.drawable.ic_paw)
                .setContentTitle(getString(R.string.done_title, fmtDur(w.end - w.start), fmtDist(w.dist)))
                .setContentText(getString(R.string.done_text))
                .setContentIntent(PendingIntent.getActivity(this, 3, Intent(this, HandoffActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
                .setAutoCancel(true).build()
            nm(this).notify(N_DONE, n)
        }
        Store.setQuietUntil(this, System.currentTimeMillis() + 20 * 60_000)
        burstStart = 0
        ListenService.walkEnded(this)
        if (Store.keep(this)) { foreground(); startSteps() } else { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
    }

    private fun recNote(): Notification {
        val w = walk!!
        val stop = PendingIntent.getForegroundService(this, 4, Intent(this, WalkService::class.java).setAction(A_STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Builder(this, CH_REC).setSmallIcon(R.drawable.ic_paw)
            .setContentTitle(getString(R.string.recording))
            .setContentText(getString(R.string.recording_text, fmtDur(System.currentTimeMillis() - w.start), fmtDist(w.dist)))
            .setContentIntent(open(this)).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(Notification.Action.Builder(null, getString(R.string.stop_now), stop).build())
            .build()
    }

    override fun onDestroy() {
        recording = false
        h.removeCallbacks(tick); sm?.unregisterListener(this)
        try { lm?.removeUpdates(this) } catch (_: Exception) {}
        super.onDestroy()
    }

    companion object {
        const val A_YES = "com.pawtopaw.app.YES"
        const val A_NO = "com.pawtopaw.app.NO"
        const val A_START = "com.pawtopaw.app.START"
        const val A_STOP = "com.pawtopaw.app.STOP"
        const val CH_WATCH = "watch"; const val CH_ASK = "ask"; const val CH_REC = "rec"; const val CH_BANG = "bang"; const val CH_UPDATE = "update"
        const val N_SVC = 1; const val N_ASK = 2; const val N_DONE = 3
        /* šetnja se upravo snima (u memoriji): tada se aplikacija ne nadograđuje */
        @Volatile var recording = false; private set

        fun nm(c: Context) = c.getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        fun channels(c: Context) {
            val m = nm(c)
            m.createNotificationChannel(NotificationChannel(CH_WATCH, c.getString(R.string.ch_watch), NotificationManager.IMPORTANCE_MIN))
            m.createNotificationChannel(NotificationChannel(CH_ASK, c.getString(R.string.ch_ask), NotificationManager.IMPORTANCE_HIGH))
            m.createNotificationChannel(NotificationChannel(CH_REC, c.getString(R.string.ch_rec), NotificationManager.IMPORTANCE_LOW))
            m.createNotificationChannel(NotificationChannel(CH_BANG, c.getString(R.string.ch_bang), NotificationManager.IMPORTANCE_HIGH))
            m.createNotificationChannel(NotificationChannel(CH_UPDATE, c.getString(R.string.ch_update), NotificationManager.IMPORTANCE_DEFAULT))
        }
        fun open(c: Context): PendingIntent = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        fun watch(c: Context) = ContextCompat.startForegroundService(c, Intent(c, WalkService::class.java))
        fun send(c: Context, action: String) = ContextCompat.startForegroundService(c, Intent(c, WalkService::class.java).setAction(action))
        fun cancelAsk(c: Context) = nm(c).cancel(N_ASK)
        fun cancelDone(c: Context) = nm(c).cancel(N_DONE)
    }
}
