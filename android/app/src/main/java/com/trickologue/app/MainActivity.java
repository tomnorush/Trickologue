package com.trickologue.app;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Trickologue for Android: one WebView showing the page bundled in assets/index.html
 * (built by tools/build.mjs from the same sources as the Scriptable script).
 *
 * The page keeps its state (ticked tricks, language, the tricker's own tricks and
 * levels) through the TQAndroid bridge below, in files/progress.json. That file is
 * the only thing the app stores, and Android's backup carries it to a new phone.
 */
public class MainActivity extends Activity {
    private static final String PAGE = "file:///android_asset/index.html";
    private static final int MAT = 0xFF0A0A0B;
    private static final int MAX_STATE_CHARS = 2_000_000;

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(MAT);
        web = new WebView(this);
        web.setBackgroundColor(MAT);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) fitSystemBars(root);
        // Before Android 11 the system insets the window itself and resizes it for the keyboard.

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        // Only the bundled page is ever shown: no files, no content providers, no other sites.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        web.addJavascriptInterface(new Bridge(), "TQAndroid");
        web.setWebViewClient(new WebViewClient() {
            // Android 7.0 and later.
            @Override
            @TargetApi(Build.VERSION_CODES.N)
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutside(request.getUrl());
            }

            // Android 5 and 6 call this one.
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(Uri.parse(url));
            }

            private boolean openOutside(Uri uri) {
                if (PAGE.equals(uri.toString())) return false;
                // Booking, the book and Instagram open in the browser, never inside the app.
                String scheme = uri.getScheme();
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) {
                        // No browser installed: nothing to open the link with.
                    }
                }
                return true;
            }
        });
        // Test builds can be inspected from a computer, which is how tools/test-android.mjs checks them.
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.loadUrl(PAGE);
    }

    /** Keep the page clear of the status bar, the navigation bar, cutouts and the keyboard. */
    @TargetApi(Build.VERSION_CODES.R)
    private void fitSystemBars(FrameLayout root) {
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    @Override
    public void onBackPressed() {
        // Back closes the add / edit sheet if it is open, and leaves the app otherwise.
        web.evaluateJavascript("(window.tqBack&&window.tqBack())===true", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        ViewGroup parent = (ViewGroup) web.getParent();
        if (parent != null) parent.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    /** What the page calls as window.TQAndroid. Runs on a WebView thread, hence synchronized. */
    private final class Bridge {
        private final AtomicFile file = new AtomicFile(new File(getFilesDir(), "progress.json"));

        @JavascriptInterface
        public synchronized String load() {
            try {
                return new String(file.readFully(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return ""; // first launch, or nothing readable: the page starts empty
            }
        }

        /** Called when load() returned something the page cannot parse: keep it before the next save. */
        @JavascriptInterface
        public synchronized void keepDamaged() {
            File copy = new File(getFilesDir(), "progress-damaged-" + System.currentTimeMillis() + ".json");
            try (FileOutputStream out = new FileOutputStream(copy)) {
                out.write(file.readFully());
            } catch (IOException ignored) {
                // The page starts empty either way.
            }
        }

        @JavascriptInterface
        public synchronized void save(String json) {
            if (json == null || json.isEmpty() || json.length() > MAX_STATE_CHARS) return;
            FileOutputStream out = null;
            try {
                out = file.startWrite();
                out.write(json.getBytes(StandardCharsets.UTF_8));
                file.finishWrite(out); // the old file stays intact until the new one is complete
            } catch (IOException e) {
                if (out != null) file.failWrite(out);
            }
        }
    }
}
