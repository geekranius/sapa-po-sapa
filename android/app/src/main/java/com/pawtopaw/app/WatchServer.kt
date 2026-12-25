package com.pawtopaw.app

import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.util.concurrent.Executors
import kotlin.concurrent.thread

/* Prima klikove s Garmin sata (garmin/). Garmin Connect na ovom mobitelu zahtjev aplikacije sa sata šalje na
   http://127.0.0.1:48732/clicker, pa ne treba Garminov SDK. Sluša samo na 127.0.0.1 i samo dok je kliker uključen.
   handle: vrati „ok”, „late” ili „nooff” (NE je isključen); k je „yes”, „no” ili „hi” (samo provjera veze).
   version: verzija aplikacije na satu; 0 su prve verzije, koje je ne šalju. */
class WatchServer(port: Int = PORT, private val version: (Int) -> Unit = {}, private val handle: (k: String, s: String, n: Long, t: Long) -> String) {
    private val socket = ServerSocket(port, 20, InetAddress.getByName("127.0.0.1"))
    private val pool = Executors.newFixedThreadPool(3)
    val port: Int get() = socket.localPort

    init { thread(name = "watch", isDaemon = true) { while (!socket.isClosed) try { val c = socket.accept(); pool.execute { serve(c) } } catch (_: Exception) {} } }

    private fun serve(c: Socket) = try {
        c.use {
            it.soTimeout = 3000
            val r = it.getInputStream().bufferedReader(Charsets.ISO_8859_1); val head = ArrayList<String>()
            while (head.size < 60) { val l = r.readLine() ?: break; if (l.isEmpty()) break; head.add(l) }
            val body = reply(head)
            val out = body ?: "{}"
            it.getOutputStream().apply { write("HTTP/1.1 ${if (body != null) "200 OK" else "404 Not Found"}\r\nContent-Type: application/json\r\nContent-Length: ${out.length}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n$out".toByteArray()); flush() }
        }
    } catch (_: Exception) {}

    private fun reply(head: List<String>): String? {
        val m = Regex("GET /clicker\\?(\\S+) HTTP/1\\..").matchEntire(head.firstOrNull() ?: return null) ?: return null
        /* web stranica otvorena u pregledniku ne smije klikati */
        if (head.any { it.startsWith("origin:", true) || it.startsWith("sec-fetch-", true) }) return null
        val q = m.groupValues[1].split("&").associate { it.substringBefore("=") to URLDecoder.decode(it.substringAfter("=", ""), "UTF-8") }
        val k = q["k"]?.takeIf { it == "yes" || it == "no" || it == "hi" } ?: return null
        val r = handle(k, q["s"] ?: return null, q["n"]?.toLongOrNull() ?: return null, q["t"]?.toLongOrNull() ?: return null)
        version(q["v"]?.toIntOrNull() ?: 0)
        return "{\"r\":\"$r\"}"
    }

    fun close() { try { socket.close() } catch (_: Exception) {}; pool.shutdown() }

    companion object { const val PORT = 48732 }
}
