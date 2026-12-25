package com.pawtopaw.app

import android.annotation.SuppressLint
import android.app.Activity
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/* Mjesto na karti (OpenStreetMap, Leaflet iz assets/): dodir postavi središte, klizač polumjer, „pitaj” / „ne pitaj”.
   Stranica se poslužuje s https://appassets.androidplatform.net, da OpenStreetMap dobije ispravan Referer. */
class PlaceMapActivity : Activity() {
    private var edit = -1

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        edit = intent.getIntExtra("edit", -1)
        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        val web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? = loader.shouldInterceptRequest(r.url)
        }
        web.addJavascriptInterface(Bridge(), "Android")
        /* WebView zanemaruje vlastiti razmak, zato je u okviru */
        val box = android.widget.FrameLayout(this).apply { setBackgroundColor(android.graphics.Color.WHITE); addView(web) }
        setContentView(box); underBars(box)

        val ps = Store.places(this)
        val others = JSONArray()
        ps.forEachIndexed { i, p -> if (i != edit) others.put(JSONObject().put("n", p.name).put("lat", p.lat).put("lon", p.lon).put("r", p.radius).put("q", p.quiet)) }
        val u = Uri.parse("https://appassets.androidplatform.net/assets/map.html").buildUpon()
            .appendQueryParameter("hr", if (Locale.getDefault().language == "hr") "1" else "0")
            .appendQueryParameter("places", others.toString())
        if (intent.hasExtra("lat")) u.appendQueryParameter("lat", intent.getDoubleExtra("lat", 0.0).toString()).appendQueryParameter("lon", intent.getDoubleExtra("lon", 0.0).toString())
        ps.getOrNull(edit)?.let { p ->
            u.appendQueryParameter("elat", p.lat.toString()).appendQueryParameter("elon", p.lon.toString())
                .appendQueryParameter("er", p.radius.toString()).appendQueryParameter("en", p.name).appendQueryParameter("quiet", if (p.quiet) "1" else "0")
        }
        web.loadUrl(u.build().toString())
    }

    inner class Bridge {
        @JavascriptInterface
        fun save(name: String, lat: Double, lon: Double, radius: Int, quiet: Boolean) {
            runOnUiThread {
                val c = this@PlaceMapActivity
                val p = Place(name.ifBlank { "%.4f, %.4f".format(lat, lon) }, lat, lon, radius.coerceIn(30, 2000), quiet)
                val l = Store.places(c).toMutableList()
                if (edit in l.indices) l[edit] = p else l.add(p)
                Store.savePlaces(c, l); finish()
            }
        }
    }
}
