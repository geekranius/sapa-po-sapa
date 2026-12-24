package com.pawtopaw.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_MY_PACKAGE_REPLACED) Updater.replaced(c)
        if (Store.keep(c)) WalkService.watch(c)
    }
}
