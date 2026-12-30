package co.slashtype.opendocument

import android.app.Activity
import android.content.Context
import android.os.ParcelFileDescriptor
import android.print.PdfMaker
import android.print.PrintAttributes
import android.print.PrintAttributes.Margins
import android.print.PrintAttributes.MediaSize
import android.print.PrintManager
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.util.Locale
import kotlin.math.roundToInt

/** The document on paper: a text on the sheet its writer chose, a slide on a page of its own, a spreadsheet on Letter or A4. */
object Paper {
    private class Ready(val web: WebView, val how: PrintAttributes, val file: OpenFile) { fun close() { web.away(); file.close() } }
    /** Held while Android's print window reads from it. */
    private var printing: Ready? = null

    private suspend fun ready(activity: Activity, item: Shelf.Item): Ready = Engine.again {
        val file = withContext(Dispatchers.IO) { OpenFile(item.file) }
        try { laid(activity, file) } catch (e: Throwable) { file.close(); throw e }
    }

    private suspend fun laid(activity: Activity, file: OpenFile): Ready {
        val page = Engine.read(activity, file, paper = true)
        fun mils(points: Double) = (points * 1000 / 72).roundToInt()
        val size: MediaSize; val edge: String
        when (page.kind) {
            // The page itself leaves room at its sides (Glass), so that what stands in the margin, as a letterhead's logo does, is printed too.
            Kind.TEXT -> { size = MediaSize("document", "Document", mils(page.width), mils(page.height)); edge = "${page.top}pt 0 ${page.bottom}pt" }
            Kind.SLIDES -> { size = MediaSize("slides", "Slides", mils(page.width), mils(page.height)); edge = "0" }
            Kind.SHEET -> {
                // A sheet wider than the paper lies on its side.
                val letter = Locale.getDefault().country in listOf("US", "CA", "MX", "PH", "CO", "CL", "VE", "PR", "GT", "CR", "PA", "DO", "SV", "NI")
                val upright = if (letter) MediaSize.NA_LETTER else MediaSize.ISO_A4
                size = if (page.wide > upright.widthMils * 72 / 1000 - 72) upright.asLandscape() else upright
                edge = "40pt 36pt"
            }
        }
        // The page's own style says its margins: Android's print window goes by the printer's instead of those asked for here.
        val how = PrintAttributes.Builder().setMediaSize(size).setMinMargins(Margins.NO_MARGINS).setColorMode(PrintAttributes.COLOR_MODE_COLOR).setResolution(PrintAttributes.Resolution("pdf", "pdf", 600, 600)).build()
        return withContext(Dispatchers.Main) {
            val shown = CompletableDeferred<Unit>()
            val web = Glass(activity, file, page, paper = edge, gone = { shown.completeExceptionally(Engine.Gone()) }, ready = { shown.complete(Unit) }).web
            // It stands in the window, behind everything else: Android lets a page outside of any window rest.
            web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
            activity.findViewById<ViewGroup>(android.R.id.content).addView(web, 0, ViewGroup.LayoutParams((page.width * 96 / 72).roundToInt(), (page.height * 96 / 72).roundToInt()))
            val one = Ready(web, how, file)
            try { withTimeoutOrNull(60_000) { shown.await() } ?: throw Other() } catch (e: Throwable) { one.close(); throw e }
            one
        }
    }

    /** Writes the document as a PDF. False when this phone does not let an app do that by itself: the print window does it then. */
    suspend fun pdf(activity: Activity, item: Shelf.Item, to: File): Boolean {
        fun say(w: String) { android.util.Log.w("READER", w) }
        suspend fun one(name: String, on: Ready? = null, wait: Long = 0, front: Boolean = false, pipe: Boolean = false, later: Boolean = false, plain: Boolean = false, pause: Boolean = false, rest: Boolean = false): Ready {
            val r = on ?: ready(activity, item); kotlinx.coroutines.delay(wait)
            val file = File(to.parentFile, "try-$name.pdf"); val made = CompletableDeferred<String>(); val at = System.currentTimeMillis()
            withContext(Dispatchers.Main) {
                if (front) r.web.bringToFront()
                if (pause) { r.web.onPause(); r.web.onResume() }
                if (rest) r.web.visibility = View.INVISIBLE
                val how = if (plain) PrintAttributes.Builder().setMediaSize(MediaSize.NA_LETTER).setMinMargins(Margins.NO_MARGINS).setColorMode(PrintAttributes.COLOR_MODE_COLOR).setResolution(PrintAttributes.Resolution("pdf", "pdf", 300, 300)).build() else r.how
                val both = if (pipe) ParcelFileDescriptor.createPipe() else null
                if (both != null) Thread { try { ParcelFileDescriptor.AutoCloseInputStream(both[0]).use { a -> file.outputStream().use { a.copyTo(it) } } } catch (e: Exception) { say("pipe $e") } }.start()
                val out = both?.get(1) ?: ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_WRITE or ParcelFileDescriptor.MODE_CREATE or ParcelFileDescriptor.MODE_TRUNCATE)
                val adapter = r.web.createPrintDocumentAdapter(item.name)
                val go = { PdfMaker.make(adapter, how, out) { try { out.close() } catch (e: Exception) { }; made.complete("$it") } }
                if (later) r.web.postDelayed({ go() }, 50) else go()
            }
            val said = withTimeoutOrNull(9_000) { made.await() }
            say("try $name: $said, ${file.length()} bytes, ${System.currentTimeMillis() - at} ms"); return r
        }
        suspend fun end(r: Ready) = withContext(Dispatchers.Main) { r.close() }
        val a = one("A-now"); one("B-same-page-again", on = a); end(a)
        end(one("C-after-3-s", wait = 3000))
        end(one("D-in-front", front = true, wait = 500))
        end(one("E-pipe", pipe = true))
        end(one("F-letter-300", plain = true))
        end(one("G-later", later = true))
        end(one("H-pause-resume", pause = true))
        end(one("I-invisible", rest = true))
        end(one("J-all", wait = 1500, front = true, pipe = true, plain = true, later = true))
        val one = ready(activity, item); val made = CompletableDeferred<Boolean>()
        withContext(Dispatchers.Main) {
            try {
                android.util.Log.w("READER", "pdf: the page is ready")
                val out = ParcelFileDescriptor.open(to, ParcelFileDescriptor.MODE_READ_WRITE or ParcelFileDescriptor.MODE_CREATE or ParcelFileDescriptor.MODE_TRUNCATE)
                PdfMaker.make(one.web.createPrintDocumentAdapter(item.name), one.how, out) { try { out.close() } catch (e: Exception) { }; android.util.Log.w("READER", "pdf: $it, ${to.length()} bytes"); made.complete(it) }
            } catch (e: Throwable) { android.util.Log.w("READER", "pdf: $e"); made.complete(false) }
        }
        val good = withTimeoutOrNull(15_000) { made.await() } == true && to.length() > 200
        withContext(Dispatchers.Main) { one.close() }
        if (!good) to.delete()
        return good
    }

    /** Android's own print window, where a printer or a PDF is chosen. */
    suspend fun print(activity: Activity, item: Shelf.Item) {
        val one = ready(activity, item)
        withContext(Dispatchers.Main) {
            printing?.close()
            printing = one
            (activity.getSystemService(Context.PRINT_SERVICE) as PrintManager).print(item.name, one.web.createPrintDocumentAdapter(item.name), one.how)
        }
    }
}
