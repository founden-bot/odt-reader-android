package co.slashtype.opendocument

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.text.Normalizer
import java.util.UUID

/** The documents opened on this phone. Each file is kept in the app's own folder, left out of backups, until the person deletes it. */
class Shelf private constructor(private val context: Context) {
    class Item(val id: String, val file: File, val kind: Kind, val title: String, val words: String) {
        val name: String = file.nameWithoutExtension
        val ending: String = file.extension.uppercase()
        private val all = plain("${file.name}\n$title\n$words")
        val line: String = words.lineSequence().firstOrNull { it.isNotBlank() }?.trim().orEmpty()
        /** Every word somebody looks for stands in the name, the title or the text. */
        fun matches(asked: String) = plain(asked).split(Regex("\\s+")).filter { it.isNotEmpty() }.all { it in all }
    }

    val items = mutableStateListOf<Item>()
    var reading by mutableStateOf(false)
        private set
    var shown by mutableStateOf<Item?>(null)
        private set
    /** The document came from a tap in another app, so going back leads there. */
    var outside = false
        private set
    // A mail app can hand us the next attachment before the first one has arrived. Keep each file,
    // but only the most recent choice may set the page, its Back destination and any error.
    private val imports = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val writer = Mutex()
    private var choice = 0L

    fun show(item: Item?, fromMail: Boolean = false) {
        choice++
        reading = false
        shown = item
        outside = fromMail
    }

    /** The files of the last try that could not be opened, and those that ask for a password. */
    var refused by mutableStateOf<List<String>>(emptyList())
    var locked by mutableStateOf<List<String>>(emptyList())
    private val folder = File(context.filesDir, "documents").apply { mkdirs() }

    init {
        File(context.cacheDir, "out").deleteRecursively()
        // Each file has a folder of its own, named by the moment it came, so the newest stand first and a file's name stays the sender's.
        items += folder.listFiles().orEmpty().sortedByDescending { it.name }.mapNotNull { one ->
            try {
                val about = JSONObject(File(one, ABOUT).readText())
                Item(one.name, one.listFiles()!!.first { it.name != ABOUT }, Kind.of(about.getString("kind")), about.optString("title"), about.optString("words"))
            } catch (e: Exception) { null }
        }
    }

    fun open(uris: List<Uri>, fromMail: Boolean = false) {
        if (uris.isEmpty()) return
        val request = ++choice
        refused = emptyList()
        locked = emptyList()
        reading = true
        imports.launch {
            try {
                writer.withLock { add(uris.distinct(), request, fromMail) }
            } finally {
                if (request == choice) reading = false
            }
        }
    }

    private suspend fun add(uris: List<Uri>, request: Long, fromMail: Boolean) {
        val new = mutableListOf<Item>(); val wrong = mutableListOf<String>(); val shut = mutableListOf<String>()
        for ((n, uri) in uris.withIndex()) {
            var name = uri.lastPathSegment?.substringAfterLast('/') ?: "Document"
            val id = "%015d-%04d".format(System.currentTimeMillis(), 9999 - n); val place = File(folder, id)
            try {
                val file = withContext(Dispatchers.IO) {
                    if (uri.scheme == "content") context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0)?.let { said -> name = said } }
                    place.mkdirs()
                    File(place, fileName(name)).also { to -> (context.contentResolver.openInputStream(uri) ?: throw Other()).use { from -> to.outputStream().use { from.copyTo(it) } } }
                }
                // The same file again shows the one that is there.
                val candidates = items.toList() + new
                val same = withContext(Dispatchers.IO) { candidates.firstOrNull { it.file.nameWithoutExtension == file.nameWithoutExtension && it.file.length() == file.length() && it.file.readBytes().contentEquals(file.readBytes()) } }
                if (same != null && same.file.exists()) { place.deleteRecursively(); if (same !in new) new += same; continue }
                val open = OpenFile.acquire(file)
                val rich = open.rich != null; val page = try { Engine.read(context, open) } finally { open.close() }
                val words = page.text.take(60_000)
                new += withContext(Dispatchers.IO) {
                    // An attachment that lost its ending on the way gets the one its content has.
                    val right = if (file.extension.lowercase() in ENDINGS) file else File(place, file.name + when (page.kind) { Kind.TEXT -> if (rich) ".rtf" else ".odt"; Kind.SHEET -> ".ods"; Kind.SLIDES -> ".odp" }).also { file.renameTo(it) }
                    File(place, ABOUT).writeText(JSONObject().put("kind", page.kind.id).put("title", page.title).put("words", words).toString())
                    Item(id, right, page.kind, page.title, words)
                }
            } catch (e: Locked) { place.deleteRecursively(); shut += name
            } catch (e: Exception) { place.deleteRecursively(); wrong += name }
        }
        new.removeAll { !it.file.exists() }
        if (new.isNotEmpty()) Rating.worked(context, new.size)
        items.removeAll { old -> new.any { it.id == old.id } }
        items.addAll(0, new)
        if (request != choice) return
        refused = wrong; locked = shut
        new.firstOrNull()?.let { show(it, fromMail) }
    }

    fun delete(item: Item) {
        File(folder, item.id).deleteRecursively()
        items.remove(item)
        if (shown?.id == item.id) show(null)
    }

    fun address(file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    /** What is handed to another app is written here first and cleared at the next start. */
    fun outbox() = File(context.cacheDir, "out/${UUID.randomUUID()}").apply { mkdirs() }

    companion object {
        private const val ABOUT = "about.json"
        val ENDINGS = listOf("odt", "ott", "ods", "ots", "odp", "otp", "odg", "otg", "fodt", "fods", "fodp", "fodg", "rtf", "doc")
        @Volatile private var one: Shelf? = null
        fun of(context: Context): Shelf = one ?: synchronized(this) { one ?: Shelf(context.applicationContext).also { one = it } }
        /** A name every place a file is saved to can hold. */
        fun fileName(name: String): String {
            val clean = name.replace(Regex("[/\\\\:*?\"<>|\\p{Cntrl}]+"), " ").trim(' ', '.')
            if (clean.isEmpty()) return "Document"
            if (clean.length <= 120 && clean.toByteArray().size <= 235) return clean
            val ext = clean.lastIndexOf('.').takeIf { it > 0 && clean.length - it <= 6 }?.let { clean.substring(it) }.orEmpty()
            val base = clean.dropLast(ext.length)
            var end = minOf(base.length, 110)
            while (end > 0 && (base[end - 1].isHighSurrogate() || base.take(end).toByteArray().size > 210)) end--
            return base.take(end) + ext
        }
        /** Shorten once, before numbering. Otherwise a shared long prefix can swallow every suffix. */
        fun sheetName(base: String, names: MutableSet<String>): String {
            val stem = fileName("$base.csv").removeSuffix(".csv")
            var n = 1
            var name = "$stem.csv"
            while (!names.add(name.lowercase())) name = "$stem ${++n}.csv"
            return name
        }
        private fun plain(text: String) = Normalizer.normalize(text, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+"), "").lowercase()
    }
}
