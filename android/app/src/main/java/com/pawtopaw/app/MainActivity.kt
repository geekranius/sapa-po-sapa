package com.pawtopaw.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.Sensor
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationManager
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat

/* Jedan zaslon: uključivanje prepoznavanja, dopuštenja, mjesta, ručno pokretanje i predaja šetnji web aplikaciji.
   Sve ostalo (pas, povijest, trening…) je u web aplikaciji koju otvara gumb „Otvori”. */
class MainActivity : Activity() {
    private val ink = Color.parseColor("#1B2340")
    private val coral = Color.parseColor("#C2462A")
    private val cream = Color.parseColor("#FBF8F1")
    private lateinit var root: LinearLayout
    private lateinit var scroll: ScrollView
    private var clickerTitle: View? = null
    private var toClicker = false
    private var locating = false
    private var listenAfter = false
    private var updateBox: LinearLayout? = null
    private var updateOnTop = false
    private var garminBox: LinearLayout? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        WalkService.channels(this)
        root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(28), dp(20), dp(28)) }
        scroll = ScrollView(this).apply { setBackgroundColor(cream); addView(root) }
        setContentView(scroll); underBars(scroll)
        if (b == null) link(intent)
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); link(i) }
    /* pawtopaw://clicker?snd=…&no=…: isti zvukovi (DA i NE) koji su odabrani u web aplikaciji */
    private fun link(i: Intent?) {
        val u = i?.data ?: return; if (u.host != "clicker") return; toClicker = true
        val s = u.getQueryParameter("snd"); if (s != null && ClickerService.SOUNDS.any { it.first == s }) Store.setClickSound(this, s)
        val n = u.getQueryParameter("no"); if (n != null) { val ok = ClickerService.SOUNDS.any { it.first == n }; if (ok) Store.setNoSound(this, n); if (ok || n == "off") Store.setNoOn(this, ok) }
        ClickerService.send(this, ClickerService.A_SOUND)
    }

    override fun onResume() { super.onResume(); draw(); updates(); if (toClicker) { toClicker = false; scroll.post { clickerTitle?.let { scroll.smoothScrollTo(0, it.top) } } } }

    override fun onPause() { Updater.onChange = null; GarminCable.onChange = null; super.onPause() }

    /* nadogradnja: dok je zaslon vidljiv, prati stanje i otvara sustavsku potvrdu */
    private fun updates() {
        Updater.onChange = { if (updateOnTop != (Updater.available(this) != null)) draw() else drawUpdate(); askInstall() }
        GarminCable.onChange = { drawGarmin() }; GarminCable.check(this)
        askInstall()
        if (Store.installAfter(this) && packageManager.canRequestPackageInstalls()) { Store.setInstallAfter(this, false); Updater.install(this) }
        Updater.auto(this, false)
    }
    private fun askInstall() { val i = Updater.confirm ?: return; Updater.confirm = null; try { startActivity(i) } catch (e: Exception) { android.util.Log.w("update", e); Toast.makeText(this, R.string.upd_failed, Toast.LENGTH_LONG).show() } }
    private fun startUpdate() {
        if (packageManager.canRequestPackageInstalls()) { Updater.install(this); return }
        AlertDialog.Builder(this).setTitle(R.string.upd_allow_title).setMessage(R.string.upd_allow)
            .setPositiveButton(R.string.upd_allow_open) { _, _ ->
                Store.setInstallAfter(this, true)
                startActivity(Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:$packageName")))
            }.setNegativeButton(android.R.string.cancel, null).show()
    }
    private fun drawUpdate() {
        val box = updateBox ?: return; box.removeAllViews()
        val new = Updater.available(this); val st = Updater.state
        /* dok se preuzima, zaslon ostaje upaljen: s ugašenim Android zna zaustaviti mrežu */
        val keep = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        if (st == Updater.State.DOWNLOADING) window.addFlags(keep) else window.clearFlags(keep)
        if (new != null) {
            box.addView(text(getString(R.string.upd_new, new.name), 18f, true))
            when (st) {
                Updater.State.DOWNLOADING -> box.addView(text(getString(if (Updater.waiting) R.string.upd_waiting else R.string.upd_loading, Updater.percent)))
                Updater.State.INSTALLING -> box.addView(text(getString(R.string.upd_installing)))
                else -> {
                    if (st == Updater.State.HANDED) box.addView(text(getString(R.string.upd_handed)))
                    if (st == Updater.State.WALK) box.addView(text(getString(R.string.upd_walk), color = coral))
                    if (st == Updater.State.FAILED) { box.addView(text(getString(R.string.upd_failed), color = coral)); if (Updater.error.isNotEmpty()) box.addView(text(getString(R.string.upd_error, Updater.error), 12f, color = Color.GRAY)) }
                    box.addView(button(getString(R.string.upd_install, new.megabytes().toInt())) { startUpdate() })
                    if (st == Updater.State.FAILED) box.addView(button(getString(R.string.upd_browser), main = false) {
                        try { startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(Updater.apkUrl(this)))) } catch (_: android.content.ActivityNotFoundException) {}
                    })
                }
            }
        } else {
            box.addView(text(getString(R.string.upd_version, Updater.installedName(this)), 14f, color = Color.GRAY))
            val msg = when (st) { Updater.State.CHECKING -> R.string.upd_checking; Updater.State.LATEST -> R.string.upd_latest; Updater.State.OFFLINE -> R.string.upd_offline; else -> 0 }
            if (msg != 0) box.addView(text(getString(msg), 14f))
            if (st != Updater.State.CHECKING) box.addView(button(getString(R.string.upd_check), main = false) { Updater.check(this) })
        }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun has(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED
    private fun text(s: String, size: Float = 16f, bold: Boolean = false, color: Int = ink) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); if (bold) setTypeface(typeface, Typeface.BOLD); setPadding(0, dp(6), 0, dp(6))
    }
    private fun button(s: String, main: Boolean = true, onClick: () -> Unit) = Button(this).apply {
        text = s; isAllCaps = false; textSize = 16f
        setTextColor(if (main) Color.WHITE else ink)
        background = GradientDrawable().apply { cornerRadius = dp(24).toFloat(); if (main) setColor(coral) else { setColor(Color.WHITE); setStroke(dp(1), Color.parseColor("#D9D4C7")) } }
        setPadding(dp(18), dp(10), dp(18), dp(10))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) }
        setOnClickListener { onClick() }
    }

    private fun basePerms(): Array<String> {
        val l = mutableListOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        if (Build.VERSION.SDK_INT >= 29) l.add(Manifest.permission.ACTIVITY_RECOGNITION)
        if (Build.VERSION.SDK_INT >= 33) l.add(Manifest.permission.POST_NOTIFICATIONS)
        return l.toTypedArray()
    }
    private fun allBase() = basePerms().all { has(it) }
    private fun bgOk() = Build.VERSION.SDK_INT < 29 || has(Manifest.permission.ACCESS_BACKGROUND_LOCATION)

    private fun draw() {
        root.removeAllViews()
        root.addView(text(getString(R.string.app_name), 26f, true))
        root.addView(text(getString(R.string.addon)))
        /* nova verzija stoji na vrhu, inače je broj verzije na dnu */
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(0, dp(8), 0, dp(12)) }; updateBox = box
        updateOnTop = Updater.available(this) != null
        if (updateOnTop) root.addView(box)
        root.addView(text(getString(R.string.title), 20f, true))
        root.addView(text(getString(R.string.intro)))
        root.addView(button(getString(R.string.open_app)) { startActivity(Intent(this, HandoffActivity::class.java)) })

        val pend = Store.pending(this).size
        if (pend > 0) {
            root.addView(text(getString(R.string.pending, pend), bold = true))
            root.addView(button(getString(R.string.send)) { startActivity(Intent(this, HandoffActivity::class.java)) })
        }

        val stepSensor = (getSystemService(SENSOR_SERVICE) as SensorManager).getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
        if (!stepSensor) root.addView(text(getString(R.string.no_sensor), color = coral))

        /* dopuštenja */
        if (!allBase()) {
            root.addView(text(getString(R.string.perm_needed)))
            root.addView(button(getString(R.string.perm_grant)) { requestPermissions(basePerms(), 1) })
        } else if (!bgOk()) {
            root.addView(text(getString(R.string.perm_bg)))
            root.addView(button(getString(R.string.perm_grant)) { requestPermissions(arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), 2) })
        } else root.addView(text(getString(R.string.perm_ok), 14f, color = Color.parseColor("#3C7A3A")))

        root.addView(Switch(this).apply {
            text = getString(R.string.auto); textSize = 17f; setTextColor(ink)
            isChecked = Store.auto(this@MainActivity); isEnabled = stepSensor && allBase()
            setPadding(0, dp(16), 0, dp(8))
            setOnCheckedChangeListener { _, on ->
                Store.setAuto(this@MainActivity, on)
                WalkService.watch(this@MainActivity)   // isključeno: usluga se sama ugasi ako ništa ne snima
            }
        })

        root.addView(button(getString(R.string.start_now), main = false) { if (allBase()) WalkService.send(this, WalkService.A_START) else requestPermissions(basePerms(), 1) })
        root.addView(button(getString(R.string.stop_now), main = false) { WalkService.send(this, WalkService.A_STOP) })

        clicker()
        garmin()

        /* pucnjava */
        root.addView(text(getString(R.string.bangs), 20f, true).apply { setPadding(0, dp(24), 0, dp(4)) })
        root.addView(text(getString(R.string.bangs_intro), 14f))
        root.addView(button(getString(if (ListenService.active) R.string.listen_stop else R.string.listen_start), main = false) {
            if (ListenService.active) ListenService.stop(this) else if (ListenService.micOk(this)) ListenService.start(this) else { listenAfter = true; requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 3) }
            root.postDelayed({ if (!isFinishing) draw() }, 600)
        })
        root.addView(Switch(this).apply {
            text = getString(R.string.listen_walks); textSize = 16f; setTextColor(ink); isChecked = Store.listen(this@MainActivity) && ListenService.micOk(this@MainActivity); setPadding(0, dp(14), 0, dp(6))
            setOnCheckedChangeListener { _, on -> Store.setListen(this@MainActivity, on); if (on && !ListenService.micOk(this@MainActivity)) requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 3) }
        })
        /* mjesta */
        root.addView(text(getString(R.string.places), 20f, true).apply { setPadding(0, dp(24), 0, dp(4)) })
        root.addView(text(getString(R.string.places_intro), 14f))
        val ps = Store.places(this)
        if (ps.isEmpty()) root.addView(text(getString(R.string.no_places), 14f, color = Color.GRAY))
        ps.forEachIndexed { i, p ->
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(0, dp(6), 0, dp(6)) }
            row.addView(text(p.name + " · " + p.radius + " m", bold = true).apply { layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f); setOnClickListener { openMap(i) } })
            row.addView(Button(this).apply {
                isAllCaps = false; text = getString(if (p.quiet) R.string.mode_quiet else R.string.mode_ask)
                setOnClickListener { Store.savePlaces(this@MainActivity, ps.toMutableList().also { it[i] = p.copy(quiet = !p.quiet) }); draw() }
            })
            row.addView(Button(this).apply {
                isAllCaps = false; text = getString(R.string.remove)
                setOnClickListener { Store.savePlaces(this@MainActivity, ps.toMutableList().also { it.removeAt(i) }); draw() }
            })
            root.addView(row)
        }
        root.addView(button(getString(R.string.add_map)) { openMap(-1) })
        root.addView(button(getString(R.string.add_here), main = false) { addPlace() })
        if (!updateOnTop) root.addView(box.apply { setPadding(0, dp(24), 0, 0) })
        drawUpdate()
        root.addView(View(this).apply { minimumHeight = dp(40) })
    }

    /* kliker: tipke za glasnoću klikaju i kad je mobitel zaključan. Glasnoća se zato mijenja klizačem. */
    private fun clicker() {
        val on = ClickerService.active; val am = getSystemService(AUDIO_SERVICE) as AudioManager
        root.addView(text(getString(R.string.clk), 20f, true).apply { setPadding(0, dp(24), 0, dp(4)) }.also { clickerTitle = it })
        root.addView(text(getString(R.string.clk_intro), 14f))
        root.addView(button(getString(if (on) R.string.clk_stop else R.string.clk_start), main = !on) {
            if (on) ClickerService.send(this, ClickerService.A_STOP) else {
                if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 4)
                ClickerService.start(this)
            }
            root.postDelayed({ if (!isFinishing) draw() }, 600)
        })
        if (on) root.addView(text(getString(if (Store.watchOnly(this)) R.string.clk_ready_watch else R.string.clk_ready), 16f, true, Color.parseColor("#3C7A3A")))
        root.addView(text(getString(if (ClickerService.watchAt > 0) R.string.clk_watch_on else R.string.clk_watch), 14f))
        root.addView(Switch(this).apply {
            text = getString(R.string.clk_only); textSize = 16f; setTextColor(ink); isChecked = Store.watchOnly(this@MainActivity); setPadding(0, dp(14), 0, dp(6))
            setOnCheckedChangeListener { _, v -> Store.setWatchOnly(this@MainActivity, v); ClickerService.send(this@MainActivity, ClickerService.A_MODE); root.post { draw() } }
        })
        root.addView(text(getString(R.string.clk_only_intro), 14f))
        val two = Store.noOn(this)
        root.addView(soundButton(if (two) R.string.clk_sound_yes else R.string.clk_sound, Store.clickSound(this), if (two) Store.noSound(this) else "") { Store.setClickSound(this, it) })
        root.addView(text(getString(R.string.clk_volume), 14f))
        root.addView(SeekBar(this).apply {
            max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC); progress = Store.clickVol(this@MainActivity).let { if (it < 0) am.getStreamVolume(AudioManager.STREAM_MUSIC) else it }; contentDescription = getString(R.string.clk_volume); minimumHeight = dp(48)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar, v: Int, user: Boolean) { if (user) { Store.setClickVol(this@MainActivity, v); try { am.setStreamVolume(AudioManager.STREAM_MUSIC, v, 0) } catch (_: SecurityException) {} } }
                override fun onStartTrackingTouch(s: SeekBar) {}
                override fun onStopTrackingTouch(s: SeekBar) = preview(ClickerService.res(Store.clickSound(this@MainActivity)))
            })
        })
        /* drugi kliker, NE */
        root.addView(Switch(this).apply {
            text = getString(R.string.clk_two); textSize = 16f; setTextColor(ink); isChecked = two; setPadding(0, dp(14), 0, dp(6))
            setOnCheckedChangeListener { _, v -> Store.setNoOn(this@MainActivity, v); ClickerService.send(this@MainActivity, ClickerService.A_SOUND); root.post { draw() } }
        })
        root.addView(text(getString(R.string.clk_two_intro), 14f))
        if (!two) return
        root.addView(soundButton(R.string.clk_sound_no, Store.noSound(this), Store.clickSound(this)) { Store.setNoSound(this, it) })
        root.addView(text(getString(R.string.clk_volume_no), 14f))
        root.addView(SeekBar(this).apply {
            max = 100; progress = Store.noVol(this@MainActivity); contentDescription = getString(R.string.clk_volume_no); minimumHeight = dp(48)
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(s: SeekBar, v: Int, user: Boolean) { if (user) Store.setNoVol(this@MainActivity, v.coerceAtLeast(5)) }
                override fun onStartTrackingTouch(s: SeekBar) {}
                override fun onStopTrackingTouch(s: SeekBar) = preview(ClickerService.res(Store.noSound(this@MainActivity)), Store.noVol(this@MainActivity) / 100f)
            })
        })
        if (Store.watchOnly(this)) return
        root.addView(text(getString(R.string.clk_keys_intro), 14f))
        val names = resources.getStringArray(R.array.clk_keys); ClickKeys.DEFAULTS.keys.forEachIndexed { i, k -> root.addView(keyButton(k, names[i])) }
    }
    /* Garmin sat: instalacija kabelom i najbrže otvaranje */
    private fun garmin() {
        root.addView(text(getString(R.string.gar), 20f, true).apply { setPadding(0, dp(24), 0, dp(4)) })
        root.addView(text(getString(R.string.gar_intro), 14f))
        garminBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }.also { root.addView(it) }
        drawGarmin()
        root.addView(text(getString(R.string.gar_fav), 16f, true))
        root.addView(text(getString(R.string.gar_fav_steps), 14f))
    }
    private fun drawGarmin() {
        val box = garminBox ?: return; box.removeAllViews()
        val old = GarminCable.outdated(this)
        if (old && !GarminCable.busy) box.addView(text(getString(R.string.gar_new), 16f, true))
        if (!GarminCable.busy) box.addView(button(getString(if (old) R.string.gar_update else R.string.gar_install), main = old) { GarminCable.start(this, ::askFolder) })
        if (GarminCable.text != 0) box.addView(text(getString(GarminCable.text, GarminCable.arg), 14f, true, if (GarminCable.busy || GarminCable.done) Color.parseColor("#3C7A3A") else coral))
    }
    /* prije sustavskog izbora piše koju mapu potvrditi, jer se poruka ispod gumba ondje ne vidi */
    private fun askFolder() {
        AlertDialog.Builder(this).setTitle(R.string.gar_folder_title).setMessage(R.string.gar_folder)
            .setPositiveButton(R.string.gar_folder_open) { _, _ -> pickGarmin() }.setNegativeButton(android.R.string.cancel) { _, _ -> GarminCable.noFolder() }
            .setOnCancelListener { GarminCable.noFolder() }.show()
    }
    /* sat kao USB pohrana: sustav pita za mapu, a izbor se otvara već u mapi GARMIN, pa treba samo potvrditi */
    private fun pickGarmin() {
        val v = (getSystemService(STORAGE_SERVICE) as android.os.storage.StorageManager).storageVolumes.filter { it.isRemovable && it.uuid != null && it.state == android.os.Environment.MEDIA_MOUNTED }
        val watch = v.firstOrNull { it.getDescription(this).contains("garmin", true) } ?: v.singleOrNull()
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        if (watch != null) i.putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI, android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", watch.uuid + ":GARMIN"))
        try { @Suppress("DEPRECATION") startActivityForResult(i, 5) } catch (e: android.content.ActivityNotFoundException) { android.util.Log.w("garmin", e); GarminCable.noFolder() }
    }
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, res: Int, i: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(code, res, i)
        if (code != 5) return
        val u = i?.data; if (res == RESULT_OK && u != null) GarminCable.folder(this, u) else GarminCable.noFolder()
    }
    /* koji kliker okida tipka */
    private fun keyButton(key: String, name: String): Button {
        val kinds = listOf(ClickKeys.YES, ClickKeys.NO, ClickKeys.OFF); val labels = arrayOf(getString(R.string.clk_yes), getString(R.string.clk_no), getString(R.string.clk_nothing))
        val cur = kinds.indexOf(Store.clickKey(this, key))
        return button(getString(R.string.clk_key, name, labels[cur]), main = false) {
            AlertDialog.Builder(this).setTitle(name)
                .setSingleChoiceItems(labels, cur) { d, i -> Store.setClickKey(this, key, kinds[i]); d.dismiss(); draw() }
                .setNegativeButton(android.R.string.cancel, null).show()
        }
    }
    /* izbor zvuka; zvuk drugog klikera nije u popisu, da DA i NE nikad ne zvuče isto */
    private fun soundButton(label: Int, now: String, other: String, save: (String) -> Unit): Button {
        val all = resources.getStringArray(R.array.clk_sounds); val ids = ClickerService.SOUNDS.map { it.first }.filter { it != other }
        val names = ids.map { id -> all[ClickerService.SOUNDS.indexOfFirst { it.first == id }] }.toTypedArray(); val cur = ids.indexOf(now).coerceAtLeast(0)
        return button(getString(label, names[cur]), main = false) {
            var pick = cur
            AlertDialog.Builder(this).setTitle(R.string.clk_sound_title)
                .setSingleChoiceItems(names, cur) { _, i -> pick = i; preview(ClickerService.res(ids[i])) }
                .setPositiveButton(android.R.string.ok) { _, _ -> save(ids[pick]); ClickerService.send(this, ClickerService.A_SOUND); draw() }
                .setNegativeButton(android.R.string.cancel, null).show()
        }
    }
    private fun preview(res: Int, vol: Float = 1f) { MediaPlayer.create(this, res, ClickerService.ATTR, AudioManager.AUDIO_SESSION_ID_GENERATE)?.apply { setVolume(vol, vol); setOnCompletionListener { it.release() }; start() } }

    @SuppressLint("MissingPermission")
    private fun addPlace() {
        if (!has(Manifest.permission.ACCESS_FINE_LOCATION) && !has(Manifest.permission.ACCESS_COARSE_LOCATION)) {
            Toast.makeText(this, R.string.perm_needed, Toast.LENGTH_LONG).show(); requestPermissions(basePerms(), 1); return
        }
        val lm = getSystemService(LOCATION_SERVICE) as LocationManager
        if (!lm.isProviderEnabled(LocationManager.GPS_PROVIDER) && !lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
            Toast.makeText(this, R.string.loc_off, Toast.LENGTH_LONG).show(); startActivity(Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS)); return
        }
        if (locating) return   // već tražim: drugi dodir ne otvara još jedan prozor
        locating = true
        var done = false
        val got = { loc: Location? ->
            if (!done && !isFinishing) {
                done = true; locating = false
                if (loc == null) Toast.makeText(this, R.string.no_fix, Toast.LENGTH_LONG).show() else namePlace(loc)
            }
        }
        val fresh = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
            .mapNotNull { try { lm.getLastKnownLocation(it) } catch (_: Exception) { null } }
            .filter { System.currentTimeMillis() - it.time < 10 * 60_000 }.maxByOrNull { it.time }
        if (fresh != null) { got(fresh); return }
        Toast.makeText(this, R.string.locating, Toast.LENGTH_SHORT).show()
        /* mreža (brzo, i u zatvorenom) i GPS istodobno; prvi odgovor pobjeđuje, najviše 25 s */
        for (pr in listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)) {
            if (!lm.isProviderEnabled(pr)) continue
            try {
                if (Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(pr, null, mainExecutor) { if (it != null) got(it) }
                else @Suppress("DEPRECATION") lm.requestSingleUpdate(pr, { got(it) }, mainLooper)
            } catch (_: Exception) {}
        }
        android.os.Handler(mainLooper).postDelayed({
            got(listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
                .mapNotNull { try { lm.getLastKnownLocation(it) } catch (_: Exception) { null } }.maxByOrNull { it.time })
        }, 25_000)
    }

    /* karta: nova lokacija (počinje na zadnjoj poznatoj poziciji) ili uređivanje postojećeg mjesta */
    @SuppressLint("MissingPermission")
    private fun openMap(edit: Int) {
        val i = Intent(this, PlaceMapActivity::class.java).putExtra("edit", edit)
        if (has(Manifest.permission.ACCESS_COARSE_LOCATION)) {
            val lm = getSystemService(LOCATION_SERVICE) as LocationManager
            listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
                .mapNotNull { try { lm.getLastKnownLocation(it) } catch (_: Exception) { null } }.maxByOrNull { it.time }
                ?.let { i.putExtra("lat", it.latitude).putExtra("lon", it.longitude) }
        }
        startActivity(i)
    }

    private fun namePlace(loc: Location) {
        val input = EditText(this).apply { hint = getString(R.string.place_name) }
        AlertDialog.Builder(this).setTitle(R.string.place_name).setView(input)
            .setPositiveButton(android.R.string.ok) { _, _ ->
                val name = input.text.toString().trim().ifEmpty { "%.4f, %.4f".format(loc.latitude, loc.longitude) }
                Store.savePlaces(this, Store.places(this) + Place(name, loc.latitude, loc.longitude, 150, false)); draw()
            }.setNegativeButton(android.R.string.cancel, null).show()
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        if (code == 3) { if (listenAfter && ListenService.micOk(this)) ListenService.start(this); listenAfter = false; if (!ListenService.micOk(this)) Toast.makeText(this, R.string.mic_needed, Toast.LENGTH_LONG).show() }
        draw()
    }
}
