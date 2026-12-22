package com.ngthien.ttmusic;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "QuickSaveBubble")
public class QuickSaveBubblePlugin extends Plugin {
    private static volatile QuickSaveBubblePlugin activeInstance = null;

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
    public void reportSaveResult(PluginCall call) {
        String status = call.getString("status", "idle");
        FloatingBubbleService.updateState(status);
        call.resolve();
    }

    public static void notifyLinkCaptured(String url) {
        QuickSaveBubblePlugin plugin = activeInstance;
        if (plugin != null) {
            JSObject payload = new JSObject();
            payload.put("url", url);
            plugin.notifyListeners("onTikTokLinkCaptured", payload, true);
        } else {
            FloatingBubbleService.updateState("error");
        }
    }
}
