package com.pawtopaw.app

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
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
   sama upravlja glasnoćom (VolumeProvider). Pokreće se samo dodirom u aplikaciji, uz vidljivu obavijest, najviše 2 sata. */
class ClickerService : Service() {
    private val h = Handler(Looper.getMainLooper())
    private val gate = ClickGate()
    private var session: MediaSession? = null
    private var pool: SoundPool? = null
    private var idle: AudioTrack? = null
    private var lock: PowerManager.WakeLock? = null
    private var sound = 0
    private var before = -1   // glasnoća medija prije klikera: vraća se kad se isključi
    private val am by lazy { getSystemService(AUDIO_SERVICE) as AudioManager }
    private val limit = Runnable { finish() }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        when (i?.action) {
            A_STOP -> { finish(); return START_NOT_STICKY }
            A_CLICK -> { if (session != null) click() else stopSelf(); return START_NOT_STICKY }
            A_SOUND -> { if (session != null) load() else stopSelf(); return START_NOT_STICKY }
        }
        if (session != null) return START_NOT_STICKY
        try {
            open()
            if (Build.VERSION.SDK_INT >= 29) startForeground(N_CLICK, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(N_CLICK, note())
        } catch (e: Exception) { android.util.Log.w("clicker", e); finish(); return START_NOT_STICKY }
        active = true
        lock = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "paw:clicker").apply { acquire(MAX) }
        h.postDelayed(limit, MAX)
        return START_NOT_STICKY
    }

    private fun open() {
        before = am.getStreamVolume(AudioManager.STREAM_MUSIC); if (Store.clickVol(this) < 0) Store.setClickVol(this, before); level()
        pool = SoundPool.Builder().setMaxStreams(3).setAudioAttributes(ATTR).build(); load()
        idle = quiet().also { it.play() }
        session = MediaSession(this, "clicker").apply {
            setCallback(object : MediaSession.Callback() {
                override fun onPlay() = click()
                override fun onPause() = click()
                override fun onSkipToNext() = click()
                override fun onSkipToPrevious() = click()
                override fun onStop() = finish()
                /* odmah na pritisak: sustav bi inače čekao mogući dvostruki pritisak */
                override fun onMediaButtonEvent(i: Intent): Boolean {
                    @Suppress("DEPRECATION") val e = i.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT) ?: return super.onMediaButtonEvent(i)
                    if (e.keyCode !in KEYS) return super.onMediaButtonEvent(i)
                    if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0) click()
                    return true
                }
            }, h)
            setMetadata(MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, getString(R.string.clk_on)).putString(MediaMetadata.METADATA_KEY_ARTIST, getString(R.string.clk_on_text)).build())
            setPlaybackState(PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_STOP).build())
            setPlaybackToRemote(object : VolumeProvider(VOLUME_CONTROL_RELATIVE, 2, 1) {
                override fun onAdjustVolume(direction: Int) { val t = SystemClock.uptimeMillis(); h.post { if (gate.press(direction, t)) click() } }
            })
            isActive = true
        }
    }

    /* 1 s gotovo nečujnog zvuka u petlji: sesija ostaje ona koja „svira” */
    private fun quiet(): AudioTrack {
        val n = 44100; val s = ShortArray(n) { if (it % 2 == 0) 1 else -1 }
        return AudioTrack.Builder().setAudioAttributes(ATTR).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2)
            .setAudioFormat(AudioFormat.Builder().setSampleRate(n).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .build().apply { write(s, 0, n); setLoopPoints(0, n, -1) }
    }

    private fun load() { val p = pool ?: return; if (sound != 0) p.unload(sound); sound = p.load(this, res(Store.clickSound(this)), 1) }
    /* pas uči točno jedan zvuk: uvijek ista datoteka, brzina i glasnoća, i kad je nešto drugo u međuvremenu promijenilo glasnoću medija */
    private fun click() { level(); pool?.let { if (stream != 0) it.stop(stream); stream = it.play(sound, 1f, 1f, 1, 0, 1f) } }
    private var stream = 0
    private fun level() {
        val v = Store.clickVol(this); if (v < 0 || am.getStreamVolume(AudioManager.STREAM_MUSIC) == v) return
        try { am.setStreamVolume(AudioManager.STREAM_MUSIC, v, 0) } catch (_: SecurityException) {}
    }

    private fun note(): Notification {
        fun act(a: String, code: Int) = PendingIntent.getService(this, code, Intent(this, ClickerService::class.java).setAction(a), PendingIntent.FLAG_IMMUTABLE)
        val ic = Icon.createWithResource(this, R.drawable.ic_paw)
        return Notification.Builder(this, WalkService.CH_REC).setSmallIcon(R.drawable.ic_paw).setOngoing(true).setOnlyAlertOnce(true)
            .setContentTitle(getString(R.string.clk_on)).setContentText(getString(R.string.clk_on_text)).setContentIntent(WalkService.open(this))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(ic, getString(R.string.clk_test), act(A_CLICK, 20)).build())
            .addAction(Notification.Action.Builder(ic, getString(R.string.clk_stop), act(A_STOP, 21)).build())
            .setStyle(Notification.MediaStyle().setMediaSession(session?.sessionToken).setShowActionsInCompactView(0, 1)).build()
    }

    private fun finish() {
        release(); @Suppress("DEPRECATION") stopForeground(true); stopSelf()
    }
    private fun release() {
        active = false; h.removeCallbacks(limit)
        session?.let { it.isActive = false; it.release() }; session = null
        try { idle?.stop() } catch (_: Exception) {}
        idle?.release(); idle = null; pool?.release(); pool = null; sound = 0; stream = 0
        if (before >= 0) try { am.setStreamVolume(AudioManager.STREAM_MUSIC, before, 0) } catch (_: SecurityException) {}
        before = -1
        lock?.let { if (it.isHeld) it.release() }; lock = null
    }
    override fun onDestroy() { release(); super.onDestroy() }

    companion object {
        const val A_STOP = "clicker.stop"; const val A_CLICK = "clicker.click"; const val A_SOUND = "clicker.sound"
        const val N_CLICK = 8; const val MAX = 2 * 3600_000L
        val ATTR: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        val KEYS = setOf(KeyEvent.KEYCODE_HEADSETHOOK, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS)
        @Volatile var active = false; private set

        /* isti zvukovi kao u web aplikaciji (tools/clicker-sounds.mjs); redoslijed kao clk_sounds u strings.xml */
        val SOUNDS = listOf("box" to R.raw.click_box, "button" to R.raw.click_button, "soft" to R.raw.click_soft, "pen" to R.raw.click_pen, "tongue" to R.raw.click_tongue,
            "wood" to R.raw.click_wood, "low" to R.raw.click_low, "bell" to R.raw.click_bell, "whistle" to R.raw.click_whistle)
        fun res(id: String) = (SOUNDS.firstOrNull { it.first == id } ?: SOUNDS[0]).second

        fun start(c: Context) = ContextCompat.startForegroundService(c, Intent(c, ClickerService::class.java))
        fun send(c: Context, action: String) { if (active) c.startService(Intent(c, ClickerService::class.java).setAction(action)) }
    }
}
