package com.pawtopaw.app

import android.content.Context
import org.tensorflow.lite.Interpreter
import java.nio.ByteBuffer
import java.nio.ByteOrder

/* Drugi korak: YAMNet (Google, Apache 2.0, assets/yamnet.tflite) na samom mobitelu kaže zvuči li isječak kao petarda,
   vatromet, pucanj ili eksplozija. Ulaz: 0,975 s, 16 kHz. Izlaz: 521 vrsta zvuka, 0–1. */
class BangModel(c: Context) : AutoCloseable {
    private val net: Interpreter
    private val out = Array(1) { FloatArray(521) }
    init {
        val b = c.assets.open("yamnet.tflite").use { it.readBytes() }
        net = Interpreter(ByteBuffer.allocateDirect(b.size).order(ByteOrder.nativeOrder()).apply { put(b); rewind() }, Interpreter.Options().setNumThreads(1))
    }
    fun isBang(window: FloatArray): Boolean {
        val b = ByteBuffer.allocateDirect(4 * window.size).order(ByteOrder.nativeOrder())
        for (v in BangDetector.normalize(window)) b.putFloat(v)
        b.rewind(); net.run(b, out)
        return bangScores(out[0])
    }
    override fun close() = net.close()
}
