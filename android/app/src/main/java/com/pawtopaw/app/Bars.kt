package com.pawtopaw.app

import android.app.Activity
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/* Android 15 crta aplikaciju i ispod statusne i navigacijske trake: sadržaj odmaknemo od njih (i od tipkovnice), a ikone u trakama su tamne */
fun Activity.underBars(v: View) {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    @Suppress("DEPRECATION") run { window.statusBarColor = 0; window.navigationBarColor = 0 }
    WindowCompat.getInsetsController(window, v).apply { isAppearanceLightStatusBars = true; isAppearanceLightNavigationBars = true }
    ViewCompat.setOnApplyWindowInsetsListener(v) { b, i ->
        val s = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
        b.setPadding(s.left, s.top, s.right, s.bottom); WindowInsetsCompat.CONSUMED
    }
}
