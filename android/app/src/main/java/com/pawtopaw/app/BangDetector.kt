package com.pawtopaw.app

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.sin

/* Prvi korak prepoznavanja pucnja: nagli skok glasnoće (16 kHz, mono). Čisti Kotlin bez Androida, da se testira u CI-ju.
   Zvuk je samo u memoriji (kružni spremnik od 1,5 s) i ne sprema se. Isječak oko skoka zatim provjerava model
   (BangModel), koji odvaja petarde od laveža, koraka i vrata. Tako model radi samo kad je nešto naglo zazvučalo. */
class Candidate(val atMs: Long, val db: Double, val snr: Double, val window: FloatArray)

class BangDetector(private val onCandidate: (Candidate) -> Unit) {
    /* visokopropusni filtar 60 Hz: udari vjetra u mikrofon ne podižu razinu */
    private val b0: Double; private val a1: Double; private val a2: Double
    private var x1 = 0.0; private var x2 = 0.0; private var y1 = 0.0; private var y2 = 0.0
    init {
        val w = 2 * PI * 60 / RATE; val al = sin(w) / (2 * 0.7071); val a0 = 1 + al
        b0 = (1 + cos(w)) / 2 / a0; a1 = -2 * cos(w) / a0; a2 = (1 - al) / a0
    }
    private val pcm = FloatArray(150 * FRAME)
    private val e = DoubleArray(HIST)          // razine okvira od 10 ms (dBFS)
    private var samples = 0L; private var frames = 0L
    private var nIn = 0; private var sum = 0.0
    private var onset = -1L; private var bg = 0.0

    fun feed(buf: ShortArray, n: Int) {
        for (i in 0 until n) {
            val s = buf[i] / 32768.0
            pcm[(samples++ % pcm.size).toInt()] = s.toFloat()
            val y = b0 * (s - 2 * x1 + x2) - a1 * y1 - a2 * y2
            x2 = x1; x1 = s; y2 = y1; y1 = y; sum += y * y
            if (++nIn == FRAME) { frame(10 * log10(sum / FRAME + 1e-10)); nIn = 0; sum = 0.0 }
        }
    }

    private fun at(f: Long) = e[(f % HIST).toInt()]

    private fun frame(db: Double) {
        val f = frames++; e[(f % HIST).toInt()] = db
        if (f < BG + 4) return
        if (onset < 0) {
            if (db < MIN_DB || db - max(at(f - 2), at(f - 3)) < RISE) return
            val back = DoubleArray(BG) { at(f - 4 - it) }; back.sort()
            if (db - back[BG / 2] >= SNR) { onset = f; bg = back[BG / 2] }
        } else if (f - onset >= AFTER) {
            var peak = db; for (k in onset..onset + 4) peak = max(peak, at(k))
            val from = (onset - BEFORE) * FRAME
            val win = FloatArray(WINDOW) { pcm[((from + it) % pcm.size).toInt()] }
            onCandidate(Candidate(onset * 10, peak, peak - bg, win))
            onset = -1
        }
    }

    companion object {
        const val RATE = 16000; const val FRAME = 160
        const val WINDOW = 15600                          // 0,975 s: ulaz modela
        private const val HIST = 260; private const val BG = 100
        private const val BEFORE = 30L; private const val AFTER = 68L
        const val SNR = 12.0; const val RISE = 8.0; const val MIN_DB = -58.0

        /* tihi (daleki) pucanj pojačaj prije modela, najviše 30 puta */
        fun normalize(w: FloatArray): FloatArray {
            var p = 1e-6f; for (v in w) p = max(p, abs(v))
            val g = (0.5f / p).coerceIn(1f, 30f)
            return if (g == 1f) w else FloatArray(w.size) { w[it] * g }
        }
    }
}
