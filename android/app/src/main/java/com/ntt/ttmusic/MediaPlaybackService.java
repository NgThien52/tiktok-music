package com.ntt.ttmusic;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.annotation.Nullable;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MediaPlaybackService extends Service {
    public static final String CHANNEL_ID = "ttmusic_media_player_v2";
    public static final int NOTIFICATION_ID = 1001;

    public static final String ACTION_UPDATE = "com.ntt.ttmusic.ACTION_UPDATE";
    public static final String ACTION_STOP = "com.ntt.ttmusic.ACTION_STOP";
    public static final String ACTION_PREV = "com.ntt.ttmusic.ACTION_PREV";
    public static final String ACTION_TOGGLE = "com.ntt.ttmusic.ACTION_TOGGLE";
    public static final String ACTION_NEXT = "com.ntt.ttmusic.ACTION_NEXT";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_AUTHOR = "author";
    public static final String EXTRA_COVER_URL = "coverUrl";
    public static final String EXTRA_IS_PLAYING = "isPlaying";
    public static final String EXTRA_DURATION_MS = "durationMs";
    public static final String EXTRA_POSITION_MS = "positionMs";

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock = null;
    private final ExecutorService imageExecutor = Executors.newSingleThreadExecutor();

    private String currentTitle = "TikTok Music";
    private String currentAuthor = "";
    private String currentCoverUrl = "";
    private Bitmap currentArtwork = null;
    private boolean currentIsPlaying = false;
    private long currentDurationMs = 0L;
    private long currentPositionMs = 0L;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        initMediaSession();
    }

    private void initMediaSession() {
        mediaSession = new MediaSession(this, "TikTokMusicSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                MainActivity.dispatchMediaControl("play");
            }

            @Override
            public void onPause() {
                MainActivity.dispatchMediaControl("pause");
            }

            @Override
            public void onSkipToNext() {
                MainActivity.dispatchMediaControl("next");
            }

            @Override
            public void onSkipToPrevious() {
                MainActivity.dispatchMediaControl("prev");
            }

            @Override
            public void onSeekTo(long pos) {
                MainActivity.dispatchMediaSeek(pos);
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            releaseWakeLock();
            if (mediaSession != null) {
                mediaSession.setActive(false);
            }
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_PREV.equals(action)) {
            MainActivity.dispatchMediaControl("prev");
            return START_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            MainActivity.dispatchMediaControl("toggle");
            return START_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            MainActivity.dispatchMediaControl("next");
            return START_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            String title = intent.getStringExtra(EXTRA_TITLE);
            String author = intent.getStringExtra(EXTRA_AUTHOR);
            String coverUrl = intent.getStringExtra(EXTRA_COVER_URL);
            currentTitle = (title != null && !title.trim().isEmpty()) ? title : "TikTok Music";
            currentAuthor = (author != null) ? author : "";
            currentIsPlaying = intent.getBooleanExtra(EXTRA_IS_PLAYING, false);
            currentDurationMs = Math.max(0L, intent.getLongExtra(EXTRA_DURATION_MS, 0L));
            currentPositionMs = Math.max(0L, intent.getLongExtra(EXTRA_POSITION_MS, 0L));

            if (currentIsPlaying) {
                acquireWakeLock();
            } else {
                releaseWakeLock();
            }

            String safeCover = (coverUrl != null) ? coverUrl.trim() : "";
            if (!safeCover.equals(currentCoverUrl)) {
                currentCoverUrl = safeCover;
                if (safeCover.startsWith("http://") || safeCover.startsWith("https://")) {
                    loadArtworkAsync(safeCover);
                } else {
                    currentArtwork = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
                }
            } else if (currentArtwork == null) {
                currentArtwork = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
            }

            updateMediaSessionState();
            postForegroundNotification();
        }

        return START_STICKY;
    }

    private void loadArtworkAsync(final String urlStr) {
        imageExecutor.execute(() -> {
            Bitmap loaded = null;
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                conn.setDoInput(true);
                conn.connect();
                try (InputStream is = conn.getInputStream()) {
                    loaded = BitmapFactory.decodeStream(is);
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }

            if (loaded != null && urlStr.equals(currentCoverUrl)) {
                currentArtwork = loaded;
                updateMediaSessionState();
                postForegroundNotification();
            }
        });
    }

    private void updateMediaSessionState() {
        if (mediaSession == null) return;
        mediaSession.setActive(true);

        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, currentAuthor.isEmpty() ? "TikTok Music" : currentAuthor)
            .putLong(MediaMetadata.METADATA_KEY_DURATION, currentDurationMs > 0 ? currentDurationMs : -1L);

        if (currentArtwork != null) {
            metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, currentArtwork);
            metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, currentArtwork);
        }
        mediaSession.setMetadata(metaBuilder.build());

        long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SEEK_TO;

        int state = currentIsPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        float speed = currentIsPlaying ? 1.0f : 0.0f;

        PlaybackState playbackState = new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, currentPositionMs, speed)
            .build();
        mediaSession.setPlaybackState(playbackState);
    }

    private void postForegroundNotification() {
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPendingIntent = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent prevPending = createActionPendingIntent(ACTION_PREV, 1);
        PendingIntent togglePending = createActionPendingIntent(ACTION_TOGGLE, 2);
        PendingIntent nextPending = createActionPendingIntent(ACTION_NEXT, 3);

        int playPauseIcon = currentIsPlaying
            ? android.R.drawable.ic_media_pause
            : android.R.drawable.ic_media_play;
        String playPauseLabel = currentIsPlaying ? "Tạm dừng" : "Phát";

        Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        Notification.Action prevAction = new Notification.Action.Builder(
            Icon.createWithResource(this, android.R.drawable.ic_media_previous),
            "Trước",
            prevPending
        ).build();

        Notification.Action toggleAction = new Notification.Action.Builder(
            Icon.createWithResource(this, playPauseIcon),
            playPauseLabel,
            togglePending
        ).build();

        Notification.Action nextAction = new Notification.Action.Builder(
            Icon.createWithResource(this, android.R.drawable.ic_media_next),
            "Tiếp",
            nextPending
        ).build();

        Notification.MediaStyle mediaStyle = new Notification.MediaStyle()
            .setMediaSession(mediaSession.getSessionToken())
            .setShowActionsInCompactView(0, 1, 2);

        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(currentTitle)
            .setContentText(currentAuthor.isEmpty() ? "TikTok Music" : currentAuthor)
            .setContentIntent(contentPendingIntent)
            .setOngoing(currentIsPlaying)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setColorized(true)
            .addAction(prevAction)
            .addAction(toggleAction)
            .addAction(nextAction)
            .setStyle(mediaStyle);

        if (currentArtwork != null) {
            builder.setLargeIcon(currentArtwork);
        }

        return builder.build();
    }

    private PendingIntent createActionPendingIntent(String action, int requestCode) {
        Intent intent = new Intent(this, MediaPlaybackService.class);
        intent.setAction(action);
        return PendingIntent.getService(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Trình phát nhạc TikTok Music",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Trình phát nhạc trên thanh thông báo và màn hình khóa");
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TTMusic::MediaService");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(4 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onDestroy() {
        releaseWakeLock();
        imageExecutor.shutdownNow();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
