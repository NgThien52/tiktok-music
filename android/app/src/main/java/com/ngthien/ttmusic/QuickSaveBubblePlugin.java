package com.ngthien.ttmusic;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "QuickSaveBubble")
public class QuickSaveBubblePlugin extends Plugin {
    private static volatile QuickSaveBubblePlugin activeInstance = null;
    private static final String PREFS_NAME = "quick_save_bubble_prefs";
    private static final String KEY_PENDING_LINKS = "pending_tiktok_links";
    private static final String KEY_NATIVE_TRACKS = "native_downloaded_tracks";
    private static final Object QUEUE_LOCK = new Object();

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        Context ctx = getContext();
        boolean overlayGranted = Settings.canDrawOverlays(ctx);
        boolean accessibilityGranted = TikTokAutoSaveAccessibilityService.isServiceEnabled(ctx);
        JSObject result = new JSObject();
        result.put("overlay", overlayGranted);
        result.put("accessibility", accessibilityGranted);
        result.put("running", FloatingBubbleService.isRunning);
        call.resolve(result);
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:" + ctx.getPackageName())
        );
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void requestAccessibilityPermission(PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void startBubble(PluginCall call) {
        Context ctx = getContext();
        if (!Settings.canDrawOverlays(ctx)) {
            call.reject("Overlay permission is required.");
            return;
        }
        Intent serviceIntent = new Intent(ctx, FloatingBubbleService.class);
        ContextCompat.startForegroundService(ctx, serviceIntent);
        JSObject result = new JSObject();
        result.put("running", true);
        call.resolve(result);
    }

    @PluginMethod
    public void stopBubble(PluginCall call) {
        Context ctx = getContext();
        Intent serviceIntent = new Intent(ctx, FloatingBubbleService.class);
        ctx.stopService(serviceIntent);
        JSObject result = new JSObject();
        result.put("running", false);
        call.resolve(result);
    }

    @PluginMethod
    public void getAndClearPendingLinks(PluginCall call) {
        JSArray links = new JSArray();
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PENDING_LINKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    String item = arr.optString(i, "");
                    if (!item.isEmpty()) {
                        links.put(item);
                    }
                }
            } catch (Exception ignored) {}
            prefs.edit().putString(KEY_PENDING_LINKS, "[]").apply();
        }
        JSObject result = new JSObject();
        result.put("links", links);
        call.resolve(result);
    }

    @PluginMethod
    public void getAndClearNativeTracks(PluginCall call) {
        JSArray tracks = new JSArray();
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_NATIVE_TRACKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null) {
                        tracks.put(JSObject.fromJSONObject(obj));
                    }
                }
            } catch (Exception ignored) {}
            prefs.edit().putString(KEY_NATIVE_TRACKS, "[]").apply();
        }
        JSObject result = new JSObject();
        result.put("tracks", tracks);
        call.resolve(result);
    }

    @PluginMethod
    public void deleteNativeTrackFile(PluginCall call) {
        String path = call.getString("path", "");
        boolean deleted = false;
        if (path != null && !path.isEmpty()) {
            try {
                File allowedDir = new File(getContext().getFilesDir(), "offline_tracks").getCanonicalFile();
                File target = new File(path).getCanonicalFile();
                if (target.getPath().startsWith(allowedDir.getPath()) && target.exists()) {
                    deleted = target.delete();
                }
            } catch (Exception ignored) {}
        }
        JSObject res = new JSObject();
        res.put("deleted", deleted);
        call.resolve(res);
    }

    @PluginMethod
    public void notifySaveResult(PluginCall call) {
        Boolean success = call.getBoolean("success");
        String status = call.getString("status");
        if (status != null && !status.isEmpty()) {
            FloatingBubbleService.updateState(status);
        } else if (success != null) {
            FloatingBubbleService.updateState(success ? "success" : "error");
        } else {
            FloatingBubbleService.updateState("idle");
        }
        call.resolve();
    }

    @PluginMethod
    public void reportSaveResult(PluginCall call) {
        notifySaveResult(call);
    }

    private static String normalizeUrl(String url) {
        if (url == null) return "";
        String trimmed = url.trim();
        int qIdx = trimmed.indexOf('?');
        if (qIdx >= 0) trimmed = trimmed.substring(0, qIdx);
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    public static boolean isNativeTrackQueued(Context context, String url) {
        String norm = normalizeUrl(url);
        if (context == null || norm.isEmpty()) return false;
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_NATIVE_TRACKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null && norm.equals(normalizeUrl(obj.optString("originalUrl", "")))) {
                        return true;
                    }
                }
            } catch (Exception ignored) {}
        }
        return false;
    }

    public static void enqueueNativeTrack(Context context, JSONObject trackMeta) {
        if (context == null || trackMeta == null) return;
        String norm = normalizeUrl(trackMeta.optString("originalUrl", ""));
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_NATIVE_TRACKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject existing = arr.optJSONObject(i);
                    if (existing != null && norm.equals(normalizeUrl(existing.optString("originalUrl", "")))) {
                        return;
                    }
                }
                arr.put(trackMeta);
                prefs.edit().putString(KEY_NATIVE_TRACKS, arr.toString()).apply();
            } catch (Exception e) {
                JSONArray arr = new JSONArray();
                arr.put(trackMeta);
                prefs.edit().putString(KEY_NATIVE_TRACKS, arr.toString()).apply();
            }
        }
    }

    public static void notifyNativeTrackSaved(JSONObject trackMeta) {
        QuickSaveBubblePlugin plugin = activeInstance;
        if (plugin != null) {
            if (plugin.getBridge() != null && plugin.getBridge().getWebView() != null) {
                WebView webView = plugin.getBridge().getWebView();
                webView.post(() -> {
                    try {
                        webView.onResume();
                        webView.resumeTimers();
                    } catch (Exception ignored) {}
                });
            }
            try {
                JSObject payload = trackMeta != null ? JSObject.fromJSONObject(trackMeta) : new JSObject();
                plugin.notifyListeners("onNativeTrackSaved", payload, true);
            } catch (Exception ignored) {}
        }
    }
}
