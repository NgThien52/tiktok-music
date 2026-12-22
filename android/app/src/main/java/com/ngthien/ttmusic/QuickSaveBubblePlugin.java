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
import org.json.JSONArray;

@CapacitorPlugin(name = "QuickSaveBubble")
public class QuickSaveBubblePlugin extends Plugin {
    private static volatile QuickSaveBubblePlugin activeInstance = null;
    private static final String PREFS_NAME = "quick_save_bubble_prefs";
    private static final String KEY_PENDING_LINKS = "pending_tiktok_links";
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

    public static void enqueuePendingLink(Context context, String url) {
        if (context == null || url == null || url.trim().isEmpty()) return;
        String clean = url.trim();
        synchronized (QUEUE_LOCK) {
            SharedPreferences prefs = context.getApplicationContext()
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PENDING_LINKS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                boolean exists = false;
                for (int i = 0; i < arr.length(); i++) {
                    if (clean.equals(arr.optString(i))) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    arr.put(clean);
                    prefs.edit().putString(KEY_PENDING_LINKS, arr.toString()).apply();
                }
            } catch (Exception e) {
                JSONArray arr = new JSONArray();
                arr.put(clean);
                prefs.edit().putString(KEY_PENDING_LINKS, arr.toString()).apply();
            }
        }
    }

    public static void notifyLinkCaptured(Context context, String url) {
        enqueuePendingLink(context, url);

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
            JSObject payload = new JSObject();
            payload.put("url", url);
            plugin.notifyListeners("onTikTokLinkCaptured", payload, true);
        } else {
            // Link đã được lưu an toàn vào SharedPreferences; báo thành công để người dùng biết link đã nhận
            FloatingBubbleService.updateState("success");
        }
    }
}
