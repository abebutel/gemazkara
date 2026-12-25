package com.azkarapp.app;

import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.print.PdfWriter;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

/** Saves the booklet as a PDF in the phone's Downloads folder. Everything happens on the phone. */
@CapacitorPlugin(name = "PdfSaver")
public class PdfSaverPlugin extends Plugin {

    private PdfWriter writer; // kept here so it isn't cleaned up while it works

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        if (name == null || name.isEmpty()) {
            call.reject("No name");
            return;
        }
        // Older phones need a storage permission for Downloads; the page opens the print screen there instead.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Needs Android 10");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (writer != null) {
                call.reject("Already saving");
                return;
            }
            ContentResolver files = getContext().getContentResolver();
            Uri uri = null;
            ParcelFileDescriptor file = null;
            try {
                ContentValues entry = new ContentValues();
                entry.put(MediaStore.MediaColumns.DISPLAY_NAME, name + ".pdf");
                entry.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
                entry.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                entry.put(MediaStore.MediaColumns.IS_PENDING, 1);
                uri = files.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, entry);
                if (uri == null) throw new IOException("Could not create the file");
                file = files.openFileDescriptor(uri, "rw");
                if (file == null) throw new IOException("Could not open the file");
                final Uri savedUri = uri;
                final ParcelFileDescriptor savedFile = file;
                writer = new PdfWriter(getBridge().getWebView().createPrintDocumentAdapter(name));
                writer.write(file, (ok, error) -> {
                    writer = null;
                    try {
                        savedFile.close();
                        if (!ok) throw new IOException(error);
                        ContentValues ready = new ContentValues();
                        ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
                        files.update(savedUri, ready, null, null);
                        call.resolve(new JSObject().put("uri", savedUri.toString()));
                    } catch (Exception e) {
                        giveUp(call, files, savedUri, savedFile, e);
                    }
                });
            } catch (Throwable e) { // also errors from a phone that blocks PdfWriter
                writer = null;
                giveUp(call, files, uri, file, e);
            }
        });
    }

    /** Removes the unfinished file, so no broken PDF is left in Downloads. */
    private void giveUp(PluginCall call, ContentResolver files, Uri uri, ParcelFileDescriptor file, Throwable error) {
        try {
            if (file != null) file.close();
            if (uri != null) files.delete(uri, null, null);
        } catch (Exception ignored) {
            // Nothing more to clean up.
        }
        call.reject("Could not save the PDF: " + error.getMessage());
    }

    @PluginMethod
    public void open(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null || !uri.startsWith("content://media/")) {
            call.reject("No file");
            return;
        }
        Intent view = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(Uri.parse(uri), "application/pdf")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(view);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No app opens PDF files");
        }
    }
}
