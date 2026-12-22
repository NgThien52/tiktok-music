package com.ngthien.ttmusic;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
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

public class NativeTikTokDownloader {
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Pattern URL_PATTERN = Pattern.compile("https?://[^\\s\"'<>]+");
    private static final Pattern IFRAME_PATTERN = Pattern.compile("/player/v1/(\\d{15,25})");
    private static final String USER_AGENT =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

    public static void downloadAndSave(Context context, String rawUrl) {
        if (context == null) {
            FloatingBubbleService.updateState("error");
            return;
        }
        final Context appCtx = context.getApplicationContext();
        FloatingBubbleService.updateState("loading");

        EXECUTOR.execute(() -> {
            File outputFile = null;
            try {
                Matcher urlMatcher = URL_PATTERN.matcher(rawUrl != null ? rawUrl : "");
                if (!urlMatcher.find()) {
                    FloatingBubbleService.updateState("error");
                    return;
                }

                String targetUrl = urlMatcher.group(0);
                Matcher iframeMatcher = IFRAME_PATTERN.matcher(targetUrl);
                if (iframeMatcher.find()) {
                    targetUrl = "https://www.tiktok.com/@tiktok/video/" + iframeMatcher.group(1);
                }
                if (targetUrl.contains("/music/")) {
                    FloatingBubbleService.updateState("error");
                    return;
                }

                if (QuickSaveBubblePlugin.isNativeTrackQueued(appCtx, targetUrl)) {
                    vibrateShort(appCtx);
                    FloatingBubbleService.updateState("success");
                    return;
                }

                String apiUrl = "https://www.tikwm.com/api/?url=" + URLEncoder.encode(targetUrl, "UTF-8");
                String jsonText = httpGetString(apiUrl);
                JSONObject json = new JSONObject(jsonText);

                if (json.optInt("code", -1) != 0 || json.isNull("data")) {
                    throw new Exception(json.optString("msg", "TikWM API returned error"));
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
                    throw new Exception("No audio stream found");
                }

                String rawVideoTitle = data.optString("title", "");
                if (rawVideoTitle.length() > 60) {
                    rawVideoTitle = rawVideoTitle.substring(0, 60);
                }
                String title = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("title", "") : "",
                    rawVideoTitle,
                    "Nhạc TikTok #" + (System.currentTimeMillis() % 10000)
                );
                String author = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("author", "") : "",
                    authorObj != null ? authorObj.optString("nickname", "") : "",
                    "TikTok Creator"
                );
                String cover = firstNonEmpty(
                    musicInfo != null ? musicInfo.optString("cover", "") : "",
                    data.optString("cover", ""),
                    ""
                );

                File dir = new File(appCtx.getFilesDir(), "offline_tracks");
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new Exception("Could not create offline_tracks directory");
                }

                String trackId = "tt_" + System.currentTimeMillis();
                outputFile = new File(dir, trackId + ".mp3");
                httpDownloadToFile(audioUrl, outputFile);

                if (!outputFile.exists() || outputFile.length() < 1024) {
                    throw new Exception("Downloaded audio file is empty");
                }

                JSONObject trackMeta = new JSONObject();
                trackMeta.put("id", trackId);
                trackMeta.put("title", title);
                trackMeta.put("author", author);
                trackMeta.put("cover", cover);
                trackMeta.put("localFilePath", outputFile.getAbsolutePath());
                trackMeta.put("originalUrl", targetUrl);
                trackMeta.put("createdAt", System.currentTimeMillis());

                QuickSaveBubblePlugin.enqueueNativeTrack(appCtx, trackMeta);
                vibrateShort(appCtx);
                FloatingBubbleService.updateState("success");
                QuickSaveBubblePlugin.notifyNativeTrackSaved(trackMeta);
            } catch (Exception e) {
                if (outputFile != null && outputFile.exists()) {
                    outputFile.delete();
                }
                FloatingBubbleService.updateState("error");
            }
        });
    }

    private static String firstNonEmpty(String... values) {
        for (String v : values) {
            if (v != null && !v.trim().isEmpty()) {
                return v.trim();
            }
        }
        return "";
    }

    private static HttpURLConnection openConnectionWithRedirects(String urlStr) throws Exception {
        String currentUrl = urlStr;
        for (int redirects = 0; redirects < 6; redirects++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(25000);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Accept", "*/*");

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new Exception("Redirect without Location header");
                }
                currentUrl = new URL(new URL(currentUrl), location).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new Exception("HTTP error " + code);
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }

    private static String httpGetString(String urlStr) throws Exception {
        HttpURLConnection conn = openConnectionWithRedirects(urlStr);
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

    private static void httpDownloadToFile(String urlStr, File dest) throws Exception {
        HttpURLConnection conn = openConnectionWithRedirects(urlStr);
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

    private static void vibrateShort(Context ctx) {
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                vibrator.vibrate(VibrationEffect.createOneShot(55, VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {}
    }
}
