package com.pawtopaw.app

/* Klik sa sata mora stići u pravom trenutku: zakašnjeli bi nagradio nešto drugo, pa se odbacuje.
   Satovi sata i mobitela nisu usklađeni. Zato pamtimo najbržu poruku od pokretanja aplikacije na satu i svaku
   sljedeću mjerimo prema njoj. Ista poruka (isti broj) ne klika dvaput. */
class WatchGate {
    private var session = ""
    private var best = Long.MAX_VALUE
    private var last = -1L

    /* s = pokretanje aplikacije na satu, n = redni broj, t = vrijeme na satu, now = vrijeme na mobitelu (ms) */
    fun fresh(s: String, n: Long, t: Long, now: Long): Boolean {
        if (s != session) { session = s; best = Long.MAX_VALUE; last = -1 }
        val again = n <= last; if (n > last) last = n
        best = minOf(best, now - t)
        return !again && now - t - best <= MAX_LATE
    }

    companion object { const val MAX_LATE = 1500L }
}
