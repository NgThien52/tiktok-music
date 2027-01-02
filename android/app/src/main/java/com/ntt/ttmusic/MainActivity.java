package com.ntt.ttmusic;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static WeakReference<MainActivity> instanceRef = new WeakReference<>(null);
    private String pendingSharedText = null;
    private OnBackPressedCallback backCallback;
    private PowerManager.WakeLock playbackWakeLock = null;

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
        instanceRef = new WeakReference<>(this);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1002);
            }
        }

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
                WebView webView = getBridge().getWebView();
                webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
                webView.addJavascriptInterface(new ShareBridge(), "AndroidShareBridge");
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
                            moveTaskToBack(true);
                        }
                    );
                } else {
                    moveTaskToBack(true);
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

    @Override
    public void onDestroy() {
        releaseWakeLock();
        try {
            Intent stopIntent = new Intent(this, MediaPlaybackService.class);
            stopIntent.setAction(MediaPlaybackService.ACTION_STOP);
            startService(stopIntent);
        } catch (Exception ignored) {
        }
        instanceRef = new WeakReference<>(null);
        super.onDestroy();
    }

    public static void dispatchMediaControl(String action) {
        MainActivity activity = instanceRef.get();
        if (activity == null || activity.getBridge() == null || activity.getBridge().getWebView() == null) {
            return;
        }
        final WebView webView = activity.getBridge().getWebView();
        final String quoted = JSONObject.quote(action);
        webView.post(() -> {
            String js = "if (typeof window.__mediaControl === 'function') { window.__mediaControl(" + quoted + "); }";
            webView.evaluateJavascript(js, null);
        });
    }

    public static void dispatchMediaSeek(long positionMs) {
        MainActivity activity = instanceRef.get();
        if (activity == null || activity.getBridge() == null || activity.getBridge().getWebView() == null) {
            return;
        }
        final WebView webView = activity.getBridge().getWebView();
        webView.post(() -> {
            String js = "if (typeof window.__mediaSeek === 'function') { window.__mediaSeek(" + positionMs + "); }";
            webView.evaluateJavascript(js, null);
        });
    }

    private void acquireWakeLock() {
        try {
            if (playbackWakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    playbackWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TTMusic::AudioPlayback");
                    playbackWakeLock.setReferenceCounted(false);
                }
            }
            if (playbackWakeLock != null && !playbackWakeLock.isHeld()) {
                playbackWakeLock.acquire(4 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWakeLock() {
        try {
            if (playbackWakeLock != null && playbackWakeLock.isHeld()) {
                playbackWakeLock.release();
            }
        } catch (Exception ignored) {
        }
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
        public void setPlaybackWakeLock(boolean active) {
            if (active) {
                acquireWakeLock();
            } else {
                releaseWakeLock();
            }
        }

        @JavascriptInterface
        public void updatePlaybackNotification(
            String title,
            String author,
            String coverUrl,
            boolean isPlaying,
            long durationMs,
            long positionMs
        ) {
            try {
                Intent serviceIntent = new Intent(MainActivity.this, MediaPlaybackService.class);
                if (title == null || title.trim().isEmpty()) {
                    serviceIntent.setAction(MediaPlaybackService.ACTION_STOP);
                    startService(serviceIntent);
                    return;
                }
                serviceIntent.setAction(MediaPlaybackService.ACTION_UPDATE);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_TITLE, title);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_AUTHOR, author != null ? author : "");
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_COVER_URL, coverUrl != null ? coverUrl : "");
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_IS_PLAYING, isPlaying);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_DURATION_MS, durationMs);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_POSITION_MS, positionMs);
                ContextCompat.startForegroundService(MainActivity.this, serviceIntent);
            } catch (Exception ignored) {
            }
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
