package com.pawtopaw.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/* odgovor na obavijest „U šetnji sa psom?” (Ne) */
class ActionReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == WalkService.A_NO) {
            Store.setQuietUntil(c, System.currentTimeMillis() + 45 * 60_000L)
            WalkService.cancelAsk(c)
        }
    }
}
