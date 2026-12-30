package co.slashtype.opendocument.walk

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import org.junit.Test
import org.junit.runner.RunWith

/** The screens of the store's pictures, one language after the other (-e langs "de,fr"): the made-up documents of that language, in an app speaking it. */
@RunWith(AndroidJUnit4::class)
class Pictures : Person() {
    private var lang = "en"
    override val room get() = "pics/$lang"
    @Test fun all() {
        val wrong = mutableListOf<String>()
        for (one in (InstrumentationRegistry.getArguments().getString("langs") ?: "en").split(",")) {
            lang = one; shell("rm -rf /sdcard/Download/$room")
            try { screens() } catch (e: Throwable) { wrong += "$one: ${e.message}" }
        }
        if (wrong.isNotEmpty()) throw AssertionError(wrong.joinToString("\n"))
    }
    private fun web() { see(By.clazz("android.webkit.WebView"), "the document"); drawn(40); rest(2500) }
    private fun shot(name: String) { shell("mkdir -p /sdcard/Download/$room"); shell("screencap -p /sdcard/Download/$room/$name.png") }
    private fun screens() {
        anew(); shell("cmd locale set-app-locales $APP --user 0 --locales ${mapOf("zh-Hans" to "zh-Hans-CN", "zh-Hant" to "zh-Hant-TW")[lang] ?: lang}"); rest(500)
        send(listOf(sample("odt", lang), sample("ods", lang), sample("odp", lang))); web(); shot("text")
        phone.pressBack(); rest(1200); shot("list")
        val names = inst.context.assets.list("samples/$lang")!!
        fun open(ending: String) { see(By.text(names.first { it.endsWith(ending) }.substringBeforeLast('.')), ending).click(); web() }
        open("ods"); shot("sheet"); phone.pressBack(); rest(800)
        open("odp"); shot("slides"); phone.pressBack(); rest(800)
        open("odt"); val bar = phone.findObjects(By.clickable(true)).filter { it.visibleBounds.top < 400 }.maxBy { it.visibleBounds.right }; bar.click(); rest(1000); shot("menu")
        // The menu's first line is "Save as PDF…", whatever the language; Android's own window calls its button by the same name everywhere.
        phone.findObjects(By.pkg(APP).clickable(true)).minBy { it.visibleBounds.top }.click()
        see(By.res("android:id/button1"), "Android's own place to save", 60).click(); rest(3000)
        shell("find /sdcard/Download /sdcard/Documents -maxdepth 1 -name *.pdf -exec mv {} /sdcard/Download/$room/made.pdf ;")
        shell("am force-stop $APP")
    }
}
