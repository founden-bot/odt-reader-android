package co.slashtype.opendocument.walk

import android.os.Build
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

@RunWith(AndroidJUnit4::class)
class Walk : Person() {
    override val room get() = "walk"
    @Before fun fresh() { shell("input keyevent KEYCODE_WAKEUP"); shell("wm dismiss-keyguard"); shell("find /sdcard/Download /sdcard/Documents -maxdepth 1 -type f -delete"); anew(); phone.pressHome(); phone.waitForIdle() }
    private fun zip(vararg parts: Pair<String, String>) = ByteArrayOutputStream().also { o -> ZipOutputStream(o).use { z -> parts.forEach { (n, t) -> z.putNextEntry(ZipEntry(n)); z.write(t.toByteArray()); z.closeEntry() } } }.toByteArray()
    private val spaces = "xmlns:office=\"urn:oasis:names:tc:opendocument:xmlns:office:1.0\" xmlns:text=\"urn:oasis:names:tc:opendocument:xmlns:text:1.0\" xmlns:draw=\"urn:oasis:names:tc:opendocument:xmlns:drawing:1.0\" xmlns:svg=\"urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0\" xmlns:style=\"urn:oasis:names:tc:opendocument:xmlns:style:1.0\" xmlns:fo=\"urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0\""

    /** The slides are there: the first one's day, or the second one's heading, since a newer Android leaves out what it holds to be hidden. */
    private fun festival() { see(By.clazz("android.webkit.WebView"), "the slides"); see(By.text(java.util.regex.Pattern.compile("(?s).*(19 June 2027|The day).*")), "the festival's slides"); assertTrue("the slides are drawn", drawn()) }

    /** The first start, an attachment tapped in a mail program, and the way back to that program. */
    @Test fun aFirstDocument() {
        start(); see("Open your ODT and RTF files here"); see("Your files stay on this device."); picture("welcome")
        phone.pressHome(); view(sample("odt")); see("Maya Orchard"); picture("text")
        phone.pressBack(); rest(1200); assertFalse("going back leads to the program the file was tapped in", phone.hasObject(By.pkg(APP)))
        start(); see("Minutes January"); see("Text document"); picture("list")
        // The same file again is not kept twice.
        view(sample("odt")); see("Maya Orchard"); start(); rest(); phone.pressBack(); start(); see("Minutes January"); assertEquals(1, phone.findObjects(By.text("Minutes January")).size)
    }

    /** The same document tapped again and again while the list or itself is open: each time Android says what stands on it, as a screen reader needs. */
    @Test fun saidEveryTime() {
        var silent = 0
        for (round in 0 until 24) {
            val rich = round % 3 == 1
            view(sample(if (rich) "rtf" else "odt"))
            see(By.text(if (rich) "Minutes of the meeting" else "Minutes January"), "the requested document")
            see(By.clazz("android.webkit.WebView"), "a document")
            if (phone.wait(Until.hasObject(By.textContains("Maya Orchard")), 12_000) != true) { silent++; android.util.Log.w("READER", "round $round: nothing is said of the page"); picture("silent") }
            if (round % 2 == 0) { phone.pressBack(); rest(300L * (round % 5)); start(); see("Minutes January") }
        }
        assertEquals("times nothing was said of the page", 0, silent)
    }

    /** A second tap from mail while several attachments are still arriving. The last choice stays in front. */
    @Test fun changingAttachments() {
        start(); see("Open your ODT and RTF files here")
        val later = sample("rtf")
        val batch = listOf(sample("odt"), sample("odp"), sample("ods"), sample("odt"))
        send(batch)
        view(later, "application/rtf")
        see(By.text("Minutes of the meeting"), "the last file")
        see("Maya Orchard")
        phone.pressBack(); start()
        see("Budget 2027"); see("Summer festival"); see("Minutes of the meeting")
        assertEquals(1, phone.findObjects(By.text("Minutes January")).size)
        tap("Minutes of the meeting"); see("Maya Orchard")
    }

    /** Several at once; every kind shows; the list is searched; one is deleted; all of it is there after the app was closed. */
    @Test fun everyKind() {
        val flat = "<?xml version=\"1.0\"?>\n<office:document $spaces office:mimetype=\"application/vnd.oasis.opendocument.text\"><office:body><office:text><text:p>A flat letter to the harbour</text:p></office:text></office:body></office:document>"
        val drawing = zip("mimetype" to "application/vnd.oasis.opendocument.graphics", "content.xml" to "<office:document-content $spaces><office:automatic-styles><style:style style:name=\"g\" style:family=\"graphic\"><style:graphic-properties draw:fill=\"solid\" draw:fill-color=\"#2f7d4f\"/></style:style></office:automatic-styles><office:body><office:drawing><draw:page draw:name=\"one\"><draw:rect draw:style-name=\"g\" svg:x=\"3cm\" svg:y=\"3cm\" svg:width=\"12cm\" svg:height=\"6cm\"><text:p>The new shed</text:p></draw:rect></draw:page></office:drawing></office:body></office:document-content>", "META-INF/manifest.xml" to "<m/>")
        // The drawing lost its ending on the way.
        send(listOf(sample("ods"), sample("odp"), attachment("letter.fodt", flat.toByteArray()), attachment("shed", drawing)))
        see("Greenhouse"); picture("sheet"); phone.pressBack()
        see("Budget 2027"); see("Summer festival"); see("letter"); see("shed"); picture("list-four")
        tap("Summer festival"); festival(); picture("slides"); see(By.clazz("android.webkit.WebView"), "the slides").scroll(Direction.DOWN, 1f); picture("slides-more"); phone.pressBack()
        tap("letter"); read("A flat letter to the harbour"); phone.pressBack()
        tap("shed"); read("The new shed"); picture("drawing"); phone.pressBack()
        sign("Search"); type("harbour"); rest(1000); picture("search"); see("letter"); assertFalse("only what holds the word", phone.hasObject(By.text("Budget 2027"))); sign("Close"); see("Budget 2027")
        phone.findObjects(By.desc("Delete…"))[0].click(); rest(); tap("Delete"); gone("Budget 2027")
        shell("am force-stop $APP"); start(); see("Summer festival"); see("shed"); assertFalse(phone.hasObject(By.text("Budget 2027")))
        phone.setOrientationLeft(); rest(1500); tap("Summer festival"); see(By.clazz("android.webkit.WebView"), "the slides"); assertTrue(drawn()); picture("on-its-side"); phone.setOrientationNatural(); rest(1000); festival()
    }

    /** Documents opened and closed again and again, each time after another moment: the app lives through all of it. */
    @Test fun inAndOut() {
        send(listOf(sample("ods"), sample("odp"), sample("odt"))); see(By.clazz("android.webkit.WebView"), "a document"); phone.pressBack(); see("Budget 2027")
        var pid = shell("pidof $APP").trim(); var died = 0
        for (round in 0 until 40) {
            see(listOf("Budget 2027", "Summer festival", "Minutes January")[round % 3]).click(); see(By.clazz("android.webkit.WebView"), "a document"); see(By.desc("Save…"), "its menu"); rest(100L * (round % 14)); phone.pressBack()
            val list = phone.wait(Until.hasObject(By.text("Budget 2027")), 6_000) == true; val now = shell("pidof $APP").trim()
            if (now != pid || !list) { died++; android.util.Log.w("READER", "round $round: the app went away ($pid, $now, the list: $list)"); start(); see("Budget 2027"); pid = shell("pidof $APP").trim() }
        }
        assertEquals("times the app went away", 0, died)
    }

    /** The first document of a new app, closed again, many times over: where the app goes away, Android says why. */
    @Test fun newAndOut() {
        var died = 0
        for (round in 0 until 16) {
            anew(); phone.pressHome(); send(listOf(sample("ods"), sample("odp"))); see("Greenhouse"); rest(500L + 100 * (round % 6)); inst.uiAutomation.takeScreenshot(); phone.pressBack()
            if (phone.wait(Until.hasObject(By.text("Budget 2027")), 7_000) != true) {
                died++; android.util.Log.w("READER", "round $round: ${onScreen().take(120)}")
                shell("dumpsys activity exit-info $APP").lines().filter { "reason=" in it || "description=" in it }.take(3).forEach { android.util.Log.w("READER", it.trim()) }
            }
        }
        assertEquals("times the app went away", 0, died)
    }

    /** What cannot be opened is said, and why. */
    @Test fun whatItCannotOpen() {
        view(attachment("secret.odt", zip("mimetype" to "application/vnd.oasis.opendocument.text", "META-INF/manifest.xml" to "<manifest:manifest><manifest:file-entry><manifest:encryption-data/></manifest:file-entry></manifest:manifest>", "content.xml" to "#")))
        see("“secret.odt” could not be opened."); see("protected with a password"); picture("password"); tap("OK")
        view(attachment("notes.odt", "Just some words".toByteArray())); see("“notes.odt” could not be opened."); see("Another kind of file"); picture("other"); tap("OK")
        see("Open your ODT and RTF files here")
    }

    /** Going back while a document is still being laid out is no fault of the document. */
    @Test fun leavingEarly() {
        send(listOf(sample("ods"), sample("odt"))); see("Greenhouse"); phone.pressBack(); see("Minutes January")
        val process = shell("pidof $APP").trim()
        assertTrue(process.isNotEmpty())
        // A title is present both in the list and on the page. Wait for the
        // list's own button before touching a row, not the outgoing title.
        val list = By.desc("Open Files…")
        see(list, "document list")
        val rows = listOf("Minutes January", "Budget 2027").map { see(By.text(it), it).visibleCenter }
        repeat(if (Build.VERSION.SDK_INT >= 36) 72 else 18) { n ->
            val at = rows[n % 2]
            assertTrue(phone.click(at.x, at.y))
            rest(60L * (n % 6))
            phone.pressBack()
            see(list, "document list after Back in round $n")
            assertEquals("the app restarted on Back in round $n", process, shell("pidof $APP").trim())
            assertFalse("no document is blamed", phone.hasObject(By.textContains("could not be opened")))
        }
        tap("Minutes January"); read("Maya Orchard")
    }

    @Test fun findingWords() {
        view(sample("odt")); see("Maya Orchard"); sign("Find"); rest(); type("greenhouse"); see(By.textStartsWith("1/"), "how many there are"); picture("find"); sign("↓"); see(By.textStartsWith("2/"), "the next one")
        phone.pressBack(); rest(); if (!phone.hasObject(By.text("Minutes January"))) { phone.pressBack(); rest() }; see("Minutes January")
    }

    /** None of the three ways to back out may use the first export. A finished file does. */
    @Test fun cancelBeforeSaving() {
        view(sample("rtf")); see("Maya Orchard")
        val files = By.pkg(java.util.regex.Pattern.compile(".*documentsui.*"))
        sign("Save…"); tap("Print…")
        see(By.pkg("com.android.printspooler"), "the print window", 60)
        rest(2500); phone.pressBack(); see("Maya Orchard")
        sign("Save…"); tap("Share as PDF…")
        assertTrue("the chooser opened", phone.wait(Until.gone(By.desc("Save…")), 45_000))
        rest(1800); phone.pressBack(); rest()
        if (!phone.hasObject(By.desc("Save…"))) phone.pressBack()
        see("Maya Orchard"); sign("Save…"); tap("Save as Word…")
        see(files, "save after cancelling print and share", 60)
        rest(1200); phone.pressBack(); rest()
        if (phone.hasObject(files)) phone.pressBack()
        see("Maya Orchard"); sign("Save…"); tap("Save as Word…")
        see(files, "save after cancelling the file picker", 60); keep(); see("Maya Orchard")
        assertTrue(shell("find /sdcard/Download /sdcard/Documents -name *.docx -size +1k").contains(".docx"))
        sign("Save…"); tap("Save as Word…"); see("Save and print your documents")
    }

    /** Names can differ only after the file system's length limit. Still offer every sheet. */
    @Test fun longSheetNames() {
        val sheets = listOf("North", "South").joinToString("") { name ->
            """<table:table table:name="$name"><table:table-row><table:table-cell office:value-type="string"><text:p>$name data</text:p></table:table-cell></table:table-row></table:table>"""
        }
        val flat = """<office:document-content $spaces xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"><office:body><office:spreadsheet>$sheets</office:spreadsheet></office:body></office:document-content>"""
        val doc = zip("mimetype" to "application/vnd.oasis.opendocument.spreadsheet", "content.xml" to flat)
        view(attachment("Statement" + "0".repeat(106) + ".ods", doc))
        read("North data"); sign("Save…"); tap("Save as CSV…")
        see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "a place for both sheets", 30)
    }

    /** The way Google's reviewers open what is sold, with the code of this build. */
    @Test fun anAccessCode() {
        fun five(words: String) { val at = see(words).visibleCenter; repeat(5) { phone.click(at.x, at.y); rest(150) }; see("Access code") }
        start(); five("Open your ODT and RTF files here"); type("not this one"); tap("OK"); see("This code is not right."); picture("code-wrong"); phone.pressBack(); rest(); if (phone.hasObject(By.text("Access code"))) phone.pressBack(); gone("Access code")
        view(sample("odt")); see("Maya Orchard"); sign("Save…"); tap("Save as PDF…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); keep(); see("Maya Orchard")
        sign("Save…"); tap("Share as PDF…"); five("Save and print your documents"); type("Walk-only"); tap("OK"); see("Everything is open on this device."); picture("code-right"); tap("OK")
        gone("Save and print your documents"); rest(4000); picture("code-shared"); shell("am force-stop $APP"); start(); see("Minutes January"); rest(3000); assertFalse("still open after a new start", phone.hasObject(By.textContains("One purchase adds")))
        view(sample("ods")); read("Greenhouse"); sign("Save…"); tap("Save as CSV…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); keep(); read("Greenhouse")
    }

    /** A Rich Text file opens like the others; saved as a Word file it holds the same words; a spreadsheet has no such line. */
    @Test fun richTextAndWord() {
        view(sample("rtf")); see("Maya Orchard"); read("Next meeting"); picture("rtf"); sign("Save…"); picture("menu-word"); tap("Save as Word…")
        see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); picture("save-word"); keep(); see("Maya Orchard")
        val made = shell("find /sdcard/Download /sdcard/Documents -name *.docx -size +1k"); assertTrue("a Word file is there: $made", "Minutes of the meeting.docx" in made)
        shell("mkdir -p /sdcard/Download/$room"); shell("find /sdcard/Download /sdcard/Documents -maxdepth 1 -name *.docx -exec cp {} /sdcard/Download/$room/rtf.docx ;")
        val words = shell("unzip -p /sdcard/Download/$room/rtf.docx word/document.xml"); for (said in listOf("Maya Orchard", "Repair the gate", "<w:tbl>", "<w:numPr>")) assertTrue("the Word file holds: $said", said in words)
        phone.pressBack(); start(); see("Minutes of the meeting"); picture("rtf-in-the-list")
        shell("am force-stop $APP"); send(listOf(attachment("old letter.doc", "{\\rtf1\\ansi A letter from the old computer\\par}".toByteArray()))); read("A letter from the old computer"); phone.pressBack()
        view(sample("ods")); read("Greenhouse"); sign("Save…"); see("Save as CSV…"); assertFalse("a spreadsheet is not offered as Word", phone.hasObject(By.text("Save as Word…"))); phone.pressBack()
    }

    @Test fun savingAndTheOffer() {
        view(sample("odt")); see("Maya Orchard")
        sign("Save…"); picture("menu"); tap("Save as PDF…")
        see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); picture("save-as"); keep()
        see("Maya Orchard"); val made = shell("find /sdcard/Download /sdcard/Documents -name *.pdf -size +4k"); assertTrue("a PDF is there: $made", "Minutes January" in made)
        sign("Save…"); tap("Share as PDF…"); see("Save and print your documents"); see("Google Play does not answer right now."); picture("offer-no-answer")
        start("pretend" to true, "price" to "$4.99"); see("Unlock for $4.99"); picture("offer")
        start("pretend" to true, "bought" to true); gone("Unlock for"); rest(4000); picture("shared-pdf"); phone.pressBack(); rest()
        if (!phone.hasObject(By.desc("Save…"))) { phone.pressBack(); rest() }
        see("Maya Orchard"); sign("Save…"); tap("Print…"); rest(9000); picture("print"); phone.pressBack(); rest(1500); see("Maya Orchard")
        sign("Save…"); tap("Share the File…"); rest(2500); picture("shared-file"); phone.pressBack(); rest(1000)
        view(sample("ods")); read("Greenhouse"); sign("Save…"); tap("Save as CSV…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); picture("csv"); keep()
        read("Greenhouse"); val csv = shell("find /sdcard/Download /sdcard/Documents -name *.csv"); assertTrue("a CSV is there: $csv", "Budget 2027" in csv)
        assertTrue(shell("find /sdcard/Download /sdcard/Documents -name *.csv -exec cat {} ;").contains("Greenhouse"))
        view(sample("odp")); festival(); sign("Save…"); tap("Save as PDF…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); keep(); festival()
        view(sample("ods")); read("Greenhouse"); sign("Save…"); tap("Save as PDF…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's own place to save", 60); keep(); read("Greenhouse")
        rest(1500); assertEquals(3, shell("find /sdcard/Download /sdcard/Documents -name *.pdf -size +4k").trim().lines().size)
        shell("am force-stop $APP"); start(); see("Minutes January"); assertFalse("nothing is offered to somebody who bought", phone.hasObject(By.textContains("One purchase adds")))
    }
    private fun keep() { rest(1500); val b = phone.wait(Until.findObject(By.res("android:id/button1")), 15_000) ?: throw AssertionError("no Save button\n${onScreen()}"); b.click(); phone.wait(Until.gone(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*"))), 15_000); rest() }

    @Test fun inTheDark() {
        shell("cmd uimode night yes"); rest(1500)
        try { send(listOf(sample("ods"), sample("odt"))); see("Greenhouse"); picture("dark-sheet"); phone.pressBack(); see("Minutes January"); picture("dark-list") } finally { shell("cmd uimode night no") }
    }

    /** Files of somebody's own, put on the phone by the workflow (never kept in this repository): each opens, or its name is told. */
    @Test fun theOpenFilesWindow() {
        start(); tap("Open Files…"); see(By.pkg(java.util.regex.Pattern.compile(".*documentsui.*")), "Android's files"); picture("choose"); phone.pressBack(); if (Build.VERSION.SDK_INT > 0) see("Open your ODT and RTF files here")
    }
}
