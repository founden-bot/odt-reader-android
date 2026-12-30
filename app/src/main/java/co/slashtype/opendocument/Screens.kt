@file:OptIn(ExperimentalMaterial3Api::class)

package co.slashtype.opendocument

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.view.View
import android.view.accessibility.AccessibilityManager
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.DecimalFormatSymbols

private val light = lightColorScheme(primary = Color(0xFFD4361C), onPrimary = Color.White, background = Color.White, surface = Color.White, onSurface = Color(0xFF1A1A1A), onSurfaceVariant = Color(0xFF5C5C5C), surfaceContainer = Color(0xFFF4F4F4), surfaceContainerLow = Color.White, surfaceContainerHigh = Color(0xFFF4F4F4), surfaceContainerHighest = Color(0xFFEDEDED), outline = Color(0xFFBDBDBD), outlineVariant = Color(0xFFE3E3E3), secondaryContainer = Color(0xFFF1F1F1), onSecondaryContainer = Color(0xFF1A1A1A))
private val dark = darkColorScheme(primary = Color(0xFFFF6B52), onPrimary = Color(0xFF2A0700), background = Color(0xFF141414), surface = Color(0xFF141414), onSurface = Color(0xFFEDEDED), onSurfaceVariant = Color(0xFFB0B0B0), surfaceContainer = Color(0xFF222222), surfaceContainerLow = Color(0xFF1C1C1C), surfaceContainerHigh = Color(0xFF262626), surfaceContainerHighest = Color(0xFF303030), outline = Color(0xFF5A5A5A), outlineVariant = Color(0xFF333333), secondaryContainer = Color(0xFF2C2C2C), onSecondaryContainer = Color(0xFFEDEDED))

@Composable fun App(shelf: Shelf, shop: Shop) {
    val activity = LocalActivity.current
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) dark else light) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            val shown = shelf.shown
            if (shown != null) key(shown.id) {
                val back = { val outside = shelf.outside; shelf.show(null); if (outside) { activity?.moveTaskToBack(true) } else if (activity != null) Rating.moment(activity); Unit }
                Reader(shown, shelf, shop, back)
            } else Home(shelf, shop)
            if (shelf.reading) Wait()
            if (shop.asking) Offer(shop)
            if (shop.coding) Code(shop)
            if (shelf.refused.isNotEmpty() || shelf.locked.isNotEmpty()) {
                val close = { shelf.refused = emptyList(); shelf.locked = emptyList() }
                AlertDialog(onDismissRequest = close, confirmButton = { TextButton(close) { Text("OK") } },
                    title = { Text(tr("“%@” could not be opened.", (shelf.locked + shelf.refused).joinToString(", "))) },
                    text = { Text(if (shelf.refused.isEmpty()) tr("This file is protected with a password, and this app cannot open it.") else tr("This app opens OpenDocument files (.odt, .ods, .odp, .odg) and Rich Text files (.rtf). Another kind of file, or one that did not arrive whole, cannot be read.")) })
            }
        }
    }
}

@Composable private fun Wait() = Box(Modifier.fillMaxSize(), Alignment.Center) {
    Surface(shape = RoundedCornerShape(16.dp), color = MaterialTheme.colorScheme.surfaceContainerHigh, shadowElevation = 4.dp) { CircularProgressIndicator(Modifier.padding(26.dp)) }
}

private val Kind.sign get() = when (this) { Kind.TEXT -> R.drawable.ic_text; Kind.SHEET -> R.drawable.ic_sheet; Kind.SLIDES -> R.drawable.ic_slides }
private val Kind.said get() = when (this) { Kind.TEXT -> tr("Text document"); Kind.SHEET -> tr("Spreadsheet"); Kind.SLIDES -> tr("Presentation") }

/** The opened documents. */
@Composable private fun Home(shelf: Shelf, shop: Shop) {
    // Every kind, since a file's ending is often lost on its way: what it is, its content says.
    val choose = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { shelf.open(it) }
    val open = { choose.launch(arrayOf("*/*")) }
    var asked by remember { mutableStateOf<String?>(null) }
    if (shelf.items.isEmpty()) { Welcome(open, shop); return }
    BackHandler(asked != null) { asked = null }
    Scaffold(topBar = {
        TopAppBar(
            title = { val a = asked; if (a == null) Text("ODT Reader", Modifier.headline(shop), fontWeight = FontWeight.SemiBold) else Asked(a, tr("Search")) { asked = it } },
            navigationIcon = { if (asked != null) Sign(R.drawable.ic_back, tr("Close")) { asked = null } },
            actions = { if (asked == null) { Sign(R.drawable.ic_search, tr("Search")) { asked = "" }; Sign(R.drawable.ic_folder, tr("Open Files…"), open) } },
        )
    }) { room ->
        val found = asked.let { a -> if (a.isNullOrBlank()) shelf.items.toList() else shelf.items.filter { it.matches(a) } }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(top = room.calculateTopPadding(), bottom = room.calculateBottomPadding() + 16.dp)) {
            items(found, key = { it.id }) { item -> Line(item, open = { shelf.show(item) }, delete = { shelf.delete(item) }) }
            if (!shop.open && asked == null) item(key = "offer") {
                TextButton({ shop.news = null; shop.asking = true; shop.start() }, Modifier.padding(horizontal = 8.dp)) { Text(tr("Reading is free. One purchase adds saving and printing."), style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}

@Composable private fun Line(item: Shelf.Item, open: () -> Unit, delete: () -> Unit) {
    var more by remember { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().clickable(onClick = open).padding(start = 16.dp, top = 12.dp, bottom = 12.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(painterResource(item.kind.sign), null, Modifier.size(28.dp), tint = MaterialTheme.colorScheme.primary)
        Column(Modifier.weight(1f).padding(start = 16.dp, end = 8.dp)) {
            Text(item.name, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (item.line.isNotEmpty()) Text(item.line, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("${item.kind.said} · ${item.ending}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Box {
            Sign(R.drawable.ic_more, "${tr("Delete")}…") { more = true }
            DropdownMenu(more, { more = false }) { DropdownMenuItem({ Text(tr("Delete")) }, { more = false; delete() }, leadingIcon = { Icon(painterResource(R.drawable.ic_delete), null) }) }
        }
    }
}

@Composable private fun Sign(picture: Int, said: String, act: () -> Unit) = IconButton(act) { Icon(painterResource(picture), said) }

@Composable private fun Asked(words: String, hint: String, next: () -> Unit = {}, change: (String) -> Unit) {
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    TextField(words, change, Modifier.fillMaxWidth().focusRequester(focus), placeholder = { Text(hint) }, singleLine = true, textStyle = MaterialTheme.typography.bodyLarge,
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { next() }),
        colors = TextFieldDefaults.colors(focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent, focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent))
}

/** What a person sees before the first file, and how a file gets here. */
@Composable private fun Welcome(open: () -> Unit, shop: Shop) = Scaffold { room ->
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(room).padding(horizontal = 28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Column(Modifier.widthIn(max = 460.dp).padding(top = 56.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
            Box(Modifier.size(96.dp).clip(RoundedCornerShape(24.dp))) { Image(painterResource(R.drawable.ic_back_square), null, Modifier.fillMaxSize()); Image(painterResource(R.drawable.ic_page), null, Modifier.fillMaxSize()) }
            Text(tr("Open your ODT and RTF files here"), Modifier.headline(shop), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            Text(tr("Texts (.odt, .rtf), spreadsheets (.ods) and presentations (.odp) from LibreOffice, OpenOffice and other programs. Tap such a file in your mail or files app and choose ODT Reader: it opens, and it stays in the list here."), color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
            Button(open, contentPadding = PaddingValues(horizontal = 28.dp, vertical = 14.dp)) { Text(tr("Open Files…"), style = MaterialTheme.typography.titleMedium) }
            Row(Modifier.padding(top = 10.dp, bottom = 24.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(painterResource(R.drawable.ic_lock), null, Modifier.size(16.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                Text(tr("Your files stay on this device."), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

/** One document on its page. */
@Composable private fun Reader(item: Shelf.Item, shelf: Shelf, shop: Shop, back: () -> Unit) {
    val context = LocalContext.current; val activity = LocalActivity.current; val scope = rememberCoroutineScope(); val bar = remember { SnackbarHostState() }
    var web by remember { mutableStateOf<WebView?>(null) }
    var file by remember { mutableStateOf<OpenFile?>(null) }
    var asked by remember { mutableStateOf<String?>(null) }
    var hits by remember { mutableStateOf("") }
    var more by remember { mutableStateOf(false) }
    var working by remember { mutableStateOf(false) }
    var made by remember { mutableStateOf<List<File>>(emptyList()) }
    val finish = { asked = null; hits = ""; web?.clearMatches(); Unit }
    BackHandler { if (asked != null) finish() else back() }
    // The page's process can go away, also hours later when the phone needed the room: the page is then made again.
    var round by remember { mutableIntStateOf(0) }
    var making by remember { mutableStateOf<WebView?>(null) }
    LaunchedEffect(item.id, round) {
        try {
            if (round > 6) throw Other()
            val one = file ?: withContext(Dispatchers.IO) { OpenFile(item.file) }.also { file = it }
            making = Glass(context, one, Engine.read(context, one), gone = { web = null; making?.away(); making = null; round++ }, ready = { page ->
                // Shown once it is drawn, and in any case after a moment.
                val show = Runnable { if (making === page) web = page }
                page.postVisualStateCallback(1, object : WebView.VisualStateCallback() { override fun onComplete(id: Long) = show.run() }); page.postDelayed(show, 2500)
            }).web
        } catch (e: CancellationException) { throw e } catch (e: Exception) { shelf.refused = listOf(item.file.name); back() }
    }
    DisposableEffect(item.id) { onDispose { making?.away(); file?.close() } }

    /** Work that takes a moment. What went wrong is said, and never counts as the free first time. */
    fun work(what: suspend () -> Unit) { if (working) return; working = true; scope.launch { try { what() } catch (e: Exception) { android.util.Log.w("READER", "$e") } finally { working = false } } }
    fun saved(good: Boolean) { if (good) { shop.done(); scope.launch { bar.showSnackbar(tr("Saved")) }; if (activity != null) Rating.moment(activity) } }
    fun copy(from: File, to: Uri): Boolean = try { context.contentResolver.openOutputStream(to, "wt")!!.use { out -> from.inputStream().use { it.copyTo(out) } }; true } catch (e: Exception) { false }
    val keepPdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { to -> val from = made.firstOrNull(); if (to != null && from != null) work { saved(withContext(Dispatchers.IO) { copy(from, to) }) } }
    val keepWord = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(WORD)) { to -> val from = made.firstOrNull(); if (to != null && from != null) work { saved(withContext(Dispatchers.IO) { copy(from, to) }) } }
    val keepCsv = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { to -> val from = made.firstOrNull(); if (to != null && from != null) work { saved(withContext(Dispatchers.IO) { copy(from, to) }) } }
    val keepAll = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocumentTree()) { tree ->
        if (tree != null) work {
            saved(withContext(Dispatchers.IO) {
                val folder = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
                made.map { one -> try { DocumentsContract.createDocument(context.contentResolver, folder, "text/csv", one.name)?.let { copy(one, it) } == true } catch (e: Exception) { false } }.all { it }
            })
        }
    }
    fun pdf(share: Boolean) = work {
        if (activity == null) return@work
        val to = File(shelf.outbox(), Shelf.fileName("${item.name}.pdf"))
        if (!Paper.pdf(activity, item, to)) { Paper.print(activity, item); shop.done(); return@work }
        made = listOf(to)
        if (share) { shop.done(); hand(context, shelf, to, "application/pdf") } else keepPdf.launch(to.name)
    }
    fun word() = work {
        val one = file ?: return@work; val to = File(shelf.outbox(), Shelf.fileName("${item.name}.docx"))
        Engine.word(context, one, to); made = listOf(to); keepWord.launch(to.name)
    }
    /** Each sheet as a file of its own, with the separator the reader's own spreadsheet program expects. */
    fun csv() = work {
        val one = file ?: return@work
        val page = Engine.read(context, one, csv = if (DecimalFormatSymbols.getInstance().decimalSeparator == ',') ";" else ",")
        val tables = page.tables.filter { it.second.isNotEmpty() }; val place = shelf.outbox(); val names = HashSet<String>()
        made = withContext(Dispatchers.IO) {
            tables.map { (name, csv) ->
                val base = if (page.tables.size > 1) "${item.name} - $name" else item.name
                var n = 1; var said: String
                do { said = Shelf.fileName(if (n == 1) "$base.csv" else "$base $n.csv"); n++ } while (!names.add(said.lowercase()))
                // The mark at the start tells Excel that the letters are Unicode.
                File(place, said).apply { writeText("\uFEFF$csv") }
            }
        }
        when (made.size) { 0 -> Unit; 1 -> keepCsv.launch(made[0].name); else -> keepAll.launch(null) }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(bar) },
        topBar = {
            TopAppBar(
                title = {
                    val a = asked
                    if (a == null) Text(item.name, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
                    else Asked(a, tr("Find"), next = { web?.findNext(true) }) { asked = it; if (it.isEmpty()) { hits = ""; web?.clearMatches() } else web?.findAllAsync(it) }
                },
                navigationIcon = { Sign(R.drawable.ic_back, tr("Back")) { if (asked != null) finish() else back() } },
                actions = {
                    if (asked != null) {
                        if (hits.isNotEmpty()) Text(hits, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Sign(R.drawable.ic_up, "↑") { web?.findNext(false) }
                        Sign(R.drawable.ic_down, "↓") { web?.findNext(true) }
                    } else {
                        Sign(R.drawable.ic_search, tr("Find")) { asked = "" }
                        Box {
                            Sign(R.drawable.ic_more, tr("Save…")) { more = true }
                            DropdownMenu(more, { more = false }) {
                                @Composable fun one(words: String, picture: Int, act: () -> Unit) = DropdownMenuItem({ Text(words) }, { more = false; act() }, leadingIcon = { Icon(painterResource(picture), null) }, enabled = web != null)
                                one(tr("Save as PDF…"), R.drawable.ic_save) { shop.make { pdf(share = false) } }
                                one(tr("Share as PDF…"), R.drawable.ic_share) { shop.make { pdf(share = true) } }
                                if (item.kind == Kind.TEXT) one(tr("Save as Word…"), R.drawable.ic_text) { shop.make { word() } }
                                if (item.kind == Kind.SHEET) one(tr("Save as CSV…"), R.drawable.ic_sheet) { shop.make { csv() } }
                                one(tr("Print…"), R.drawable.ic_print) { shop.make { if (activity != null) work { Paper.print(activity, item); shop.done() } } }
                                one(tr("Share the File…"), R.drawable.ic_file) { hand(context, shelf, item.file, context.contentResolver.getType(shelf.address(item.file)) ?: "application/octet-stream") }
                                one(tr("Copy Text"), R.drawable.ic_copy) {
                                    work { file?.let { val text = Engine.read(context, it).text; (context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText(item.name, text.take(400_000))) } }
                                }
                            }
                        }
                    }
                },
            )
        },
    ) { room ->
        Box(Modifier.fillMaxSize().padding(top = room.calculateTopPadding()).background(Color.White)) {
            val page = making
            if (page != null) key(page) {
                AndroidView(
                    factory = { box ->
                        page.setFindListener { at, count, _ -> hits = if (count == 0) "0" else "${at + 1}/$count" }
                        FrameLayout(box).apply {
                            // While the spinner covers it the WebView only contains a blank page. Keep that page out of
                            // the accessibility tree. Chromium connects its provider on the first request, asynchronously.
                            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                            addView(page, FrameLayout.LayoutParams(-1, -1))
                        }
                    },
                    modifier = Modifier.fillMaxSize().navigationBarsPadding(),
                    update = { frame ->
                        if (web === page && frame.importantForAccessibility == View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS) {
                            val am = context.getSystemService(AccessibilityManager::class.java)
                            val asList = am.getEnabledAccessibilityServiceList(-1)
                            val af = context.getSystemService(android.view.autofill.AutofillManager::class.java)
                            android.util.Log.w("READER", "probe: tools ${asList.map { it.id }} enabled ${am.isEnabled} autofill ${af?.isEnabled} service ${af?.hasEnabledAutofillServices()}")
                            if (am.isEnabled) page.accessibilityNodeProvider
                            frame.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                        }
                    },
                    onRelease = { it.removeAllViews() },
                )
            }
            // The page is laid out behind this.
            if (web == null) Box(Modifier.fillMaxSize().background(Color.White), Alignment.Center) { CircularProgressIndicator() }
            if (working) Wait()
        }
    }
}

private const val WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

private fun hand(context: Context, shelf: Shelf, file: File, type: String) {
    val at = shelf.address(file)
    val send = Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, at).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).apply { clipData = ClipData.newRawUri(file.name, at) }
    context.startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
}

/** What the one purchase adds. */
@Composable private fun Code(shop: Shop) {
    var words by remember { mutableStateOf("") }
    var wrong by remember { mutableStateOf(false) }
    var right by remember { mutableStateOf(false) }
    AlertDialog(onDismissRequest = shop::coded, confirmButton = { TextButton({ if (right) shop.coded() else if (shop.access(words)) right = true else wrong = true }) { Text("OK") } },
        title = { Text("Access code") },
        text = { if (right) Text("Everything is open on this device.") else TextField(words, { words = it; wrong = false }, singleLine = true, isError = wrong, supportingText = { if (wrong) Text("This code is not right.") }) })
}

/** Five taps on a headline open the window for the reviewers' code (Shop.kt). In English only: nobody else is told of it. */
private fun Modifier.headline(shop: Shop) = pointerInput(shop) {
    var taps = 0; var last = 0L
    detectTapGestures { val now = android.os.SystemClock.uptimeMillis(); taps = if (now - last < 3000) taps + 1 else 1; last = now; if (taps == 5) { taps = 0; shop.coding = true } }
}

@Composable private fun Offer(shop: Shop) {
    val activity: Activity? = LocalActivity.current
    ModalBottomSheet(onDismissRequest = shop::close, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 24.dp).padding(bottom = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(tr("Save and print your documents"), Modifier.headline(shop), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            Text(tr("Reading is free, without ads and without a limit. One purchase adds, for good:"), Modifier.padding(top = 10.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
            Column(Modifier.widthIn(max = 420.dp).fillMaxWidth().padding(vertical = 20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                for ((picture, words) in listOf(R.drawable.ic_save to tr("PDF files, laid out as the document was made"), R.drawable.ic_text to tr("Word files (.docx), to go on writing in"), R.drawable.ic_sheet to tr("CSV files, one for each sheet"), R.drawable.ic_print to tr("Printing")))
                    Row(verticalAlignment = Alignment.CenterVertically) { Icon(painterResource(picture), null, tint = MaterialTheme.colorScheme.primary); Text(words, Modifier.padding(start = 16.dp)) }
            }
            val price = shop.price
            if (price != null) {
                Button({ if (activity != null) shop.buy(activity) }, Modifier.widthIn(max = 420.dp).fillMaxWidth(), contentPadding = PaddingValues(14.dp)) { Text(tr("Unlock for %@", price), style = MaterialTheme.typography.titleMedium) }
                Text(tr("Paid once, no subscription. It works on all your devices with this Google account."), Modifier.padding(top = 10.dp), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
            } else {
                Text(tr("Google Play does not answer right now. Please try again later."), color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                OutlinedButton({ shop.start() }, Modifier.padding(top = 10.dp)) { Text(tr("Try Again")) }
            }
            shop.news?.let {
                Text(when (it) {
                    Shop.News.PENDING -> tr("The purchase is waiting for approval. Once it is approved, everything opens here by itself.")
                    Shop.News.FAILED -> tr("Google Play does not answer right now. Please try again later.")
                    Shop.News.NOTHING_FOUND -> tr("No purchase was found for this Google account.")
                }, Modifier.padding(top = 12.dp), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
            }
            Spacer(Modifier.height(6.dp))
            TextButton({ shop.news = null; shop.owned(ask = true) }) { Text(tr("Restore Purchase")) }
        }
    }
}
