package com.pawtopaw.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_MY_PACKAGE_REPLACED) Updater.replaced(c)
        if (Store.auto(c)) WalkService.watch(c)
        if (Store.watchOnly(c) && Store.clickRun(c)) try { ClickerService.start(c) } catch (e: IllegalStateException) { android.util.Log.w("clicker", e) }
    }
}
