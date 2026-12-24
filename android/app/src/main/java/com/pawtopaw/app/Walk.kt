package com.pawtopaw.app

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.zip.Deflater
import kotlin.math.roundToInt

/* Snimljena šetnja → sažeti zapis (JSON, deflate-raw, base64url) koji web aplikacija uveze iz adrese (#setnja&nw=…) */
class Walk(val id: String, val start: Long) {
    var end: Long = start
    var steps: Int = 0
    var extraSteps: Int = 0
    var dist: Double = 0.0
    val pts = ArrayList<DoubleArray>()   // lat, lon, vrijeme (ms)

    fun payload(): String {
        val step = maxOf(1, (pts.size + 1499) / 1500)   // najviše ~1500 točaka u adresi
        val tr = JSONArray()
        pts.forEachIndexed { i, p -> if (i % step == 0 || i == pts.size - 1) tr.put(JSONArray().put((p[0] * 1e5).roundToInt()).put((p[1] * 1e5).roundToInt()).put(((p[2] - start) / 1000).toLong())) }
        val j = JSONObject().put("v", 1).put("id", id).put("start", start).put("end", end).put("steps", steps).put("dist", dist.roundToInt()).put("track", tr)
        return pack(j)
    }
}

/* JSON → deflate-raw → base64url (isto čita public/js/android.js) */
fun pack(j: JSONObject): String {
    val raw = j.toString().toByteArray(Charsets.UTF_8)
    val d = Deflater(9, true); d.setInput(raw); d.finish()
    val out = ByteArrayOutputStream(); val buf = ByteArray(8192)
    while (!d.finished()) { val n = d.deflate(buf); out.write(buf, 0, n) }
    d.end()
    return Base64.encodeToString(out.toByteArray(), Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}

fun fmtDur(ms: Long): String { val m = ms / 60000; return if (m >= 60) "${m / 60} h ${m % 60} min" else "$m min" }
fun fmtDist(m: Double): String = if (m >= 1000) String.format("%.2f km", m / 1000) else "${m.roundToInt()} m"
