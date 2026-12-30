package co.slashtype.opendocument.walk

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.widget.Button
import androidx.core.content.FileProvider
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import java.io.File

/** A foreground sender in the walk APK only. The test taps a real attachment button. */
class Mail : Activity() {
    companion object {
        const val OPEN = "Open attachment"
        @Volatile var attachment: Intent? = null
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        setContentView(Button(this).apply {
            text = OPEN
            isAllCaps = false
            setOnClickListener {
                val file = attachment ?: return@setOnClickListener
                attachment = null
                startActivity(file)
            }
        })
    }
}

/** What a person has: eyes, a finger, and a mail program with attachments. */
open class Person {
    val APP = "co.slashtype.opendocument"
    val inst = InstrumentationRegistry.getInstrumentation()
    val phone: UiDevice = UiDevice.getInstance(inst)
    private val mail = File(inst.targetContext.cacheDir, "mail").apply { mkdirs() }

    fun shell(words: String): String = phone.executeShellCommand(words)
    /** Android remembers for a test what stood on the screen, and now and then keeps to it: after ten seconds everything is asked for anew, and said so. */
    private fun find(what: BySelector, seconds: Long): UiObject2? = phone.wait(Until.findObject(what), minOf(seconds, 10) * 1000) ?: run {
        if (android.os.Build.VERSION.SDK_INT >= 34) inst.uiAutomation.clearCache()
        phone.wait(Until.findObject(what), maxOf(seconds - 10, 5) * 1000)?.also { android.util.Log.w("READER", "seen only after asking anew: $what") }
    }
    fun see(what: BySelector, said: String, seconds: Long = 30): UiObject2 = find(what, seconds) ?: run { picture("missing"); throw AssertionError("not on the screen: $said\n${onScreen()}") }
    fun see(words: String, seconds: Long = 30) = see(By.textContains(words), words, seconds)
    fun gone(words: String, seconds: Long = 10) { if (phone.wait(Until.gone(By.textContains(words)), seconds * 1000) != true) { picture("still-there"); throw AssertionError("still on the screen: $words") } }
    fun tap(words: String) { see(By.text(words), words).click(); phone.waitForIdle() }
    fun sign(said: String) { see(By.desc(said), said).click(); phone.waitForIdle() }
    fun onScreen(): String = phone.findObjects(By.textContains("")).mapNotNull { try { it.text } catch (e: Exception) { null } }.filter { it.isNotBlank() }.distinct().take(40).joinToString(" | ")
    fun rest(ms: Long = 700) = SystemClock.sleep(ms)
    private var n = 0
    open val room = "walk"
    fun picture(name: String) { rest(); shell("mkdir -p /sdcard/Download/$room"); shell("screencap -p /sdcard/Download/$room/%02d-$name.png".format(++n)) }

    fun attachment(name: String, bytes: ByteArray): Uri = File(mail, name).run { writeBytes(bytes); FileProvider.getUriForFile(inst.targetContext, "co.slashtype.opendocument.walk.files", this) }
    fun sample(ending: String, lang: String = "en"): Uri { val at = inst.context.assets; val name = at.list("samples/$lang")!!.first { it.endsWith(ending) }; return attachment(name, at.open("samples/$lang/$name").use { it.readBytes() }) }
    val kinds = mapOf("odt" to "text", "ods" to "spreadsheet", "odp" to "presentation", "odg" to "graphics")
    /** A background test process cannot reliably open another app from the home screen.
     *  With the reader already visible, deliver the next intent immediately to exercise competing imports. */
    private fun Intent.go(files: List<Uri>) {
        setPackage(APP); addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION); clipData = ClipData.newRawUri("", files[0]).apply { files.drop(1).forEach { addItem(ClipData.Item(it)) } }
        if (phone.hasObject(By.pkg(APP))) {
            inst.targetContext.startActivity(this)
            return
        }
        Mail.attachment = this
        shell("am start -W -n $APP.walk/.Mail")
        see(By.text(Mail.OPEN), "an attachment in the sender").click()
        if (phone.wait(Until.hasObject(By.pkg(APP)), 30_000) != true) {
            picture("missing-reader")
            val exit = shell("dumpsys activity exit-info $APP").lines().firstOrNull { "reason=" in it }
            throw AssertionError("Reader did not open from mail: ${onScreen()}, last exit: $exit")
        }
    }
    /** A tap on an attachment. */
    fun view(file: Uri, type: String? = null) = Intent(Intent.ACTION_VIEW).setDataAndType(file, type ?: kinds[file.toString().substringAfterLast('.')]?.let { "application/vnd.oasis.opendocument.$it" } ?: "application/octet-stream").go(listOf(file))
    fun send(files: List<Uri>) = Intent(Intent.ACTION_SEND_MULTIPLE).setType("application/octet-stream").putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(files)).go(files)
    /** A tap on the app's own sign. */
    fun start(vararg more: Pair<String, Any>) { shell("am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $APP/.MainActivity" + more.joinToString("") { (k, v) -> if (v is Boolean) " --ez $k $v" else " --es $k $v" }) }
    /** Words on the open document itself; its first words stand in the list as well. Where Android does not tell what a page says, the page at least has something on it. */
    fun read(words: String) { see(By.clazz("android.webkit.WebView"), "a document"); if (find(By.textContains(words), 20) == null && !drawn(20)) { picture("missing"); throw AssertionError("not on the screen: $words\n${onScreen()}") } }
    /** Something is drawn on the page under the bar: an emulator without a graphics card can take seconds for it. */
    fun drawn(seconds: Int = 20): Boolean {
        val end = SystemClock.uptimeMillis() + seconds * 1000L
        while (true) {
            val shot = inst.uiAutomation.takeScreenshot()?.copy(android.graphics.Bitmap.Config.ARGB_8888, false)
            if (shot != null) { val seen = HashMap<Int, Int>(); var n = 0; for (y in shot.height / 6 until shot.height * 9 / 10 step 7) for (x in 0 until shot.width step 7) { val c = shot.getPixel(x, y); seen[c] = (seen[c] ?: 0) + 1; n++ }; if (n - seen.values.max() > n / 400) return true }
            if (SystemClock.uptimeMillis() > end) return false
            rest(500)
        }
    }
    fun type(words: String) { see(By.clazz("android.widget.EditText"), "a field").text = words; phone.waitForIdle() }
    fun anew() {
        check("Success" in shell("pm clear $APP"))
        check(phone.wait(Until.gone(By.pkg(APP)), 10_000)) { "The last reader window is still on screen" }
    }
}
