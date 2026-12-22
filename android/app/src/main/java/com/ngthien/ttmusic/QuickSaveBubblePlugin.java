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
    private static final String KEY_PENDING_TRACKS = "pending_native_tracks";
    private static final String KEY_SAVED_URLS = "saved_tiktok_urls";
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
        JSObject result = new JSObject();
        result.put("overlay", Settings.canDrawOverlays(ctx));
        result.put("accessibility", TikTokAutoSaveAccessibilityService.isServiceEnabled(ctx));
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
        ctx.stopService(new Intent(ctx, FloatingBubbleService.class));
        JSObject result = new JSObject();
        result.put("running", false);
        call.resolve(result);
    }

    /**
     * Trả về toàn bộ bài hát đã tải ở Native (kèm filePath để WebView đọc qua convertFileSrc)
     * rồi xóa hàng đợi. File tạm được xóa sau khi Web đã nhập xong (deleteNativeTrackFile).
     */
    @PluginMethod
    public void consumePendingTracks(PluginCall call) {
        JSArray tracks = new JSArray();
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PENDING_TRACKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj == null) continue;
                    String path = obj.optString("filePath", "");
                    if (path.isEmpty() || !new File(path).exists()) continue;
                    tracks.put(JSObject.fromJSONObject(obj));
                }
            } catch (Exception ignored) {}
            prefs.edit().putString(KEY_PENDING_TRACKS, "[]").apply();
        }
        JSObject result = new JSObject();
        result.put("tracks", tracks);
        call.resolve(result);
    }

    @PluginMethod
    public void getAndClearNativeTracks(PluginCall call) {
        consumePendingTracks(call);
    }

    @PluginMethod
    public void deleteNativeTrackFile(PluginCall call) {
        String path = call.getString("path", "");
        boolean deleted = false;
        if (path != null && !path.isEmpty()) {
            try {
                File allowedDir = new File(getContext().getFilesDir(), "native_tracks").getCanonicalFile();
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

    /** Gỡ URL khỏi danh sách "đã lưu" khi người dùng xóa bài khỏi kho để có thể lưu lại sau. */
    @PluginMethod
    public void forgetSavedUrl(PluginCall call) {
        String url = call.getString("url", "");
        removeSavedUrl(getContext(), url);
        call.resolve();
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

    // ---------------- Helpers dùng chung (Native) ----------------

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

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static boolean isUrlSaved(Context context, String url) {
        String norm = normalizeUrl(url);
        if (context == null || norm.isEmpty()) return false;
        synchronized (QUEUE_LOCK) {
            try {
                JSONArray arr = new JSONArray(prefs(context).getString(KEY_SAVED_URLS, "[]"));
                for (int i = 0; i < arr.length(); i++) {
                    if (norm.equals(normalizeUrl(arr.optString(i, "")))) return true;
                }
            } catch (Exception ignored) {}
        }
        return false;
    }

    public static void addSavedUrl(Context context, String url) {
        String norm = normalizeUrl(url);
        if (context == null || norm.isEmpty()) return;
        synchronized (QUEUE_LOCK) {
            SharedPreferences p = prefs(context);
            JSONArray arr;
            try {
                arr = new JSONArray(p.getString(KEY_SAVED_URLS, "[]"));
            } catch (Exception e) {
                arr = new JSONArray();
            }
            for (int i = 0; i < arr.length(); i++) {
                if (norm.equals(normalizeUrl(arr.optString(i, "")))) return;
            }
            arr.put(norm);
            p.edit().putString(KEY_SAVED_URLS, arr.toString()).apply();
        }
    }

    public static void removeSavedUrl(Context context, String url) {
        String norm = normalizeUrl(url);
        if (context == null || norm.isEmpty()) return;
        synchronized (QUEUE_LOCK) {
            SharedPreferences p = prefs(context);
            try {
                JSONArray arr = new JSONArray(p.getString(KEY_SAVED_URLS, "[]"));
                JSONArray kept = new JSONArray();
                for (int i = 0; i < arr.length(); i++) {
                    String item = arr.optString(i, "");
                    if (!norm.equals(normalizeUrl(item))) kept.put(item);
                }
                p.edit().putString(KEY_SAVED_URLS, kept.toString()).apply();
            } catch (Exception ignored) {}
        }
    }

    public static void addPendingTrack(Context context, JSONObject trackMeta) {
        if (context == null || trackMeta == null) return;
        synchronized (QUEUE_LOCK) {
            SharedPreferences p = prefs(context);
            JSONArray arr;
            try {
                arr = new JSONArray(p.getString(KEY_PENDING_TRACKS, "[]"));
            } catch (Exception e) {
                arr = new JSONArray();
            }
            arr.put(trackMeta);
            p.edit().putString(KEY_PENDING_TRACKS, arr.toString()).apply();
        }
    }

    public static void notifyTrackDownloaded(JSONObject trackMeta) {
        QuickSaveBubblePlugin plugin = activeInstance;
        if (plugin == null) return;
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
            plugin.notifyListeners("onTrackDownloaded", payload, true);
        } catch (Exception ignored) {}
    }
}
