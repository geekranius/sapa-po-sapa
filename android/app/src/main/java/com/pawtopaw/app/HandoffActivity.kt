package com.pawtopaw.app

import android.app.Activity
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
        val url = if (list.isEmpty()) "${BASE}/#setnja" else "${BASE}/#setnja&nw=" + list.joinToString(".")
        Store.clearPending(this)
        WalkService.cancelDone(this)
        launcher = TwaLauncher(this).also { it.launch(TrustedWebActivityIntentBuilder(Uri.parse(url)), null, null) { finish() } }
    }
    override fun onDestroy() { launcher?.destroy(); super.onDestroy() }
    companion object { const val BASE = "https://paw-to-paw.com" }
}
