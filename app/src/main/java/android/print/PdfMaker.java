package android.print;

import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

/**
 * Lets a page's own print adapter write its PDF straight into a file, without Android's print window: for "Save as PDF" and "Share as
 * PDF". The two answers a print adapter gives have constructors that only Android's own package may call when the app is compiled, so
 * this one class stands in it. Where a phone refuses, the app opens the print window instead, which saves a PDF as well (Paper).
 */
public final class PdfMaker {
    public interface Done { void done(boolean made); }

    public static void make(PrintDocumentAdapter adapter, PrintAttributes how, ParcelFileDescriptor out, Done done) {
        adapter.onStart();
        adapter.onLayout(null, how, new CancellationSignal(), new PrintDocumentAdapter.LayoutResultCallback() {
            @Override public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                android.util.Log.w("READER", "pdf: laid out");
                adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, out, new CancellationSignal(), new PrintDocumentAdapter.WriteResultCallback() {
                    @Override public void onWriteFinished(PageRange[] pages) { adapter.onFinish(); done.done(pages != null && pages.length > 0); }
                    @Override public void onWriteFailed(CharSequence error) { adapter.onFinish(); done.done(false); }
                    @Override public void onWriteCancelled() { adapter.onFinish(); done.done(false); }
                });
            }
            @Override public void onLayoutFailed(CharSequence error) { adapter.onFinish(); done.done(false); }
            @Override public void onLayoutCancelled() { adapter.onFinish(); done.done(false); }
        }, null);
    }
}
