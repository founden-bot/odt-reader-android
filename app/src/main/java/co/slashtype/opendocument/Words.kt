package co.slashtype.opendocument

import android.content.Context
import org.json.JSONObject

/**
 * The app's words in the reader's language: the English sentence is the key, assets/words/<language>.json holds what it says in that
 * language. push.py makes those files from the iPhone app's words and from android/words.json, and refuses a sentence without one.
 */
object Words {
    private var language = ""
    private var words: JSONObject? = null

    fun of(context: Context) {
        val l = context.resources.configuration.locales[0]
        val now = when (l.language) {
            "pt" -> "pt-BR"
            "zh" -> if (l.script == "Hant" || l.country in listOf("TW", "HK", "MO")) "zh-Hant" else "zh-Hans"
            else -> l.language
        }
        if (now == language) return
        language = now
        words = try { JSONObject(context.assets.open("words/$now.json").use { it.readBytes().toString(Charsets.UTF_8) }) } catch (e: Exception) { null }
    }
    fun say(english: String): String = words?.optString(english)?.takeIf { it.isNotEmpty() } ?: english
}

fun tr(english: String, value: String? = null): String = Words.say(english).let { if (value == null) it else it.replace("%@", value) }
