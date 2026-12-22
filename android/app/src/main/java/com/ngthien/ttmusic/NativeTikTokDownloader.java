package com.ngthien.ttmusic;

import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.widget.Toast;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * Tải âm thanh TikTok hoàn toàn ở tầng Native (không phụ thuộc WebView).
 * Dùng cùng endpoint đang chạy tốt trong app React: https://www.tikwm.com/api/?url=...
 */
public class NativeTikTokDownloader {
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s\"'<>]+");
    private static final Pattern IFRAME_PATTERN = Pattern.compile("/player/v1/(\\d{15,25})");
    private static final String USER_AGENT =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    private static final String API_ENDPOINT = "https://www.tikwm.com/api/?url=";
    private static final int TIMEOUT_MS = 15000;
    private static final long MIN_AUDIO_BYTES = 10 * 1024;

    public static void downloadAndSave(Context context, String rawUrl) {
        if (context == null) {
            FloatingBubbleService.updateState("error");
            return;
        }
        final Context appCtx = context.getApplicationContext();

        EXECUTOR.execute(() -> {
            File outputFile = null;
            try {
                Matcher urlMatcher = URL_PATTERN.matcher(rawUrl != null ? rawUrl : "");
                if (!urlMatcher.find()) {
                    fail(appCtx, "Lỗi: không tìm thấy link TikTok hợp lệ");
                    return;
                }

                String targetUrl = urlMatcher.group(0);
                Matcher iframeMatcher = IFRAME_PATTERN.matcher(targetUrl);
                if (iframeMatcher.find()) {
                    targetUrl = "https://www.tiktok.com/@tiktok/video/" + iframeMatcher.group(1);
                }
                if (targetUrl.contains("/music/")) {
                    fail(appCtx, "Hãy mở 1 video dùng nhạc này, không phải trang nhạc");
                    return;
                }

                // 1. Kiểm tra trùng lặp trước khi tải
                if (QuickSaveBubblePlugin.isUrlSaved(appCtx, targetUrl)) {
                    toast(appCtx, "Bài nhạc này đã có trong kho");
                    FloatingBubbleService.updateState("idle");
                    return;
                }

                // 2. Gọi API tách link nhạc
                FloatingBubbleService.updateState("loading");
                JSONObject json = fetchApiJson(targetUrl);

                if (json.optInt("code", -1) != 0 || json.isNull("data")) {
                    String msg = json.optString("msg", "không lấy được dữ liệu");
                    throw new ApiException("Lỗi API: " + msg);
                }

                JSONObject data = json.getJSONObject("data");
                JSONObject musicInfo = data.optJSONObject("music_info");
                JSONObject authorObj = data.optJSONObject("author");

                String audioUrl = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("play", "") : "",
                    data.optString("music", ""),
                    data.optString("play", "")
                );
                if (audioUrl.isEmpty()) {
                    throw new ApiException("Lỗi API: không lấy được luồng âm thanh");
                }

                String videoTitle = data.optString("title", "");
                if (videoTitle.length() > 60) {
                    videoTitle = videoTitle.substring(0, 60);
                }
                String title = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("title", "") : "",
                    videoTitle,
                    "TikTok Audio " + System.currentTimeMillis()
                );
                String author = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("author", "") : "",
                    authorObj != null ? authorObj.optString("nickname", "") : "",
                    "TikTok Creator"
                );
                String cover = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("cover", "") : "",
                    data.optString("cover", "")
                );

                // 3. Tải file âm thanh xuống filesDir/native_tracks
                File dir = new File(appCtx.getFilesDir(), "native_tracks");
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new Exception("không tạo được thư mục lưu nhạc");
                }

                String trackId = "tt_" + System.currentTimeMillis();
                outputFile = new File(dir, trackId + ".mp3");
                downloadToFile(audioUrl, outputFile);

                if (!outputFile.exists() || outputFile.length() <= MIN_AUDIO_BYTES) {
                    throw new Exception("file âm thanh tải về rỗng hoặc không hợp lệ");
                }

                JSONObject trackMeta = new JSONObject();
                trackMeta.put("id", trackId);
                trackMeta.put("title", title);
                trackMeta.put("author", author);
                trackMeta.put("cover", cover);
                trackMeta.put("filePath", outputFile.getAbsolutePath());
                trackMeta.put("sourceUrl", targetUrl);
                trackMeta.put("createdAt", System.currentTimeMillis());

                QuickSaveBubblePlugin.addPendingTrack(appCtx, trackMeta);
                QuickSaveBubblePlugin.addSavedUrl(appCtx, targetUrl);

                // 4. Phản hồi trực quan
                vibrate(appCtx, 50);
                toast(appCtx, "Đã lưu: " + title);
                FloatingBubbleService.updateState("success");
                QuickSaveBubblePlugin.notifyTrackDownloaded(trackMeta);
            } catch (Exception e) {
                if (outputFile != null && outputFile.exists()) {
                    outputFile.delete();
                }
                String reason = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                if (!(e instanceof ApiException) && !reason.startsWith("Lỗi")) {
                    reason = "Lỗi: " + reason;
                }
                fail(appCtx, reason);
            }
        });
    }

    private static class ApiException extends Exception {
        ApiException(String message) {
            super(message);
        }
    }

    private static void fail(Context ctx, String reason) {
        toast(ctx, reason);
        FloatingBubbleService.updateState("error");
    }

    private static void toast(Context ctx, String message) {
        MAIN.post(() -> Toast.makeText(ctx, message, Toast.LENGTH_SHORT).show());
    }

    private static JSONObject fetchApiJson(String targetUrl) throws Exception {
        String apiUrl = API_ENDPOINT + URLEncoder.encode(targetUrl, "UTF-8");
        Exception lastError = null;
        // TikWM giới hạn tốc độ (1 request/giây) => thử lại tối đa 3 lần
        for (int attempt = 0; attempt < 3; attempt++) {
            try {
                String text = httpGetString(apiUrl);
                JSONObject json = new JSONObject(text);
                String msg = json.optString("msg", "").toLowerCase();
                if (json.optInt("code", -1) != 0 && msg.contains("limit")) {
                    Thread.sleep(1600);
                    continue;
                }
                return json;
            } catch (java.io.IOException e) {
                lastError = e;
                Thread.sleep(800);
            }
        }
        if (lastError != null) {
            throw new Exception("lỗi mạng khi gọi API (" + lastError.getMessage() + ")");
        }
        throw new ApiException("Lỗi API: quá giới hạn tốc độ, hãy thử lại sau vài giây");
    }

    private static String firstNonEmpty(String... values) {
        for (String v : values) {
            if (v != null && !v.trim().isEmpty() && !"null".equals(v.trim())) {
                return v.trim();
            }
        }
        return "";
    }

    private static HttpURLConnection openConnection(String urlStr, String accept) throws Exception {
        String currentUrl = urlStr;
        // Tự xử lý redirect (kể cả chuyển http -> https mà HttpURLConnection không tự theo)
        for (int redirects = 0; redirects < 8; redirects++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(TIMEOUT_MS);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Accept", accept);

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new Exception("redirect thiếu Location");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new java.io.IOException("HTTP " + code);
            }
            return conn;
        }
        throw new Exception("quá nhiều lần chuyển hướng");
    }

    private static String httpGetString(String urlStr) throws Exception {
        HttpURLConnection conn = openConnection(urlStr, "application/json");
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } finally {
            conn.disconnect();
        }
    }

    private static void downloadToFile(String urlStr, File dest) throws Exception {
        HttpURLConnection conn = openConnection(urlStr, "*/*");
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream fos = new FileOutputStream(dest)) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                fos.write(buf, 0, n);
            }
            fos.flush();
        } finally {
            conn.disconnect();
        }
    }

    private static void vibrate(Context ctx, long ms) {
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {}
    }
}
