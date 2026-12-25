package com.pawtopaw.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/* Postavke, mjesta i šetnje koje čekaju predaju web aplikaciji. Sve ostaje na mobitelu (SharedPreferences). */
data class Place(val name: String, val lat: Double, val lon: Double, val radius: Int, val quiet: Boolean)

object Store {
    private fun sp(c: Context) = c.getSharedPreferences("paw", Context.MODE_PRIVATE)

    fun auto(c: Context) = sp(c).getBoolean("auto", false)
    fun setAuto(c: Context, on: Boolean) = sp(c).edit().putBoolean("auto", on).apply()

    fun places(c: Context): List<Place> {
        val a = JSONArray(sp(c).getString("places", "[]"))
        return (0 until a.length()).map { i -> a.getJSONObject(i).let { Place(it.getString("n"), it.getDouble("lat"), it.getDouble("lon"), it.optInt("r", 150), it.optBoolean("q", false)) } }
    }
    fun savePlaces(c: Context, list: List<Place>) {
        val a = JSONArray(); list.forEach { a.put(JSONObject().put("n", it.name).put("lat", it.lat).put("lon", it.lon).put("r", it.radius).put("q", it.quiet)) }
        sp(c).edit().putString("places", a.toString()).apply()
    }

    fun pending(c: Context): List<String> {
        val a = JSONArray(sp(c).getString("pending", "[]")); return (0 until a.length()).map { a.getString(it) }
    }
    fun addPending(c: Context, payload: String) {
        val l = pending(c).toMutableList(); l.add(payload); while (l.size > 20) l.removeAt(0)
        sp(c).edit().putString("pending", JSONArray(l).toString()).apply()
    }
    fun clearPending(c: Context) = sp(c).edit().putString("pending", "[]").apply()

    fun clickSound(c: Context) = sp(c).getString("clickSound", "box")!!
    fun setClickSound(c: Context, id: String) = sp(c).edit().putString("clickSound", id).apply()

    /* drugi kliker, NE: uključen, zvuk i glasnoća u postocima glasnoće DA */
    fun noOn(c: Context) = sp(c).getBoolean("noOn", false)
    fun setNoOn(c: Context, on: Boolean) = sp(c).edit().putBoolean("noOn", on).apply()
    /* DA i NE nikad ne zvuče isto */
    fun noSound(c: Context): String { val n = sp(c).getString("noSound", "nope")!!; val y = clickSound(c); return if (n != y) n else if (y == "nope") "low" else "nope" }
    fun setNoSound(c: Context, id: String) = sp(c).edit().putString("noSound", id).apply()
    fun noVol(c: Context) = sp(c).getInt("noVol", 60)
    fun setNoVol(c: Context, v: Int) = sp(c).edit().putInt("noVol", v).apply()

    /* koji kliker okida tipka („up”, „down”, „play”, „next”, „prev”) */
    fun clickKey(c: Context, key: String) = ClickKeys.kind(noOn(c), sp(c).getString("clickKey_$key", null), key)
    fun setClickKey(c: Context, key: String, kind: String) = sp(c).edit().putString("clickKey_$key", kind).apply()

    /* samo Garmin sat: tipke mobitela ne klikaju, a kliker ostaje uključen dok ga korisnik ne isključi (i nakon paljenja mobitela) */
    fun watchOnly(c: Context) = sp(c).getBoolean("watchOnly", false)
    fun setWatchOnly(c: Context, on: Boolean) = sp(c).edit().putBoolean("watchOnly", on).apply()
    fun clickRun(c: Context) = sp(c).getBoolean("clickRun", false)
    fun setClickRun(c: Context, on: Boolean) = sp(c).edit().putBoolean("clickRun", on).apply()

    /* aplikacija na Garmin satu: verzija koja se zadnja javila (−1 = nijedna) i najnovija u izdanju */
    fun watchApp(c: Context) = sp(c).getInt("watchApp", -1)
    fun setWatchApp(c: Context, v: Int) = sp(c).edit().putInt("watchApp", v).apply()
    fun garminApp(c: Context) = sp(c).getInt("garminApp", 0)
    fun setGarminApp(c: Context, v: Int) = sp(c).edit().putInt("garminApp", v).apply()
    fun garminTree(c: Context) = sp(c).getString("garminTree", null)       // odabrana mapa GARMIN na satu
    fun setGarminTree(c: Context, uri: String?) = sp(c).edit().putString("garminTree", uri).apply()
    fun garminAt(c: Context) = sp(c).getLong("garminAt", 0L)
    fun setGarminAt(c: Context, t: Long) = sp(c).edit().putLong("garminAt", t).apply()

    /* glasnoća klikera (razina medija); −1 dok je korisnik ne postavi */
    fun clickVol(c: Context) = sp(c).getInt("clickVol", -1)
    fun setClickVol(c: Context, v: Int) = sp(c).edit().putInt("clickVol", v).apply()

    /* ---------- pucnjava ---------- */
    fun listen(c: Context) = sp(c).getBoolean("listen", false)            // slušaj uz svaku šetnju
    fun setListen(c: Context, on: Boolean) = sp(c).edit().putBoolean("listen", on).apply()

    /* epizode koje je mobitel čuo i čekaju web aplikaciju (najviše 20, ista se dopunjuje) */
    private fun bangMap(c: Context) = JSONObject(sp(c).getString("bangs", "{}")!!)
    fun putBang(c: Context, id: String, j: JSONObject) {
        val m = bangMap(c).put(id, j); val k = m.keys().asSequence().toList(); if (k.size > 20) k.sortedBy { m.getJSONObject(it).getLong("start") }.take(k.size - 20).forEach { m.remove(it) }
        sp(c).edit().putString("bangs", m.toString()).apply()
    }
    fun bangs(c: Context): List<JSONObject> { val m = bangMap(c); return m.keys().asSequence().map { m.getJSONObject(it) }.sortedBy { it.getLong("start") }.toList() }
    fun clearBangs(c: Context) = sp(c).edit().putString("bangs", "{}").apply()

    /* ---------- nadogradnja aplikacije ---------- */
    fun update(c: Context) = sp(c).getString("upd", "")!!                 // opis zadnjeg poznatog izdanja
    fun setUpdate(c: Context, s: String) = sp(c).edit().putString("upd", s).apply()
    fun updateAt(c: Context) = sp(c).getLong("updAt", 0L)
    fun setUpdateAt(c: Context, t: Long) = sp(c).edit().putLong("updAt", t).apply()
    fun updateTold(c: Context) = sp(c).getLong("updTold", 0L)
    fun setUpdateTold(c: Context, code: Long) = sp(c).edit().putLong("updTold", code).apply()
    /* korisnik je otišao u postavke dopustiti nadogradnju; na disku jer Android nakon dopuštenja često ugasi aplikaciju */
    fun installAfter(c: Context) = System.currentTimeMillis() - sp(c).getLong("installAfter", 0L) in 0..10 * 60_000L
    fun setInstallAfter(c: Context, on: Boolean) { sp(c).edit().putLong("installAfter", if (on) System.currentTimeMillis() else 0L).commit() }
    /* sesija instalacije na ovom mobitelu ne radi: nadogradnja ide preko sustavskog programa za instalaciju */
    fun viaSystem(c: Context) = sp(c).getBoolean("viaSystem", false)
    fun setViaSystem(c: Context, on: Boolean) = sp(c).edit().putBoolean("viaSystem", on).apply()
    fun updating(c: Context) = sp(c).getBoolean("updating", false)
    fun setUpdating(c: Context, on: Boolean) { sp(c).edit().putBoolean("updating", on).commit() }   // odmah na disk: sustav uskoro gasi aplikaciju

    /* zadnje pitanje ili odbijanje: da ne pita stalno */
    fun quietUntil(c: Context) = sp(c).getLong("quietUntil", 0L)
    fun setQuietUntil(c: Context, t: Long) = sp(c).edit().putLong("quietUntil", t).apply()
}
