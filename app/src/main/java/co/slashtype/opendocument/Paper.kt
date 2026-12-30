package co.slashtype.opendocument

import android.app.Activity
import android.content.Context
import android.os.ParcelFileDescriptor
import android.print.PdfMaker
import android.print.PrintAttributes
import android.print.PrintAttributes.Margins
import android.print.PrintAttributes.MediaSize
import android.print.PrintJob
import android.print.PrintJobInfo
import android.print.PrintManager
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.File
import java.util.Locale
import kotlin.math.roundToInt

/** The document on paper: a text on the sheet its writer chose, a slide on a page of its own, a spreadsheet on Letter or A4. */
object Paper {
    private class Ready(val web: WebView, val how: PrintAttributes, val file: OpenFile) { fun close() { web.away(); file.close() } }
    /** The system creates a job even for a preview. Only a job accepted by the spooler counts. */
    class Printing(private val job: PrintJob, private val release: () -> Unit) {
        fun returned(shop: Shop) {
            try {
                when (job.info.state) {
                    PrintJobInfo.STATE_QUEUED, PrintJobInfo.STATE_STARTED, PrintJobInfo.STATE_COMPLETED -> shop.done()
                }
            } finally { release() }
        }
        fun close() = release()
    }

    private suspend fun ready(activity: Activity, item: Shelf.Item): Ready = Engine.again {
        val file = OpenFile.acquire(item.file)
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
        // The page's own style says its margins (@page), never these settings: given here, the browser of Android 16 writes nothing and never
        // says so, and Android's print window goes by the printer's instead.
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
        val one = ready(activity, item); val made = CompletableDeferred<Boolean>()
        var good = false
        var out: ParcelFileDescriptor? = null
        try {
            withContext(Dispatchers.Main) {
                try {
                    out = ParcelFileDescriptor.open(to, ParcelFileDescriptor.MODE_READ_WRITE or ParcelFileDescriptor.MODE_CREATE or ParcelFileDescriptor.MODE_TRUNCATE)
                    PdfMaker.make(one.web.createPrintDocumentAdapter(item.name), one.how, out) { made.complete(it) }
                } catch (_: Throwable) { made.complete(false) }
            }
            good = withTimeoutOrNull(60_000) { made.await() } == true && to.length() > 200
            return good
        } finally {
            try { out?.close() } catch (_: java.io.IOException) { }
            withContext(NonCancellable + Dispatchers.Main) { one.close() }
            if (!good) to.delete()
        }
    }

    /** Android's own print window, where a printer or a PDF is chosen. */
    suspend fun print(activity: MainActivity, item: Shelf.Item) {
        val one = ready(activity, item)
        try {
            val service = activity.getSystemService(Context.PRINT_SERVICE) as PrintManager
            val job = service.print(item.name, one.web.createPrintDocumentAdapter(item.name), one.how) ?: throw Other()
            activity.printing = Printing(job, one::close)
        } catch (e: Throwable) { one.close(); throw e }
    }
}
