package co.slashtype.opendocument

import android.app.Activity
import android.content.Context
import android.os.ParcelFileDescriptor
import android.print.PdfMaker
import android.print.PrintAttributes
import android.print.PrintAttributes.Margins
import android.print.PrintAttributes.MediaSize
import android.print.PrintManager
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
    private class Ready(val web: WebView, val how: PrintAttributes, val file: OpenFile)
    /** Held while Android's print window reads from it. */
    private var printing: Ready? = null

    private suspend fun ready(context: Context, item: Shelf.Item): Ready {
        val file = withContext(Dispatchers.IO) { OpenFile(item.file) }
        val page = Engine.read(context, file, paper = true)
        fun mils(points: Double) = (points * 1000 / 72).roundToInt()
        val size: MediaSize; val edge: Margins
        when (page.kind) {
            // The page itself leaves room at its sides (Glass), so that what stands in the margin, as a letterhead's logo does, is printed too.
            Kind.TEXT -> { size = MediaSize("document", "Document", mils(page.width), mils(page.height)); edge = Margins(0, mils(page.top), 0, mils(page.bottom)) }
            Kind.SLIDES -> { size = MediaSize("slides", "Slides", mils(page.width), mils(page.height)); edge = Margins.NO_MARGINS }
            Kind.SHEET -> {
                // A sheet wider than the paper lies on its side.
                val letter = Locale.getDefault().country in listOf("US", "CA", "MX", "PH", "CO", "CL", "VE", "PR", "GT", "CR", "PA", "DO", "SV", "NI")
                val upright = if (letter) MediaSize.NA_LETTER else MediaSize.ISO_A4
                size = if (page.wide > upright.widthMils * 72 / 1000 - 72) upright.asLandscape() else upright
                edge = Margins(500, 550, 500, 550)
            }
        }
        val how = PrintAttributes.Builder().setMediaSize(size).setMinMargins(edge).setColorMode(PrintAttributes.COLOR_MODE_COLOR).setResolution(PrintAttributes.Resolution("pdf", "pdf", 600, 600)).build()
        val shown = CompletableDeferred<WebView>()
        withContext(Dispatchers.Main) { val glass = Glass(context, file, page, paper = page.width, ready = { shown.complete(it) }); glass.web.layout(0, 0, (page.width * 96 / 72).roundToInt(), (page.height * 96 / 72).roundToInt()) }
        val web = withTimeoutOrNull(60_000) { shown.await() } ?: throw Other()
        return Ready(web, how, file)
    }

    /** Writes the document as a PDF. False when this phone does not let an app do that by itself: the print window does it then. */
    suspend fun pdf(context: Context, item: Shelf.Item, to: File): Boolean {
        val one = ready(context, item); val made = CompletableDeferred<Boolean>()
        withContext(Dispatchers.Main) {
            try {
                val out = ParcelFileDescriptor.open(to, ParcelFileDescriptor.MODE_READ_WRITE or ParcelFileDescriptor.MODE_CREATE or ParcelFileDescriptor.MODE_TRUNCATE)
                PdfMaker.make(one.web.createPrintDocumentAdapter(item.name), one.how, out) { try { out.close() } catch (e: Exception) { }; made.complete(it) }
            } catch (e: Throwable) { android.util.Log.w("READER", "pdf: $e"); made.complete(false) }
        }
        val good = withTimeoutOrNull(120_000) { made.await() } == true && to.length() > 200
        withContext(Dispatchers.Main) { one.web.destroy(); one.file.close() }
        if (!good) to.delete()
        return good
    }

    /** Android's own print window, where a printer or a PDF is chosen. */
    suspend fun print(activity: Activity, item: Shelf.Item) {
        val one = ready(activity, item)
        withContext(Dispatchers.Main) {
            printing?.let { it.web.destroy(); it.file.close() }
            printing = one
            (activity.getSystemService(Context.PRINT_SERVICE) as PrintManager).print(item.name, one.web.createPrintDocumentAdapter(item.name), one.how)
        }
    }
}
