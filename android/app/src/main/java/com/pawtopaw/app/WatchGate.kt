package com.pawtopaw.app

/* Klik sa sata mora stići u pravom trenutku: zakašnjeli bi nagradio nešto drugo, pa se odbacuje.
   Satovi sata i mobitela nisu usklađeni. Zato pamtimo najbržu poruku od pokretanja aplikacije na satu i svaku
   sljedeću mjerimo prema njoj, uz dopušten razlaz satova (DRIFT) jer aplikacija na satu zna biti otvorena danima. Ista poruka (isti broj) ne klika dvaput. */
class WatchGate {
    private var session = ""
    private var best = Long.MAX_VALUE
    private var last = -1L
    private var seen = 0L

    /* s = pokretanje aplikacije na satu, n = redni broj, t = vrijeme na satu, now = vrijeme na mobitelu (ms) */
    fun fresh(s: String, n: Long, t: Long, now: Long): Boolean {
        if (s != session) { session = s; best = Long.MAX_VALUE; last = -1; seen = now }
        val again = n <= last; if (n > last) last = n
        best = if (best == Long.MAX_VALUE) now - t else minOf(best + (now - seen) / DRIFT, now - t)
        seen = now
        return !again && now - t - best <= MAX_LATE
    }

    companion object { const val MAX_LATE = 1500L; const val DRIFT = 5000L /* 1 ms na 5 s */ }
}
