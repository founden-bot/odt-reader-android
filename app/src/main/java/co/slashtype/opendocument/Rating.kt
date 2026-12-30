package co.slashtype.opendocument

import android.app.Activity
import android.content.Context
import com.google.android.play.core.review.ReviewManagerFactory

/**
 * Google Play's own question what the person thinks of the app: once a version, after the app has opened three of their own documents,
 * and only when they have just finished something (a file saved or handed on, or back in the list). Google decides whether it shows.
 * The same rule as on the iPhone (App/Rating.swift).
 */
object Rating {
    private fun kept(context: Context) = context.getSharedPreferences("rating", Context.MODE_PRIVATE)
    fun worked(context: Context, documents: Int) = kept(context).let { it.edit().putInt("opened", it.getInt("opened", 0) + documents).apply() }
    fun moment(activity: Activity) {
        val kept = kept(activity)
        if (BuildConfig.BUILD_TYPE != "release" || kept.getInt("opened", 0) < 3 || kept.getString("asked", null) == BuildConfig.VERSION_NAME) return
        val play = ReviewManagerFactory.create(activity)
        play.requestReviewFlow().addOnSuccessListener { how ->
            if (activity.isFinishing) return@addOnSuccessListener
            kept.edit().putString("asked", BuildConfig.VERSION_NAME).apply()
            play.launchReviewFlow(activity, how)
        }
    }
}
