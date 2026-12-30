package co.slashtype.opendocument

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.content.IntentCompat

class MainActivity : ComponentActivity() {
    private val shelf by lazy { Shelf.of(this) }
    private val shop by lazy { Shop.of(this) }
    // The print sheet pauses the activity. Its result is available on return.
    var printing: Paper.Printing? = null

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        Words.of(this)
        enableEdgeToEdge()
        setContent { App(shelf, shop) }
        if (state == null) take(intent)
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); take(intent) }
    override fun onStart() { super.onStart(); shop.start() }
    override fun onResume() {
        super.onResume()
        val last = printing ?: return
        printing = null
        last.returned(shop)
    }
    override fun onDestroy() {
        printing?.close()
        printing = null
        super.onDestroy()
    }

    /** A file tapped or shared in another app. */
    private fun take(intent: Intent) {
        if (intent.hasExtra("pretend")) shop.pretend(intent.getStringExtra("price"), intent.getBooleanExtra("bought", false))
        val uris: List<Uri> = when (intent.action) {
            Intent.ACTION_VIEW -> listOfNotNull(intent.data)
            Intent.ACTION_SEND -> listOfNotNull(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java))
            Intent.ACTION_SEND_MULTIPLE -> IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
            else -> emptyList()
        }
        if (uris.isEmpty()) return
        // An offer can carry a pending export of the previous file.
        shop.close()
        shop.coding = false
        shelf.open(uris, fromMail = intent.action == Intent.ACTION_VIEW)
    }
}
