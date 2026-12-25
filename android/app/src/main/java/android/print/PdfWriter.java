package android.print;

import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;

/**
 * Writes a print document straight to a file, without the print screen.
 * It sits in android.print because the callbacks can only be extended from there.
 */
public final class PdfWriter {

    public interface Listener {
        void onDone(boolean ok, String error);
    }

    private final PrintDocumentAdapter adapter;
    private Listener listener;

    public PdfWriter(PrintDocumentAdapter adapter) {
        this.adapter = adapter;
    }

    /** Call on the main thread. The listener is called once, also on the main thread. */
    public void write(ParcelFileDescriptor file, Listener onDone) {
        listener = onDone;
        PrintAttributes attributes = new PrintAttributes.Builder()
            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
            .setResolution(new PrintAttributes.Resolution("pdf", "pdf", 600, 600))
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
            .build();
        adapter.onStart();
        adapter.onLayout(null, attributes, new CancellationSignal(), new PrintDocumentAdapter.LayoutResultCallback() {
            @Override
            public void onLayoutFinished(PrintDocumentInfo info, boolean changed) {
                adapter.onWrite(new PageRange[] { PageRange.ALL_PAGES }, file, new CancellationSignal(), new PrintDocumentAdapter.WriteResultCallback() {
                    @Override
                    public void onWriteFinished(PageRange[] pages) {
                        finish(pages != null && pages.length > 0, "nothing was written");
                    }

                    @Override
                    public void onWriteFailed(CharSequence error) {
                        finish(false, "write failed: " + error);
                    }

                    @Override
                    public void onWriteCancelled() {
                        finish(false, "write cancelled");
                    }
                });
            }

            @Override
            public void onLayoutFailed(CharSequence error) {
                finish(false, "layout failed: " + error);
            }

            @Override
            public void onLayoutCancelled() {
                finish(false, "layout cancelled");
            }
        }, new Bundle());
    }

    private void finish(boolean ok, String error) {
        if (listener == null) return;
        Listener done = listener;
        listener = null;
        adapter.onFinish();
        done.onDone(ok, ok ? null : error);
    }
}
