package com.pawtopaw.app

import android.app.Activity
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.browser.trusted.TrustedWebActivityIntentBuilder
import com.google.androidbrowserhelper.trusted.TwaLauncher

/* Predaje šetnje web aplikaciji: otvara paw-to-paw.com (Chrome, isti podaci kao instalirana aplikacija) s podacima u adresi iza #.
   Web aplikacija ih uveze i prepozna duplikate po id-u, pa ponovno slanje ne smeta. */
class HandoffActivity : Activity() {
    private var launcher: TwaLauncher? = null
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val list = Store.pending(this)
        val heard = Store.bangs(this)
        val url = "${BASE}/#" + (if (intent.getBooleanExtra("bangs", false)) "pucnjava" else "setnja") +
            (if (list.isEmpty()) "" else "&nw=" + list.joinToString(".")) + (if (heard.isEmpty()) "" else "&bang=" + heard.joinToString(".") { pack(it) })
        Store.clearPending(this); Store.clearBangs(this)
        WalkService.cancelDone(this); WalkService.nm(this).cancel(ListenService.N_HEARD)
        launcher = TwaLauncher(this).also { it.launch(TrustedWebActivityIntentBuilder(Uri.parse(url)), null, null) { finish() } }
    }
    override fun onDestroy() { launcher?.destroy(); super.onDestroy() }
    companion object { const val BASE = "https://paw-to-paw.com"
        /* otvara stranicu Pucnjava s bilješkom o onome što je mobitel čuo */
        fun bangs(c: Context): PendingIntent = PendingIntent.getActivity(c, 5, Intent(c, HandoffActivity::class.java).putExtra("bangs", true), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
}
