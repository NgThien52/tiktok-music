package com.ngthien.ttmusic;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private String pendingSharedText = null;
    private OnBackPressedCallback backCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new ShareBridge(), "AndroidShareBridge");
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
    }
}
