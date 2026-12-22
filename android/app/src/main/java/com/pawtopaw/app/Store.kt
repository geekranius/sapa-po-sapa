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

    /* zadnje pitanje ili odbijanje: da ne pita stalno */
    fun quietUntil(c: Context) = sp(c).getLong("quietUntil", 0L)
    fun setQuietUntil(c: Context, t: Long) = sp(c).edit().putLong("quietUntil", t).apply()
}
