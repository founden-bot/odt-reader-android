package co.slashtype.opendocument

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.View
import android.view.accessibility.AccessibilityManager
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipOutputStream
import kotlin.math.max

enum class Kind(val id: String) { TEXT("text"), SHEET("sheet"), SLIDES("slides"); companion object { fun of(id: String) = entries.firstOrNull { it.id == id } ?: TEXT } }

class Locked : Exception()
class Other : Exception()

/** The document as a page of HTML, and what a PDF or CSV of it needs. */
class Page(
    val kind: Kind, val title: String, val body: String, val css: String, val text: String, val after: String,
    val width: Double, val height: Double, val top: Double, val left: Double, val bottom: Double, val right: Double,
    val wide: Double, val tables: List<Pair<String, String>>,
)

/** One OpenDocument or Rich Text file: what it is, and its page, made by odf.js and rtf.js (apps/shared/lib of our website, the readers every edition uses). */
class OpenFile private constructor(file: File) {
    private val zip: ZipFile?
    private val flat: String?
    /** A Rich Text file (.rtf, or a .doc that is one inside), one sign a byte: rtf.js knows its alphabets. */
    val rich: String?

    init {
        zip = try { ZipFile(file) } catch (e: Exception) { null }
        if (zip != null) {
            // A file saved with a password lists how its parts were locked; since LibreOffice 24 they are all in one, without a name of their own.
            if (words("META-INF/manifest.xml")?.contains("encryption-data") == true) { zip.close(); throw Locked() }
            if (zip.getEntry("content.xml") == null) { zip.close(); throw Other() }
            flat = null; rich = null
        } else {
            val start = file.inputStream().use { val b = ByteArray(4000); val n = max(it.read(b), 0); String(b, 0, n) }
            if (start.trimStart('\uFEFF', ' ', '\r', '\n', '\t').startsWith("{\\rtf")) { rich = file.readText(Charsets.ISO_8859_1); flat = null }
            // The "flat" kind of OpenDocument is one XML file.
            else { if ("<office:document" !in start || "opendocument" !in start) throw Other(); flat = file.readText(); rich = null }
        }
    }

    companion object {
        /** Cancellation can arrive between opening the file on the worker thread and handing it to the caller. */
        suspend fun acquire(file: File): OpenFile {
            var opened: OpenFile? = null
            try {
                return withContext(Dispatchers.IO) { OpenFile(file).also { opened = it } }
            } catch (failure: Throwable) {
                opened?.close()
                throw failure
            }
        }
    }

    // The bridge and the picture loader run on other threads. Back can close the
    // document while either is reading it. Never wait for those reads on the UI thread.
    private var readers = 0
    private var closed = false
    fun part(name: String): ByteArray? {
        val archive = zip ?: return null
        synchronized(this) {
            if (closed) return null
            readers++
        }
        try {
            val one = archive.getEntry(name) ?: return null
            if (one.size > 200_000_000) return null
            return archive.getInputStream(one).use { it.readBytes() }
        } catch (e: java.io.IOException) {
            return null
        } finally {
            synchronized(this) {
                readers--
                if (closed && readers == 0) archive.close()
            }
        }
    }
    fun words(name: String): String? = part(name)?.toString(Charsets.UTF_8)
    val content: String? get() = flat ?: words("content.xml")
    @Synchronized fun close() {
        if (closed) return
        closed = true
        if (readers == 0) zip?.close()
    }

    /** A picture of the document, and what it is by its first bytes. Office programs also keep kinds no phone can draw. */
    fun picture(name: String): Pair<ByteArray, String>? {
        val data = part(name) ?: return null
        if (data.size <= 4) return null
        fun n(i: Int) = data[i].toInt() and 0xff
        val kind = when (n(0) to n(1)) {
            0x89 to 0x50 -> "image/png"
            0xff to 0xd8 -> "image/jpeg"
            0x47 to 0x49 -> "image/gif"
            0x42 to 0x4d -> "image/bmp"
            0x52 to 0x49 -> "image/webp"
            else -> if ("<svg" in String(data, 0, minOf(data.size, 1500))) "image/svg+xml" else return null
        }
        return data to kind
    }
}

/**
 * Runs the reader: a page of its own that is never shown, with nothing to load and no way to anything but the file it is given.
 * Android runs an app's pages in a process of their own and stops it when the last of them closes, or when the phone needs room, and a
 * page that was just starting there goes with it. So one empty page stays, and a page that went is made again.
 */
object Engine {
    private val one = Mutex()
    private var code: String? = null
    private var kept: WebView? = null

    private class Hand(val file: OpenFile, val said: CompletableDeferred<String?>) {
        @JavascriptInterface fun content() = file.content
        @JavascriptInterface fun rich() = file.rich
        @JavascriptInterface fun part(name: String) = file.words(name)
        @JavascriptInterface fun done(all: String) { said.complete(all) }
        @JavascriptInterface fun failed(why: String) { android.util.Log.w("READER", why); said.complete(null) }
    }
    class Gone : Exception()
    /** What needs a page's process, tried again when that process went away. */
    suspend fun <T> again(what: suspend () -> T): T {
        repeat(3) { try { return what() } catch (e: Gone) { android.util.Log.w("READER", "the page's process went away"); delay(300L * (it + 1)) } }
        throw Other()
    }

    /** On the main thread: the empty page that keeps the process. */
    private fun keep(context: Context) {
        if (kept != null) return
        kept = WebView(context.applicationContext).apply {
            settings.blockNetworkLoads = true
            webViewClient = object : WebViewClient() { override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { if (kept === view) kept = null; view.destroy(); return true } }
            loadDataWithBaseURL("https://reader.invalid/", "<!doctype html><title>.</title>", "text/html", "utf-8", null)
        }
    }

    suspend fun read(context: Context, file: OpenFile, paper: Boolean = false, csv: String? = null): Page {
        val answer = one.withLock { again { once(context, file, JSONObject().put("paper", paper).apply { if (csv != null) put("csv", csv) }, "r.after = '(' + fitText + ')(document)'; file.done(JSON.stringify(r));") } }
        return withContext(Dispatchers.Default) {
            val r = JSONObject(answer); val size = r.getJSONObject("page")
            val tables = r.optJSONArray("tables")
            Page(
                Kind.of(r.optString("kind")), r.optString("title"), r.optString("body"), r.optString("css").let { if (old) older(it) else it }, r.optString("text"), r.optString("after"),
                size.optDouble("width", 595.0), size.optDouble("height", 842.0), size.optDouble("top", 56.0), size.optDouble("left", 56.0), size.optDouble("bottom", 56.0), size.optDouble("right", 56.0),
                r.optDouble("wide", 0.0).let { if (it.isNaN()) 0.0 else it },
                (0 until (tables?.length() ?: 0)).map { tables!!.getJSONObject(it).let { t -> t.optString("name") to t.optString("csv") } },
            )
        }
    }

    /** Writes the text document as a Word file: docx.js makes its parts, and here they become one file. */
    suspend fun word(context: Context, file: OpenFile, to: File) {
        val answer = one.withLock { again { once(context, file, JSONObject().put("paper", true), "file.done(JSON.stringify(wordParts(r)));") } }
        withContext(Dispatchers.IO) {
            val parts = JSONArray(answer)
            ZipOutputStream(to.outputStream().buffered()).use { zip ->
                for (n in 0 until parts.length()) {
                    val part = parts.getJSONObject(n)
                    zip.putNextEntry(ZipEntry(part.getString("name")))
                    zip.write(if (part.has("text")) part.getString("text").toByteArray() else if (part.has("base64")) Base64.decode(part.getString("base64"), Base64.DEFAULT) else file.part(part.getString("picture"))?.takeIf { it.isNotEmpty() } ?: Base64.decode(DOT, Base64.DEFAULT))
                    zip.closeEntry()
                }
            }
        }
    }
    /** A picture the document names and does not hold: one clear point in its place, so Word opens the file. */
    private const val DOT = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

    /** Reads the document in a page of its own, and gives back what [then] hands over of it. */
    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    private suspend fun once(context: Context, file: OpenFile, how: JSONObject, then: String): String {
        val script = code ?: withContext(Dispatchers.IO) { context.assets.open("odf.js").use { it.readBytes().toString(Charsets.UTF_8) } }.also { code = it }
        val said = CompletableDeferred<String?>()
        return withContext(Dispatchers.Main) {
            keep(context)
            val web = WebView(context.applicationContext)
            web.settings.javaScriptEnabled = true
            web.settings.blockNetworkLoads = true
            web.addJavascriptInterface(Hand(file, said), "file")
            web.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = nothing()
                override fun onPageFinished(view: WebView, url: String) {
                    view.evaluateJavascript("$script\ntry { const rich = file.rich(), r = rich ? rtfPage(rich, $how) : odfPage({ content: file.content(), styles: file.part('styles.xml') || null, meta: file.part('meta.xml') || null, part: (n) => file.part(n) || null }, $how); $then } catch (e) { file.failed(String(e && e.stack || e)); }", null)
                }
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { said.completeExceptionally(Gone()); return true }
            }
            web.loadDataWithBaseURL("https://reader.invalid/", "<!doctype html><title>.</title>", "text/html", "utf-8", null)
            try { withTimeoutOrNull(120_000) { said.await() } } finally { web.destroy() }
        } ?: throw Other()
    }

    /** The phone's browser engine is from before August 2022: Google Play keeps it current, but a phone without Play, or one never online, has the one it came with. */
    val old: Boolean by lazy { (WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull() ?: 999) < 105 }
    /** The reader's styles in words such an engine knows: no :where() (so the document's own styles, .s0 and on, are made to weigh more instead), and a slide's height and sizes by the window's width. */
    fun older(css: String): String {
        val out = StringBuilder(); var at = 0
        while (true) {
            val next = css.indexOf(":where(", at); if (next < 0) break
            out.append(css, at, next); var deep = 1; var end = next + 7
            while (end < css.length && deep > 0) { when (css[end]) { '(' -> deep++; ')' -> deep-- }; end++ }
            // A list of selectors in one :where() becomes the plain list; ":has(" is not known there either, and its rule falls away alone.
            out.append(css, next + 7, end - 1); at = end
        }
        out.append(css, at, css.length)
        return out.toString().replace("inset:0", "top:0;right:0;bottom:0;left:0").replace(Regex("(?<=\\{)aspect-ratio:([0-9.]+)/([0-9.]+);")) { val (w, h) = it.destructured; "height:%.3fvw;".format(java.util.Locale.ROOT, h.toDouble() / w.toDouble() * 100) }.replace(Regex("(\\d)cqw")) { it.groupValues[1] + "vw" }.replace(Regex("(?m)^(\\.s[0-9a-z]+)(?=\\{)")) { it.value.repeat(6) }
    }
}

/** Closes a page, wherever it stands: out of the window first, and gone a moment later, when nothing of Android (a screen reader, a frame on its way) still asks it for anything. */
fun WebView.away() {
    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS; stopLoading()
    (parent as? ViewGroup)?.removeView(this); Handler(Looper.getMainLooper()).postDelayed({ destroy() }, 600)
}

private fun nothing() = WebResourceResponse("text/plain", "utf-8", 404, "Nothing", emptyMap(), ByteArrayInputStream(ByteArray(0)))

/**
 * A view that shows one document and can load nothing else: every address it asks for is answered here, with the page, one of the
 * document's own pictures or nothing, and the page's first lines allow no other source and no script.
 */
@SuppressLint("SetJavaScriptEnabled")
class Glass(context: Context, private val file: OpenFile, page: Page, paper: String? = null, private val gone: () -> Unit, private val ready: (WebView) -> Unit) {
    val web = WebView(context)
    private val html = whole(page, paper).toByteArray()

    init {
        web.settings.apply {
            javaScriptEnabled = true // for the page's own last touch below; the page itself allows no script
            blockNetworkLoads = true
            allowFileAccess = false
            allowContentAccess = false
            builtInZoomControls = true
            displayZoomControls = false
            useWideViewPort = true
            textZoom = 100
        }
        web.setBackgroundColor(Color.WHITE)
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val url = request.url
                if (url.scheme != "https" || url.host != HOST) return nothing()
                val path = url.encodedPath.orEmpty()
                if (path == "/") return WebResourceResponse("text/html", "utf-8", ByteArrayInputStream(html))
                if (!path.startsWith("/f/")) return nothing()
                val (data, kind) = file.picture(Uri.decode(path.removePrefix("/f/"))) ?: return nothing()
                return WebResourceResponse(kind, null, ByteArrayInputStream(data))
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (request.hasGesture() && url.scheme?.lowercase() in listOf("http", "https", "mailto", "tel") && url.host != HOST)
                    try { view.context.startActivity(Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
                return true
            }
            private var told = false
            override fun onPageFinished(view: WebView, url: String) {
                if (told || !view.isAttachedToWindow) return
                told = true
                view.evaluateJavascript("${page.after};0") { if (view.isAttachedToWindow) ready(view) }
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { gone(); return true }
        }
        // Loaded once the view has its place and size in the window: a page laid out in no room at all can stay blank there on Android 16.
        web.addOnLayoutChangeListener(object : View.OnLayoutChangeListener {
            override fun onLayoutChange(v: View, left: Int, top: Int, right: Int, bottom: Int, l: Int, t: Int, r: Int, b: Int) {
                if (right <= left || bottom <= top) return
                web.removeOnLayoutChangeListener(this)
                web.post {
                    if (!web.isAttachedToWindow) return@post
                    // Chromium connects its accessibility provider asynchronously on first request.
                    if (paper == null && context.getSystemService(AccessibilityManager::class.java).isEnabled) web.accessibilityNodeProvider
                    web.loadUrl("https://$HOST/")
                }
            }
        })
    }

    companion object {
        private const val HOST = "document.invalid"

        /** The page around a document: on a phone the words fill the width, on a tablet and on paper they stand as on their own sheet. [paper]: the sheet's margins, when it is printed. */
        fun whole(page: Page, paper: String?): String {
            var look = "html{-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0}"
            val (top, right, bottom, left) = listOf(page.top, page.right, page.bottom, page.left)
            if (paper != null) look += "@page{margin:$paper}"
            look += when (page.kind) {
                Kind.TEXT -> if (paper != null) "body{box-sizing:border-box;padding:0 ${right}pt 0 ${left}pt}.doc.text>:first-child,.doc.text>:first-child>:first-child,.doc.text>:first-child+.p{break-before:auto!important}.doc.text .under{max-height:${(page.height - top - bottom).toInt() - 2}pt}"
                    else "body{background:#fff}.doc.text{padding:20px 18px 90px;overflow-x:hidden}@media(min-width:700px){body{background:#e4e6ea}.doc.text{box-sizing:border-box;max-width:${page.width.toInt()}pt;margin:24px auto 90px;padding:${top.toInt()}pt ${right.toInt()}pt ${bottom.toInt()}pt ${left.toInt()}pt;box-shadow:0 1px 6px #0003}}"
                Kind.SLIDES -> if (paper != null) ".slide{break-after:page;break-inside:avoid}.slide:last-child{break-after:auto}"
                    else "body{background:#e4e6ea}.doc.slides{padding:10px 0 90px}.slide{margin:0 auto 10px;box-shadow:0 1px 6px #0003}@media(min-width:700px){.doc.slides{padding:24px 24px 90px}.slide{max-width:1000px;margin-bottom:22px}}"
                Kind.SHEET -> if (paper != null) ".sheet+.sheet{break-before:page}.doc .grid table,.doc .grid thead th,.doc .grid tbody th{position:static}.doc .grid tr{break-inside:avoid}"
                    else "html,body{height:100%}.doc.sheet{height:100vh;display:flex;flex-direction:column}.doc.sheet>.tabs{flex:none}.doc.sheet>section{flex:1;min-height:0}.doc.sheet>section::after{content:\"\";display:block;height:80px}"
            }
            // Both readers supply one .doc div. Expose that landmark when the layout is ready in Reader.
            // Chromium can otherwise keep the previous page's empty accessibility tree (crbug.com/592581504).
            val body = if (paper == null) page.body.replaceFirst("<div ", "<div role='main' aria-hidden='true' ") else page.body
            val all = "<!doctype html><html><head><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src https://$HOST data:; style-src 'unsafe-inline'\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1, maximum-scale=6\"><style>${page.css}\n$look</style></head><body>$body</body></html>"
            return all.replace("odf-file:", "https://$HOST/f/").let { if (Engine.old && page.kind == Kind.SLIDES) it.replace(Regex("(\\d)cqw")) { n -> n.groupValues[1] + "vw" } else it }
        }
    }
}
