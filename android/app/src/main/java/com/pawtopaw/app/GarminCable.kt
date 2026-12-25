package com.pawtopaw.app

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbDevice
import android.hardware.usb.UsbDeviceConnection
import android.hardware.usb.UsbManager
import android.mtp.MtpConstants
import android.mtp.MtpDevice
import android.mtp.MtpObjectInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import java.io.Closeable
import java.io.File
import java.io.IOException
import java.io.StringReader
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Properties

/* Opis izdanja za satove: garmin.properties uz izdanje garmin-latest (piše ga garmin/watches-file.sh u CI-ju). */
class GarminRelease(val app: Int, private val sha: Map<String, String>, private val models: Map<String, String>) {
    fun sha256(model: String) = sha[model]
    /* zadnje dvije znamenke broja dijela su samo inačica istog sata */
    fun model(part: String) = models[part.substringBeforeLast('-')]

    companion object {
        fun parse(s: String): GarminRelease? {
            val p = Properties(); try { p.load(StringReader(s)) } catch (_: IllegalArgumentException) { return null }
            val app = p.getProperty("app")?.trim()?.toIntOrNull() ?: return null
            val sha = HashMap<String, String>(); val models = HashMap<String, String>()
            for (k in p.stringPropertyNames()) {
                val id = k.substringBefore('.'); if (!id.matches(Regex("[a-z0-9]+"))) continue
                if (k.endsWith(".sha256")) sha[id] = p.getProperty(k).trim().lowercase()
                if (k.endsWith(".parts")) p.getProperty(k).split(',').forEach { models[it.trim().substringBeforeLast('-')] = id }
            }
            return if (app > 0 && sha.isNotEmpty() && models.isNotEmpty()) GarminRelease(app, sha, models) else null
        }
        /* broj dijela i ime sata iz GARMIN/GarminDevice.xml (dio <Model>; dalje u datoteci su brojevi drugih dijelova) */
        fun watch(xml: String): Pair<String, String>? {
            val m = Regex("<Model>(.*?)</Model>", RegexOption.DOT_MATCHES_ALL).find(xml)?.groupValues?.get(1) ?: return null
            val part = Regex("<PartNumber>\\s*(006-B\\d+-\\d+)\\s*</PartNumber>").find(m)?.groupValues?.get(1) ?: return null
            return part to (Regex("<Description>([^<]*)</Description>").find(m)?.groupValues?.get(1)?.trim()?.take(60) ?: part)
        }
    }
}

/* mapa GARMIN na satu, bez obzira na to javlja li se sat kao MTP ili kao USB pohrana */
interface WatchFiles : Closeable {
    fun read(name: String): ByteArray?
    fun apps(): List<String>
    fun deleteApp(name: String)
    fun writeApp(name: String, data: ByteArray)
}

/* zašto kopiranje nije uspjelo; tekst za korisnika je u strings.xml */
class CableError(val text: Int, val arg: String = "") : IOException("$text $arg")

object GarminInstall {
    const val NAME = "PawKliker.prg"
    private val OURS = Regex("PawKliker.*\\.prg", RegexOption.IGNORE_CASE)

    /* sat se dira tek kad je prava datoteka preuzeta i provjerena; vraća ime sata */
    fun run(files: WatchFiles, release: GarminRelease, download: (String) -> ByteArray): String {
        val (part, name) = files.read("GarminDevice.xml")?.let { GarminRelease.watch(String(it)) } ?: throw CableError(R.string.gar_unreadable)
        val model = release.model(part) ?: throw CableError(R.string.gar_unsupported, name)
        val data = download("PawKliker-$model.prg")
        if (MessageDigest.getInstance("SHA-256").digest(data).joinToString("") { "%02x".format(it) } != release.sha256(model)) throw CableError(R.string.gar_offline)
        files.apps().filter(OURS::matches).forEach(files::deleteApp)   // i ručno kopirana PawKliker-<sat>.prg
        files.writeApp(NAME, data)
        return name
    }
}

/* MTP: većina današnjih satova (na Instinctu 2 uz USB Mode → MTP) */
class MtpFiles(private val mtp: MtpDevice, private val usb: UsbDeviceConnection, private val tmp: File) : WatchFiles {
    private var storage = 0
    private val garmin: Int
    private val apps: Int

    init {
        try {
            garmin = (mtp.storageIds ?: IntArray(0)).toList().firstNotNullOfOrNull { s -> storage = s; dir(-1, "GARMIN") } ?: throw CableError(R.string.gar_mode)
            apps = dir(garmin, "APPS") ?: throw CableError(R.string.gar_unreadable)
        } catch (e: Exception) { close(); throw e }
    }
    private fun list(parent: Int) = (mtp.getObjectHandles(storage, 0, parent) ?: IntArray(0)).toList().mapNotNull { mtp.getObjectInfo(it) }
    private fun dir(parent: Int, name: String) = list(parent).firstOrNull { it.format == MtpConstants.FORMAT_ASSOCIATION && it.name.equals(name, true) }?.objectHandle

    override fun read(name: String) = list(garmin).firstOrNull { it.name.equals(name, true) && it.compressedSize in 1..1_000_000 }?.let { mtp.getObject(it.objectHandle, it.compressedSize) }
    override fun apps() = list(apps).map { it.name }
    override fun deleteApp(name: String) { list(apps).filter { it.name == name }.forEach { if (!mtp.deleteObject(it.objectHandle)) throw IOException("delete") } }
    override fun writeApp(name: String, data: ByteArray) {
        val info = MtpObjectInfo.Builder().setStorageId(storage).setParent(apps).setName(name).setFormat(MtpConstants.FORMAT_UNDEFINED).setCompressedSize(data.size.toLong()).build()
        val made = mtp.sendObjectInfo(info) ?: throw IOException("sendObjectInfo")
        tmp.writeBytes(data)
        try {
            val ok = ParcelFileDescriptor.open(tmp, ParcelFileDescriptor.MODE_READ_ONLY).use { mtp.sendObject(made.objectHandle, data.size.toLong(), it) }
            if (!ok) { mtp.deleteObject(made.objectHandle); throw IOException("sendObject") }   // bez napola prepisane aplikacije
        } finally { tmp.delete() }
    }
    override fun close() { mtp.close(); usb.close() }
}

/* koja je mapa GARMIN, a koja APPS, kad korisnik odabere korijen sata ili GARMIN; id-ovi su iz sustavskog izbora („ABCD-1234:GARMIN/APPS”) */
object GarminFolders {
    class Doc(val id: String, val name: String, val dir: Boolean)
    fun find(top: String, list: (String) -> List<Doc>): Pair<String, String> {
        fun dir(id: String, name: String) = list(id).firstOrNull { it.dir && it.name.equals(name, true) }?.id
        dir(top, "APPS")?.let { return top to it }
        val name = top.substringAfterLast('/').substringAfterLast(':')
        /* iz APPS se ne vidi GarminDevice.xml, a bez njega ne znamo koji je sat */
        if (name.equals("APPS", true)) throw CableError(R.string.gar_apps)
        val g = dir(top, "GARMIN"); val a = g?.let { dir(it, "APPS") }
        if (g == null || a == null) throw CableError(R.string.gar_wrong, name.ifEmpty { "USB" })
        return g to a
    }
}

/* USB pohrana (Instinct 2 u nekim postavkama, Forerunner 55…): korisnik u sustavskom prozoru jednom odabere mapu GARMIN */
class TreeFiles(private val c: Context, private val tree: Uri) : WatchFiles {
    private val garmin: String
    private val apps: String

    init {
        val f = GarminFolders.find(DocumentsContract.getTreeDocumentId(tree), ::list); garmin = f.first; apps = f.second
    }
    private fun uri(id: String) = DocumentsContract.buildDocumentUriUsingTree(tree, id)
    private fun list(id: String): List<GarminFolders.Doc> {
        val l = ArrayList<GarminFolders.Doc>(); val cols = arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE)
        c.contentResolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, id), cols, null, null, null)?.use { while (it.moveToNext()) l.add(GarminFolders.Doc(it.getString(0), it.getString(1).orEmpty(), it.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR)) }
        return l
    }

    override fun read(name: String) = list(garmin).firstOrNull { it.name.equals(name, true) }?.let { d -> c.contentResolver.openInputStream(uri(d.id))?.use { it.readBytes() } }
    override fun apps() = list(apps).map { it.name }
    override fun deleteApp(name: String) { list(apps).filter { it.name == name }.forEach { if (!DocumentsContract.deleteDocument(c.contentResolver, uri(it.id))) throw IOException("delete") } }
    override fun writeApp(name: String, data: ByteArray) {
        val made = DocumentsContract.createDocument(c.contentResolver, uri(apps), "application/octet-stream", name) ?: throw IOException("create")
        val out = c.contentResolver.openFileDescriptor(made, "w") ?: throw IOException("open")
        out.use { f -> java.io.FileOutputStream(f.fileDescriptor).use { it.write(data); try { f.fileDescriptor.sync() } catch (_: java.io.SyncFailedException) {} } }   // na satu prije nego što korisnik odspoji kabel
    }
    override fun close() {}
}

/* Instalacija i nadogradnja klikera na Garmin satu kabelom: sat → USB-C prilagodnik → mobitel. Radi samo na dodir korisnika. */
object GarminCable {
    private const val VENDOR = 0x091E
    @Volatile var busy = false; private set
    @Volatile var done = false; private set
    @Volatile var text = 0; private set       // poruka ispod gumba
    @Volatile var arg = ""; private set
    var onChange: (() -> Unit)? = null
    private val main = Handler(Looper.getMainLooper())

    private fun say(t: Int, a: String = "", work: Boolean = false, ok: Boolean = false) { text = t; arg = a; busy = work; done = ok; main.post { onChange?.invoke() } }

    /* javlja li se sat sa starijom verzijom od zadnje poznate (−1 = još se nije javio) */
    fun outdated(c: Context) = Store.watchApp(c).let { it >= 0 && it < Store.garminApp(c) }

    private fun has(d: UsbDevice, kind: Int) = (0 until d.interfaceCount).any { d.getInterface(it).interfaceClass == kind }

    /* pick: otvara sustavski izbor mape, za satove koji se javljaju kao USB pohrana */
    fun start(c: Context, pick: (() -> Unit)? = null) {
        if (busy) return
        val um = c.getSystemService(Context.USB_SERVICE) as UsbManager
        val d = um.deviceList.values.firstOrNull { it.vendorId == VENDOR } ?: return say(R.string.gar_none)
        if (has(d, UsbConstants.USB_CLASS_MASS_STORAGE)) {
            val known = Store.garminTree(c)?.let(Uri::parse)
            /* dopuštenje iz prošle uspješne instalacije: nadogradnja ne pita ponovno za mapu */
            if (known != null && c.contentResolver.persistedUriPermissions.any { it.uri == known && it.isWritePermission }) work(c.applicationContext, known)
            else if (pick != null) { say(R.string.gar_folder, work = false, ok = true); pick() }
            return
        }
        if (!um.hasPermission(d)) {
            say(0)
            /* sustav u namjeru upisuje odgovor, zato mora biti promjenjiva; cilj je izričito naš prijamnik */
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            um.requestPermission(d, PendingIntent.getBroadcast(c, 30, Intent(c, UsbReceiver::class.java), flags)); return
        }
        val app = c.applicationContext
        work(app) {
            val usb = um.openDevice(d) ?: throw CableError(R.string.gar_mode)
            val mtp = MtpDevice(d)
            if (!mtp.open(usb)) { usb.close(); throw CableError(R.string.gar_mode) }
            MtpFiles(mtp, usb, File(app.cacheDir, "sat.prg"))
        }
    }
    fun folder(c: Context, tree: Uri) { if (!busy) work(c.applicationContext, tree) }
    fun noFolder() = say(R.string.gar_nofolder)
    private fun work(c: Context, tree: Uri) = work(c, tree) { TreeFiles(c, tree) }
    fun refused() = say(R.string.gar_refused)

    private fun work(c: Context, tree: Uri? = null, open: () -> WatchFiles) {
        say(R.string.gar_working, work = true)
        Thread {
            try {
                val r = release(c)
                val name = open().use { GarminInstall.run(it, r) { f -> get(c, f) } }
                Store.setWatchApp(c, r.app); if (tree != null) remember(c, tree); say(R.string.gar_done, name, ok = true)
            } catch (e: Exception) {
                android.util.Log.w("garmin", e); if (tree != null) Store.setGarminTree(c, null)   // idući put opet pitaj za mapu
                if (e is CableError) say(e.text, e.arg) else say(R.string.gar_failed, (e.message ?: e.javaClass.simpleName).take(80))
            }
        }.start()
    }
    private fun remember(c: Context, tree: Uri) {
        try { c.contentResolver.takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION); Store.setGarminTree(c, tree.toString()) }
        catch (e: SecurityException) { android.util.Log.w("garmin", e) }
    }

    private fun release(c: Context): GarminRelease {
        val r = GarminRelease.parse(String(get(c, "garmin.properties"))) ?: throw CableError(R.string.gar_offline)
        Store.setGarminApp(c, r.app); return r
    }
    private fun get(c: Context, file: String): ByteArray {
        try {
            val u = URL(c.getString(R.string.garmin_base) + "/" + file).openConnection() as HttpURLConnection
            u.connectTimeout = 15_000; u.readTimeout = 30_000; u.useCaches = false
            try { if (u.responseCode != 200) throw IOException("HTTP ${u.responseCode}"); return u.inputStream.use { it.readBytes() } } finally { u.disconnect() }
        } catch (e: IOException) { android.util.Log.w("garmin", e); throw CableError(R.string.gar_offline) }
    }
    /* najviše jednom dnevno, i samo ako se sat već javio */
    fun check(c: Context) {
        val now = System.currentTimeMillis(); if (Store.watchApp(c) < 0 || now - Store.garminAt(c) in 0..24 * 3600_000L) return
        Store.setGarminAt(c, now); val app = c.applicationContext
        Thread { try { release(app); main.post { onChange?.invoke() } } catch (_: CableError) {} }.start()
    }
}

/* odgovor na pitanje sustava smije li aplikacija koristiti spojeni sat */
class UsbReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = if (i.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)) GarminCable.start(c) else GarminCable.refused()
}
