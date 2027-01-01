package com.ntt.ttmusic;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private String pendingSharedText = null;
    private OnBackPressedCallback backCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        try {
            requestWindowFeature(Window.FEATURE_NO_TITLE);
            supportRequestWindowFeature(Window.FEATURE_NO_TITLE);
            int barBg = Color.parseColor("#181C23");
            EdgeToEdge.enable(
                this,
                SystemBarStyle.dark(barBg),
                SystemBarStyle.dark(barBg)
            );
        } catch (Exception ignored) {
        }
        super.onCreate(savedInstanceState);

        try {
            if (getSupportActionBar() != null) getSupportActionBar().hide();
            if (getActionBar() != null) getActionBar().hide();
            int bgColor = Color.parseColor("#181C23");
            getWindow().getDecorView().setBackgroundColor(bgColor);
            View content = findViewById(android.R.id.content);
            if (content != null) {
                content.setBackgroundColor(bgColor);
                ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                    Insets insets = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
            }
        } catch (Exception ignored) {
        }

        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().addJavascriptInterface(new ShareBridge(), "AndroidShareBridge");
            }
        } catch (Exception ignored) {
        }

        backCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.evaluateJavascript(
                        "(function(){return typeof window.__handleHardwareBack==='function'?window.__handleHardwareBack():false;})()",
                        result -> {
                            if ("true".equals(result)) {
                                return;
                            }
                            backCallback.setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            backCallback.setEnabled(true);
                        }
                    );
                } else {
                    backCallback.setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    backCallback.setEnabled(true);
                }
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backCallback);

        handleIncomingIntent(getIntent(), false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent, true);
    }

    private void handleIncomingIntent(Intent intent, boolean dispatchImmediately) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        if (Intent.ACTION_SEND.equals(action) && type != null && type.startsWith("text/")) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (sharedText != null && !sharedText.trim().isEmpty()) {
                pendingSharedText = sharedText.trim();
                if (dispatchImmediately && getBridge() != null && getBridge().getWebView() != null) {
                    final WebView webView = getBridge().getWebView();
                    final String quoted = JSONObject.quote(pendingSharedText);
                    webView.post(() -> {
                        String js = "if (typeof window.handleSharedTikTokUrl === 'function') { "
                            + "window.handleSharedTikTokUrl(" + quoted + "); "
                            + "} else { "
                            + "window.dispatchEvent(new CustomEvent('tiktokSharedUrl', { detail: " + quoted + " })); "
                            + "}";
                        webView.evaluateJavascript(js, null);
                    });
                }
            }
        }
    }

    public class ShareBridge {
        @JavascriptInterface
        public String consumePendingText() {
            String text = pendingSharedText;
            pendingSharedText = null;
            return text;
        }

        @JavascriptInterface
        public boolean saveBase64ToDownloads(String base64Data, String fileName, String mimeType) {
            if (base64Data == null || base64Data.isEmpty()) return false;
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                String safeName = (fileName == null || fileName.trim().isEmpty())
                    ? "ttmusic-file"
                    : new File(fileName).getName().replaceAll("[\\\\/:*?\"<>|]", "_");
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/octet-stream"
                    : mimeType;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/TTMusic");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) return false;

                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out == null) return false;
                        out.write(bytes);
                    }
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(uri, values, null, null);
                    return true;
                } else {
                    File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    File targetDir = new File(downloadsDir, "TTMusic");
                    if (!targetDir.exists() && !targetDir.mkdirs()) {
                        targetDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    }
                    if (targetDir == null) return false;
                    File outFile = new File(targetDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                    }
                    return true;
                }
            } catch (Exception e) {
                return false;
            }
        }
    }
}
