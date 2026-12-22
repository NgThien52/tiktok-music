package com.ngthien.ttmusic;

import android.accessibilityservice.AccessibilityService;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class TikTokAutoSaveAccessibilityService extends AccessibilityService {
    private static volatile TikTokAutoSaveAccessibilityService instance = null;
    private static final Pattern TIKTOK_URL_PATTERN =
        Pattern.compile("https?://[^\\s\"'<>]*(?:tiktok\\.com|vt\\.tiktok\\.com|vm\\.tiktok\\.com)[^\\s\"'<>]*", Pattern.CASE_INSENSITIVE);

    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Chỉ quét cây giao diện khi người dùng chạm vào bong bóng nổi.
    }

    @Override
    public void onInterrupt() {
        // No-op
    }

    @Override
    public void onDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    public static boolean isServiceEnabled(Context context) {
        if (instance != null) return true;
        if (context == null) return false;
        String enabledServices = Settings.Secure.getString(
            context.getContentResolver(),
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (TextUtils.isEmpty(enabledServices)) return false;
        ComponentName expected = new ComponentName(context, TikTokAutoSaveAccessibilityService.class);
        String flatName = expected.flattenToString();
        String shortName = expected.flattenToShortString();
        return enabledServices.contains(flatName) || enabledServices.contains(shortName);
    }

    public static boolean triggerQuickSave(Context context) {
        TikTokAutoSaveAccessibilityService svc = instance;
        if (svc == null) {
            return false;
        }
        svc.runAutoCopyFlow();
        return true;
    }

    private void runAutoCopyFlow() {
        handler.post(() -> {
            AccessibilityNodeInfo root = findTikTokRoot();
            if (root == null) {
                FloatingBubbleService.updateState("error");
                return;
            }

            AccessibilityNodeInfo shareBtn = findNodeByKeywords(root, new String[]{"chia sẻ", "share"});
            if (shareBtn == null || !performClickOnSelfOrParent(shareBtn)) {
                FloatingBubbleService.updateState("error");
                return;
            }

            // Chờ 450ms để bảng chia sẻ TikTok trượt lên
            handler.postDelayed(() -> attemptCopyLink(true), 450);
        });
    }

    private void attemptCopyLink(boolean allowHorizontalScroll) {
        AccessibilityNodeInfo root = findTikTokRoot();
        if (root == null) {
            root = getRootInActiveWindow();
        }
        if (root == null) {
            FloatingBubbleService.updateState("error");
            return;
        }

        AccessibilityNodeInfo copyBtn = findNodeByKeywords(root, new String[]{"sao chép liên kết", "copy link"});
        if (copyBtn != null && performClickOnSelfOrParent(copyBtn)) {
            handler.postDelayed(this::readClipboardAndDispatch, 300);
            return;
        }

        if (allowHorizontalScroll) {
            AccessibilityNodeInfo scrollable = findHorizontalScrollable(root);
            if (scrollable != null && scrollable.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) {
                handler.postDelayed(() -> attemptCopyLink(false), 260);
                return;
            }
        }

        FloatingBubbleService.updateState("error");
    }

    private void readClipboardAndDispatch() {
        ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        String capturedUrl = null;
        if (clipboard != null && clipboard.hasPrimaryClip()) {
            ClipData clip = clipboard.getPrimaryClip();
            if (clip != null && clip.getItemCount() > 0) {
                CharSequence raw = clip.getItemAt(0).coerceToText(this);
                if (raw != null) {
                    Matcher m = TIKTOK_URL_PATTERN.matcher(raw.toString());
                    if (m.find()) {
                        capturedUrl = m.group(0);
                    }
                }
            }
        }

        if (capturedUrl != null && !capturedUrl.isEmpty()) {
            QuickSaveBubblePlugin.notifyLinkCaptured(this, capturedUrl);
        } else {
            FloatingBubbleService.updateState("error");
        }
    }

    private AccessibilityNodeInfo findTikTokRoot() {
        AccessibilityNodeInfo activeRoot = getRootInActiveWindow();
        if (isTikTokNode(activeRoot)) {
            return activeRoot;
        }
        List<AccessibilityWindowInfo> windows = getWindows();
        if (windows != null) {
            for (AccessibilityWindowInfo win : windows) {
                AccessibilityNodeInfo winRoot = win.getRoot();
                if (isTikTokNode(winRoot)) {
                    return winRoot;
                }
            }
        }
        return null;
    }

    private boolean isTikTokNode(AccessibilityNodeInfo node) {
        if (node == null || node.getPackageName() == null) return false;
        String pkg = node.getPackageName().toString();
        return "com.ss.android.ugc.trill".equals(pkg) || "com.zhiliaoapp.musically".equals(pkg);
    }

    private AccessibilityNodeInfo findNodeByKeywords(AccessibilityNodeInfo node, String[] keywords) {
        if (node == null) return null;
        String desc = node.getContentDescription() != null
            ? node.getContentDescription().toString().toLowerCase(Locale.ROOT)
            : "";
        String text = node.getText() != null
            ? node.getText().toString().toLowerCase(Locale.ROOT)
            : "";

        for (String kw : keywords) {
            if ((!desc.isEmpty() && desc.contains(kw)) || (!text.isEmpty() && text.contains(kw))) {
                return node;
            }
        }

        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            AccessibilityNodeInfo found = findNodeByKeywords(child, keywords);
            if (found != null) return found;
        }
        return null;
    }

    private AccessibilityNodeInfo findHorizontalScrollable(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isScrollable()) {
            CharSequence cls = node.getClassName();
            String clsName = cls != null ? cls.toString().toLowerCase(Locale.ROOT) : "";
            if (clsName.contains("horizontal") || clsName.contains("recyclerview")) {
                return node;
            }
        }
        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            AccessibilityNodeInfo found = findHorizontalScrollable(node.getChild(i));
            if (found != null) return found;
        }
        return null;
    }

    private boolean performClickOnSelfOrParent(AccessibilityNodeInfo node) {
        AccessibilityNodeInfo current = node;
        int depth = 0;
        while (current != null && depth < 6) {
            if (current.isClickable() && current.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                return true;
            }
            current = current.getParent();
            depth++;
        }
        return node.performAction(AccessibilityNodeInfo.ACTION_CLICK);
    }
}
