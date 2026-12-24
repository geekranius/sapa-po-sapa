package com.pawtopaw.app

import android.app.Notification
import android.content.Context
import android.location.Location
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/* Prijave pucnjave u blizini (izvor: Šapokalipsa, preko našeg poslužitelja). Poslužitelj dobiva samo područje od 0,1°;
   udaljenost i smjer računa mobitel. Dok veza sa Šapokalipsom nije uključena, poslužitelj vraća on: false i mobitel pita svakih 6 h. */
object BangAlerts {
    @Volatile private var busy = false

    fun due(c: Context, walking: Boolean, now: Long): Boolean =
        Store.alerts(c) && !busy && now >= Store.alertNext(c, if (walking) 3 * 60_000L else 15 * 60_000L)

    fun check(c: Context, loc: Location) {
        if (busy) return; busy = true
        val app = c.applicationContext
        Thread {
            try { run(app, loc) } catch (e: Exception) { android.util.Log.w("bang", e) } finally { Store.alertChecked(app); busy = false }
        }.start()
    }

    /* je li veza uključena (za prikaz prekidača) */
    fun status(c: Context, cb: () -> Unit) {
        val app = c.applicationContext
        Thread { try { val on = get("/api/bangs/status").optBoolean("on"); if (on != Store.sapoOn(app)) { Store.setSapoOn(app, on); cb() } } catch (_: Exception) {} }.start()
    }

    private fun get(path: String): JSONObject {
        val u = URL(HandoffActivity.BASE + path).openConnection() as HttpURLConnection
        u.connectTimeout = 10_000; u.readTimeout = 10_000
        try { check(u.responseCode == 200); return JSONObject(u.inputStream.bufferedReader().use { it.readText() }) } finally { u.disconnect() }
    }

    private fun run(c: Context, loc: Location) {
        val j = get("/api/bangs/near?lat=${tile(loc.latitude)}&lon=${tile(loc.longitude)}")
        val on = j.optBoolean("on"); Store.setSapoOn(c, on)
        if (!on) return
        val a = j.optJSONArray("reports") ?: return
        val l = (0 until a.length()).map { a.getJSONObject(it).let { r -> Report(r.getString("id"), r.getLong("at"), r.getDouble("lat"), r.getDouble("lon"), r.optInt("r", 450)) } }
        val now = System.currentTimeMillis(); val radius = Store.alertRadius(c); val seen = Store.seen(c)
        val hit = nearestNew(l, loc.latitude, loc.longitude, radius, seen.toSet(), now) ?: return
        /* sve trenutno u krugu označi viđenim: jedna obavijest, ne niz */
        Store.setSeen(c, seen + l.filter { it.id !in seen && distance(loc.latitude, loc.longitude, it.lat, it.lon) <= radius + it.r }.map { it.id })
        val d = distance(loc.latitude, loc.longitude, hit.lat, hit.lon)
        val title = if (d <= hit.r) c.getString(R.string.alert_here) else
            c.getString(R.string.alert_title, fmtDist(Math.round(d / 100) * 100.0), c.resources.getStringArray(R.array.compass)[compass(loc.latitude, loc.longitude, hit.lat, hit.lon)])
        WalkService.nm(c).notify(8, Notification.Builder(c, WalkService.CH_BANG).setSmallIcon(R.drawable.ic_paw).setContentTitle(title)
            .setContentText(c.getString(R.string.alert_text, maxOf(0L, (now - hit.at) / 60_000).toInt())).setContentIntent(HandoffActivity.bangs(c)).setAutoCancel(true).build())
    }
}
