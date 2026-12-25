package com.pawtopaw.app

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.media.AudioTrack
import android.media.MediaMetadata
import android.media.SoundPool
import android.media.VolumeProvider
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.view.KeyEvent
import androidx.core.content.ContextCompat

/* Kliker na zaključanom mobitelu: dok radi, tipke za glasnoću i tipke na slušalicama klikaju.
   Sustav tipke za glasnoću predaje medijskoj sesiji koja upravo svira, pa usluga svira gotovo nečujnu petlju i kaže da
   sama upravlja glasnoćom (VolumeProvider). Pokreće se samo dodirom u aplikaciji, uz vidljivu obavijest, najviše 2 sata.
   Način „samo sat” (Store.watchOnly): bez medijske sesije, pa tipke mobitela rade svoje, a kliker čeka Garmin sat bez ograničenja
   vremena. Dok svira druga aplikacija (YouTube, Spotify), sesija se i inače sklanja: tipke mobitela pripadaju njoj, a klik sa
   sata ili iz obavijesti svira preko glazbe (nikad ne tražimo audio fokus, pa je ne zaustavljamo). Procesor i zvuk drži budnima samo WARM nakon zadnje poruke sa sata. */
class ClickerService : Service() {
    private val h = Handler(Looper.getMainLooper())
    private val gate = ClickGate()
    private var session: MediaSession? = null
    private var pool: SoundPool? = null
    private var idle: AudioTrack? = null
    private var lock: PowerManager.WakeLock? = null
    private var yes = 0
    private var no = 0
    private var watch: WatchServer? = null
    private val watchGate = WatchGate()
    private var before = -1   // glasnoća medija prije klikera: vraća se kad se isključi
    private val am by lazy { getSystemService(AUDIO_SERVICE) as AudioManager }
    private val limit = Runnable { finish() }
    private var only = false
    private val rest = Runnable { cool() }
    private var music = false        // svira druga aplikacija
    private val take = Runnable { if (active && !only && !music && session == null) { h.removeCallbacks(back); restore(); before = am.getStreamVolume(AudioManager.STREAM_MUSIC); level(); keys(); show() } }
    private val back = Runnable { restore() }
    private val players = object : AudioManager.AudioPlaybackCallback() {
        override fun onPlaybackConfigChanged(l: MutableList<AudioPlaybackConfiguration>) = others(l)
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        when (i?.action) {
            A_STOP -> { finish(); return START_NOT_STICKY }
            A_CLICK -> { if (active) click() else stopSelf(); return START_NOT_STICKY }
            A_NO -> { if (active) click(true) else stopSelf(); return START_NOT_STICKY }
            A_SOUND -> { if (active) { load(); show() } else stopSelf(); return START_NOT_STICKY }
            A_MODE -> { if (active) release() else { stopSelf(); return START_NOT_STICKY } }
        }
        if (active) return if (only) START_STICKY else START_NOT_STICKY
        only = Store.watchOnly(this)
        if (i == null && !(only && Store.clickRun(this))) { stopSelf(); return START_NOT_STICKY }   // sustav ponovno pokreće samo „samo sat”
        try {
            open()
            if (Build.VERSION.SDK_INT >= 29) startForeground(N_CLICK, note(), if (only) ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE else ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(N_CLICK, note())
        } catch (e: Exception) { android.util.Log.w("clicker", e); finish(); return START_NOT_STICKY }
        active = true
        Store.setClickRun(this, true)
        if (only) return START_STICKY
        lock = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "paw:clicker").apply { acquire(MAX) }
        h.postDelayed(limit, MAX)
        return START_NOT_STICKY
    }

    private fun open() {
        val now = am.getStreamVolume(AudioManager.STREAM_MUSIC); if (Store.clickVol(this) < 0) Store.setClickVol(this, now)
        music = am.activePlaybackConfigurations.any(::isMusic); am.registerAudioPlaybackCallback(players, h)
        if (!only && !music) { before = now; level() }
        pool = SoundPool.Builder().setMaxStreams(3).setAudioAttributes(ATTR).build(); load()
        if (!only && !music) keys()
        /* uz tipke mobitela kliker radi i bez sata, pa zauzet port nije razlog da se ne uključi; „samo sat” bez njega nema smisla */
        watch = try { WatchServer(version = { if (it != Store.watchApp(this)) Store.setWatchApp(this, it) }, handle = ::fromWatch) } catch (e: java.io.IOException) { if (only) throw e; android.util.Log.w("clicker", e); null }
    }

    private fun show() = WalkService.nm(this).notify(N_CLICK, note())
    /* klik i tiha petlja imaju vrstu SONIFICATION, pa sami sebe ne vidimo kao glazbu */
    private fun isMusic(c: AudioPlaybackConfiguration) = c.audioAttributes.let { (it.usage == AudioAttributes.USAGE_MEDIA || it.usage == AudioAttributes.USAGE_GAME) && it.contentType != AudioAttributes.CONTENT_TYPE_SONIFICATION }
    private fun others(l: List<AudioPlaybackConfiguration>) {
        val m = l.any(::isMusic); if (m == music) return
        music = m; h.removeCallbacks(take)
        if (m) {
            restore()
            if (session != null) { session?.let { it.isActive = false; it.release() }; session = null; silence(); show() }
        } else if (!only) h.postDelayed(take, 3000)   // kratka stanka između pjesama nije kraj glazbe
    }
    private fun silence() { try { idle?.stop() } catch (_: Exception) {}; idle?.release(); idle = null }

    private fun keys() {
        idle = quiet().also { it.play() }
        session = MediaSession(this, "clicker").apply {
            setCallback(object : MediaSession.Callback() {
                override fun onPlay() = key("play")
                override fun onPause() = key("play")
                override fun onSkipToNext() = key("next")
                override fun onSkipToPrevious() = key("prev")
                override fun onStop() = finish()
                /* odmah na pritisak: sustav bi inače čekao mogući dvostruki pritisak */
                override fun onMediaButtonEvent(i: Intent): Boolean {
                    @Suppress("DEPRECATION") val e = i.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT) ?: return super.onMediaButtonEvent(i)
                    if (e.keyCode !in KEYS) return super.onMediaButtonEvent(i)
                    if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0) key(when (e.keyCode) { KeyEvent.KEYCODE_MEDIA_PREVIOUS -> "prev"; KeyEvent.KEYCODE_MEDIA_NEXT -> "next"; else -> "play" })
                    return true
                }
            }, h)
            setMetadata(MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, getString(R.string.clk_on)).putString(MediaMetadata.METADATA_KEY_ARTIST, getString(R.string.clk_on_text)).build())
            setPlaybackState(PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_STOP).build())
            setPlaybackToRemote(object : VolumeProvider(VOLUME_CONTROL_RELATIVE, 2, 1) {
                override fun onAdjustVolume(direction: Int) { val t = SystemClock.uptimeMillis(); h.post { if (gate.press(direction, t)) key(if (direction > 0) "up" else "down") } }
            })
            isActive = true
        }
    }

    /* Garmin sat ima svoju tipku za DA i svoju za NE. NE bez uključenog drugog klikera ne radi ništa, da ne zasvira DA. */
    private fun fromWatch(k: String, s: String, n: Long, t: Long): String {
        val ok = synchronized(watchGate) { watchGate.fresh(s, n, t, SystemClock.elapsedRealtime()) }
        watchAt = System.currentTimeMillis()
        if (only) { awake(); h.post { if (active) warm() } }
        if (k == "hi") return "ok"
        if (!ok) return "late"
        if (k == "no" && !Store.noOn(this)) return "nooff"
        h.postAtFrontOfQueue { if (active) click(k == "no") }
        return "ok"
    }
    private fun awake() = synchronized(watchGate) {
        val l = lock ?: (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "paw:watch").also { it.setReferenceCounted(false); lock = it }
        l.acquire(WARM)
    }
    /* zvučni izlaz ostaje spreman, da i sljedeći klik krene odmah */
    private fun warm() { h.removeCallbacks(rest); h.postDelayed(rest, WARM); if (idle == null) idle = quiet().also { it.play() } }
    private fun cool() {
        silence(); restore(); synchronized(watchGate) { lock?.let { if (it.isHeld) it.release() } }
    }
    /* vrati glasnoću medija, osim ako ju je korisnik u međuvremenu sam promijenio */
    private fun restore() {
        if (before >= 0 && (session != null || am.getStreamVolume(AudioManager.STREAM_MUSIC) == Store.clickVol(this))) try { am.setStreamVolume(AudioManager.STREAM_MUSIC, before, 0) } catch (_: SecurityException) {}
        before = -1
    }

    /* 1 s gotovo nečujnog zvuka u petlji: sesija ostaje ona koja „svira” */
    private fun quiet(): AudioTrack {
        val n = 44100; val s = ShortArray(n) { if (it % 2 == 0) 1 else -1 }
        return AudioTrack.Builder().setAudioAttributes(ATTR).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2)
            .setAudioFormat(AudioFormat.Builder().setSampleRate(n).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .build().apply { write(s, 0, n); setLoopPoints(0, n, -1) }
    }

    private fun load() {
        val p = pool ?: return; if (yes != 0) p.unload(yes); if (no != 0) p.unload(no)
        yes = p.load(this, res(Store.clickSound(this)), 1); no = p.load(this, res(Store.noSound(this)), 1)
    }
    private fun key(k: String) { val a = Store.clickKey(this, k); if (a != ClickKeys.OFF) click(a == ClickKeys.NO) }
    /* pas uči točno jedan zvuk: uvijek ista datoteka, brzina i glasnoća, i kad je nešto drugo u međuvremenu promijenilo glasnoću medija */
    private fun click(second: Boolean = false) {
        val n = second && Store.noOn(this); val v = if (n) Store.noVol(this) / 100f else 1f
        level(); pool?.let { if (stream != 0) it.stop(stream); stream = it.play(if (n) no else yes, v, v, 1, 0, 1f) }
    }
    private var stream = 0
    private fun level() {
        val v = Store.clickVol(this)
        if (music && before >= 0) { h.removeCallbacks(back); h.postDelayed(back, 600) }   // niz klikova: vrati tek nakon zadnjeg
        if (v < 0 || am.getStreamVolume(AudioManager.STREAM_MUSIC) == v) return
        if (session == null) {
            /* uz glazbu glasnoća raste samo za trenutak klika, a u slušalicama se nikad ne pojačava */
            if (music) { if (headphones()) return; h.removeCallbacks(back); h.postDelayed(back, 600) }
            if (before < 0) before = am.getStreamVolume(AudioManager.STREAM_MUSIC)
        }
        try { am.setStreamVolume(AudioManager.STREAM_MUSIC, v, 0) } catch (_: SecurityException) {}
    }

    private fun headphones() = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { it.type in EARS }

    private fun note(): Notification {
        fun act(a: String, code: Int) = PendingIntent.getService(this, code, Intent(this, ClickerService::class.java).setAction(a), PendingIntent.FLAG_IMMUTABLE)
        val ic = Icon.createWithResource(this, R.drawable.ic_paw)
        val two = Store.noOn(this)
        /* samo sat: obavijest nema tipke za klik, samo isključivanje */
        if (only) return Notification.Builder(this, WalkService.CH_REC).setSmallIcon(R.drawable.ic_paw).setOngoing(true).setOnlyAlertOnce(true)
            .setContentTitle(getString(R.string.clk_on)).setContentText(getString(R.string.clk_on_watch)).setContentIntent(WalkService.open(this)).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(ic, getString(R.string.clk_stop), act(A_STOP, 21)).build()).build()
        return Notification.Builder(this, WalkService.CH_REC).setSmallIcon(R.drawable.ic_paw).setOngoing(true).setOnlyAlertOnce(true)
            .setContentTitle(getString(R.string.clk_on)).setContentText(getString(if (session == null) R.string.clk_on_music else if (two) R.string.clk_on_two else R.string.clk_on_text)).setContentIntent(WalkService.open(this))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(ic, getString(if (two) R.string.clk_yes else R.string.clk_test), act(A_CLICK, 20)).build())
            .apply { if (two) addAction(Notification.Action.Builder(ic, getString(R.string.clk_no), act(A_NO, 22)).build()) }
            .addAction(Notification.Action.Builder(ic, getString(R.string.clk_stop), act(A_STOP, 21)).build())
            .apply { session?.let { setStyle(Notification.MediaStyle().setMediaSession(it.sessionToken).setShowActionsInCompactView(0, 1)) } }.build()
    }

    private fun finish() {
        Store.setClickRun(this, false)
        release(); @Suppress("DEPRECATION") stopForeground(true); stopSelf()
    }
    private fun release() {
        active = false; watchAt = 0; h.removeCallbacks(limit); h.removeCallbacks(rest); h.removeCallbacks(take); h.removeCallbacks(back); watch?.close(); watch = null
        am.unregisterAudioPlaybackCallback(players); restore()
        session?.let { it.isActive = false; it.release() }; session = null
        silence(); pool?.release(); pool = null; yes = 0; no = 0; stream = 0
        lock?.let { if (it.isHeld) it.release() }; lock = null
    }
    override fun onDestroy() { release(); super.onDestroy() }

    companion object {
        const val A_STOP = "clicker.stop"; const val A_CLICK = "clicker.click"; const val A_NO = "clicker.no"; const val A_SOUND = "clicker.sound"; const val A_MODE = "clicker.mode"
        const val N_CLICK = 8; const val MAX = 2 * 3600_000L; const val WARM = 5 * 60_000L
        val ATTR: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        val EARS = setOf(AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_BLUETOOTH_A2DP, 26 /* TYPE_BLE_HEADSET */)
        val KEYS = setOf(KeyEvent.KEYCODE_HEADSETHOOK, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
        @Volatile var active = false; private set
        @Volatile var watchAt = 0L; private set   // kad se Garmin sat zadnji put javio

        /* isti zvukovi kao u web aplikaciji (tools/clicker-sounds.mjs); redoslijed kao clk_sounds u strings.xml */
        val SOUNDS = listOf("box" to R.raw.click_box, "button" to R.raw.click_button, "soft" to R.raw.click_soft, "pen" to R.raw.click_pen, "tongue" to R.raw.click_tongue,
            "wood" to R.raw.click_wood, "low" to R.raw.click_low, "bell" to R.raw.click_bell, "whistle" to R.raw.click_whistle,
            "high" to R.raw.click_high, "chirp" to R.raw.click_chirp, "squeak" to R.raw.click_squeak, "peep" to R.raw.click_peep, "trill" to R.raw.click_trill, "twice" to R.raw.click_twice, "kiss" to R.raw.click_kiss, "drop" to R.raw.click_drop, "marimba" to R.raw.click_marimba, "nope" to R.raw.click_nope, "knock" to R.raw.click_knock, "hum" to R.raw.click_hum)
        fun res(id: String) = (SOUNDS.firstOrNull { it.first == id } ?: SOUNDS[0]).second

        fun start(c: Context) = ContextCompat.startForegroundService(c, Intent(c, ClickerService::class.java))
        fun send(c: Context, action: String) { if (active) c.startService(Intent(c, ClickerService::class.java).setAction(action)) }
    }
}
