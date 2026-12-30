package co.slashtype.opendocument

import android.app.Activity
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClient.ProductType
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import java.security.MessageDigest

/**
 * The one thing the app sells, paid once through Google Play: saving as PDF, Word and CSV, and printing. Reading is free, and so is the first
 * file made or printed; one that fails does not count. The same line between free and sold as on the iPhone (mac/small-apps/Shop.swift).
 */
class Shop private constructor(context: Context) {
    enum class News { PENDING, FAILED, NOTHING_FOUND }

    private val kept = context.getSharedPreferences("shop", Context.MODE_PRIVATE)
    private var product: ProductDetails? = null
    /** Opened with the code Google's reviewers have, since they can see everything the app does without buying it. */
    private var given = kept.getBoolean("given", false)
    var open by mutableStateOf(given || kept.getBoolean("full", false))
        private set
    /** The price as Google Play writes it for this person; null while Play has not answered. */
    var price by mutableStateOf<String?>(null)
        private set
    var news by mutableStateOf<News?>(null)
    /** The offer is on the screen. */
    var asking by mutableStateOf(false)
    private var wish: (() -> Unit)? = null
    /** The window for that code: five taps on a headline (Screens.kt, `headline`). */
    var coding by mutableStateOf(false)

    /** Does what somebody asked for, or shows the offer and does it once they bought. */
    fun make(what: () -> Unit) { if (open || !kept.getBoolean("used", false)) what() else { wish = what; news = null; asking = true; start() } }
    fun done() { if (!open) kept.edit().putBoolean("used", true).apply() }
    fun close() { asking = false; wish = null }

    private val client = BillingClient.newBuilder(context)
        .setListener { result, purchases ->
            when (result.responseCode) {
                BillingResponseCode.OK -> purchases.orEmpty().forEach { take(it, said = true) }
                BillingResponseCode.ITEM_ALREADY_OWNED -> owned(ask = true)
                BillingResponseCode.USER_CANCELED -> Unit
                else -> news = News.FAILED
            }
        }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    /** Reads the price and what this Google account owns. Safe to call each time the app opens. */
    fun start() {
        if (client.isReady) { ask(); return }
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) { if (result.responseCode == BillingResponseCode.OK) ask() }
            override fun onBillingServiceDisconnected() = Unit
        })
    }

    private fun ask() {
        owned(ask = false)
        if (product != null) return
        val one = QueryProductDetailsParams.Product.newBuilder().setProductId(FULL).setProductType(ProductType.INAPP).build()
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(one)).build()) { _, found ->
            product = found.productDetailsList.firstOrNull()
            product?.oneTimePurchaseOfferDetails?.formattedPrice?.let { price = it }
        }
    }

    /** @param ask the person asked for it ("Restore Purchase"), so an empty answer is said. */
    fun owned(ask: Boolean) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build()) { result, purchases ->
            if (result.responseCode != BillingResponseCode.OK) { if (ask) news = News.FAILED; return@queryPurchasesAsync }
            val mine = purchases.filter { FULL in it.products }
            if (mine.none { it.purchaseState == Purchase.PurchaseState.PURCHASED }) {
                has(false) // refunded, or never bought
                if (ask) news = if (mine.isEmpty()) News.NOTHING_FOUND else News.PENDING
            } else mine.forEach { take(it, said = ask) }
        }
    }

    private fun take(p: Purchase, said: Boolean) {
        if (FULL !in p.products) return
        if (p.purchaseState != Purchase.PurchaseState.PURCHASED) { if (said) news = News.PENDING; return }
        // Google returns the money of a purchase nobody confirmed within three days.
        if (!p.isAcknowledged) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()) { }
        android.os.Handler(android.os.Looper.getMainLooper()).post {
            has(true); news = null
            go()
        }
    }
    private fun go() { if (asking) { val next = wish; close(); next?.invoke() } }
    /** Whether the code is right; it is nowhere in the app, only what is made of it. Asks nobody, so it works offline and for good. */
    fun access(code: String): Boolean {
        val plain = "co.slashtype.opendocument:" + code.uppercase(java.util.Locale.ROOT).filter { it in 'A'..'Z' || it in '0'..'9' }
        val made = MessageDigest.getInstance("SHA-256").digest(plain.toByteArray()).joinToString("") { "%02x".format(it) }
        if (made != if (BuildConfig.BUILD_TYPE == "release") CODE else TEST) return false
        given = true; kept.edit().putBoolean("given", true).apply(); has(kept.getBoolean("full", false)); return true
    }
    fun coded() { coding = false; if (open) go() }
    private fun has(it: Boolean) { open = it || given; kept.edit().putBoolean("full", it).apply() }

    fun buy(activity: Activity) {
        news = null
        val it = product ?: run { news = News.FAILED; start(); return }
        val line = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(it).build()
        val result = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(line)).build())
        when (result.responseCode) {
            BillingResponseCode.OK, BillingResponseCode.USER_CANCELED -> Unit
            BillingResponseCode.ITEM_ALREADY_OWNED -> owned(ask = true)
            else -> { product = null; price = null; news = null }
        }
    }

    /** A test's stand-in for Google Play, in builds that are never released. */
    fun pretend(price: String?, bought: Boolean) { if (BuildConfig.BUILD_TYPE == "release") return; if (price != null) this.price = price; if (bought) { has(true); go() } }

    companion object {
        const val FULL = "full"
        /** Of the reviewers' code (kept in the company's .secrets/play-review), and of the one the walk types. */
        private const val CODE = "5679e2d7c35743c0420df1c05bd0d7f489eb8adf0be527fa8ac541e39192df8f"
        private const val TEST = "a4fd550e1f9f42773918a6fd43b85626033807b30a51bc68e7f8c268f8e5aaf8"
        @Volatile private var one: Shop? = null
        fun of(context: Context): Shop = one ?: synchronized(this) { one ?: Shop(context.applicationContext).also { one = it } }
    }
}
