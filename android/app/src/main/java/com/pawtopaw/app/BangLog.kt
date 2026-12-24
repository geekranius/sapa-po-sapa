package com.pawtopaw.app

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/* Pravila za pucnjavu bez Androida (testira se u CI-ju): odluka modela, skupljanje pucnjeva u epizode, udaljenost i smjer. */

/* YAMNet oznake: eksplozija, pucnjevi (4), topništvo, vatromet, petarda, tutanj; protiv: lavež, oluja, grom */
private val BANG = intArrayOf(420, 421, 422, 423, 424, 426, 427, 430)
private val NOT_BANG = intArrayOf(70, 280, 281)
fun bangScores(s: FloatArray): Boolean {
    val yes = BANG.maxOf { s[it] }
    return yes >= 0.4f && yes > NOT_BANG.maxOf { s[it] }
}

/* Jedna epizoda: pucnjevi s manje od 10 min razmaka, dok je korisnik u istom kvartu (do 700 m). */
class Episode(val id: String, val start: Long) {
    var end = start; var n = 0; var near = 0; var maxDb = -200.0
    var lat = Double.NaN; var lon = Double.NaN    // gdje je slušao kad je bilo najglasnije (ne gdje je puklo)
    var told = false
    val worthTelling get() = near >= 1 || n >= 2  // jedan daleki prasak može biti i nešto drugo
}

class BangLog(private val newId: () -> String) {
    val episodes = ArrayList<Episode>()
    private var last = 0L

    /* db: razina okvira u dBFS. Mobiteli za prepoznavanje govora daju oko −36 dBFS pri 90 dB (Android CDD), pa je „blizu” od oko 92 dB. */
    fun add(at: Long, db: Double, lat: Double, lon: Double): Episode? {
        if (last > 0 && at - last < 250) return null   // odjek istog pucnja
        last = at
        val near = db >= NEAR_DB
        var e = episodes.lastOrNull()
        val moved = e != null && !e.lat.isNaN() && !lat.isNaN() && distance(e.lat, e.lon, lat, lon) > 700
        if (e == null || at - e.end > GAP || moved) { e = Episode(newId(), at); episodes.add(e) }
        e.end = at; e.n++; if (near) e.near++
        if (db > e.maxDb || e.lat.isNaN()) { e.maxDb = maxOf(db, e.maxDb); if (!lat.isNaN()) { e.lat = lat; e.lon = lon } }
        return e
    }

    companion object { const val NEAR_DB = -34.0; const val GAP = 10 * 60_000L }
}

/* ---------- udaljenost i smjer (isto kao public/js/bang-core.js) ---------- */
fun distance(aLat: Double, aLon: Double, bLat: Double, bLon: Double): Double {
    val r = Math.PI / 180; val dl = (bLat - aLat) * r; val dn = (bLon - aLon) * r
    val h = sin(dl / 2) * sin(dl / 2) + cos(aLat * r) * cos(bLat * r) * sin(dn / 2) * sin(dn / 2)
    return 2 * 6371000.0 * Math.asin(sqrt(h))
}
/* 0 = sjever, 1 = sjeveroistok … 7 = sjeverozapad */
fun compass(aLat: Double, aLon: Double, bLat: Double, bLon: Double): Int {
    val r = Math.PI / 180
    val y = sin((bLon - aLon) * r) * cos(bLat * r)
    val x = cos(aLat * r) * sin(bLat * r) - sin(aLat * r) * cos(bLat * r) * cos((bLon - aLon) * r)
    return ((Math.toDegrees(atan2(y, x)) + 360) / 45).roundToInt() % 8
}
/* područje za upit poslužitelju: kvadrat od 0,1° (oko 8 × 11 km), nikad točna lokacija */
fun tile(v: Double) = floor(v * 10 + 1e-9) / 10
/* područje „negdje oko mene” (oko 0,8 × 1,1 km) */
fun coarse(v: Double) = (v * 100).roundToInt() / 100.0

class Report(val id: String, val at: Long, val lat: Double, val lon: Double, val r: Int)
/* najbliža nova prijava unutar polumjera, najviše 30 min stara */
fun nearestNew(list: List<Report>, lat: Double, lon: Double, radius: Int, seen: Set<String>, now: Long): Report? =
    list.filter { it.id !in seen && now - it.at in -120_000L..30 * 60_000L && distance(lat, lon, it.lat, it.lon) <= radius + it.r }
        .minByOrNull { distance(lat, lon, it.lat, it.lon) }
