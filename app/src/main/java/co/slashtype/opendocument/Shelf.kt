package co.slashtype.opendocument

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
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
    /** The document came from a tap in another app, so going back leads there. */
    var outside = false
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

    suspend fun open(uris: List<Uri>) {
        if (uris.isEmpty()) return
        reading = true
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
                val same = withContext(Dispatchers.IO) { items.firstOrNull { it.file.nameWithoutExtension == file.nameWithoutExtension && it.file.length() == file.length() && it.file.readBytes().contentEquals(file.readBytes()) } }
                if (same != null) { place.deleteRecursively(); new += same; continue }
                val open = withContext(Dispatchers.IO) { OpenFile(file) }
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
        if (new.isNotEmpty()) Rating.worked(context, new.size)
        items.removeAll { old -> new.any { it.id == old.id } }
        items.addAll(0, new)
        refused = wrong; locked = shut; reading = false
        new.firstOrNull()?.let { shown = it }
    }

    fun delete(item: Item) {
        File(folder, item.id).deleteRecursively()
        items.remove(item)
        if (shown?.id == item.id) shown = null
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
            return when { clean.isEmpty() -> "Document"; clean.length > 120 -> clean.take(110) + clean.substring(clean.lastIndexOf('.').coerceIn(clean.length - 6, clean.length)); else -> clean }
        }
        private fun plain(text: String) = Normalizer.normalize(text, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+"), "").lowercase()
    }
}
