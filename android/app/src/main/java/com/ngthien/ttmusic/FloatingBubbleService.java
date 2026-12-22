package com.ngthien.ttmusic;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;

public class FloatingBubbleService extends Service {
    public static volatile boolean isRunning = false;
    private static volatile FloatingBubbleService instance = null;

    private static final String CHANNEL_ID = "quick_save_bubble_channel";
    private static final int NOTIFICATION_ID = 4201;

    private WindowManager windowManager;
    private FrameLayout bubbleView;
    private TextView iconView;
    private ProgressBar loadingSpinner;
    private GradientDrawable bubbleBg;
    private WindowManager.LayoutParams layoutParams;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable resetStateRunnable;

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        isRunning = true;
        createNotificationChannel();
        startAsForeground();
        setupBubbleView();
    }

    private void createNotificationChannel() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Bong bóng lưu nhanh TikTok Music",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Giữ bong bóng lưu nhạc 1 chạm hoạt động trên màn hình.");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }
    }

    private void startAsForeground() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("TikTok Music")
            .setContentText("Bong bóng lưu nhạc 1 chạm đang bật")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        ));
    }

    private void setupBubbleView() {
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        int sizePx = dp(48);

        bubbleBg = new GradientDrawable();
        bubbleBg.setShape(GradientDrawable.OVAL);
        bubbleBg.setColor(Color.parseColor("#141417"));
        bubbleBg.setStroke(dp(1), Color.parseColor("#3F3F46"));

        bubbleView = new FrameLayout(this);
        bubbleView.setBackground(bubbleBg);
        bubbleView.setElevation(dp(6));

        iconView = new TextView(this);
        iconView.setText("♪");
        iconView.setTextColor(Color.WHITE);
        iconView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        iconView.setTypeface(Typeface.DEFAULT_BOLD);
        iconView.setGravity(Gravity.CENTER);
        FrameLayout.LayoutParams iconLp = new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        );
        bubbleView.addView(iconView, iconLp);

        loadingSpinner = new ProgressBar(this);
        loadingSpinner.setIndeterminate(true);
        loadingSpinner.setIndeterminateTintList(ColorStateList.valueOf(Color.WHITE));
        loadingSpinner.setVisibility(View.GONE);
        int spinnerSize = dp(24);
        FrameLayout.LayoutParams spinnerLp = new FrameLayout.LayoutParams(spinnerSize, spinnerSize, Gravity.CENTER);
        bubbleView.addView(loadingSpinner, spinnerLp);

        DisplayMetrics metrics = getResources().getDisplayMetrics();
        int screenWidth = metrics.widthPixels;
        int screenHeight = metrics.heightPixels;
        int edgeMargin = dp(8);

        layoutParams = new WindowManager.LayoutParams(
            sizePx,
            sizePx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        );
        layoutParams.gravity = Gravity.TOP | Gravity.START;
        layoutParams.x = screenWidth - sizePx - edgeMargin;
        layoutParams.y = Math.round(screenHeight * 0.42f);

        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        bubbleView.setOnTouchListener(new View.OnTouchListener() {
            private int initialX;
            private int initialY;
            private float initialTouchX;
            private float initialTouchY;
            private boolean isDragging;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        initialX = layoutParams.x;
                        initialY = layoutParams.y;
                        initialTouchX = event.getRawX();
                        initialTouchY = event.getRawY();
                        isDragging = false;
                        return true;

                    case MotionEvent.ACTION_MOVE:
                        int dx = Math.round(event.getRawX() - initialTouchX);
                        int dy = Math.round(event.getRawY() - initialTouchY);
                        if (!isDragging && (Math.abs(dx) > touchSlop || Math.abs(dy) > touchSlop)) {
                            isDragging = true;
                        }
                        if (isDragging) {
                            DisplayMetrics dm = getResources().getDisplayMetrics();
                            int maxY = Math.max(dp(40), dm.heightPixels - sizePx - dp(40));
                            layoutParams.x = Math.max(0, Math.min(dm.widthPixels - sizePx, initialX + dx));
                            layoutParams.y = Math.max(dp(40), Math.min(maxY, initialY + dy));
                            if (windowManager != null && bubbleView != null) {
                                windowManager.updateViewLayout(bubbleView, layoutParams);
                            }
                        }
                        return true;

                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        if (!isDragging && event.getActionMasked() == MotionEvent.ACTION_UP) {
                            onBubbleTapped();
                        } else {
                            snapToEdge(sizePx, edgeMargin);
                        }
                        return true;
                }
                return false;
            }
        });

        if (windowManager != null) {
            windowManager.addView(bubbleView, layoutParams);
        }
    }

    private void snapToEdge(int sizePx, int edgeMargin) {
        if (windowManager == null || bubbleView == null) return;
        int screenWidth = getResources().getDisplayMetrics().widthPixels;
        int startX = layoutParams.x;
        int targetX = (startX + sizePx / 2 < screenWidth / 2)
            ? edgeMargin
            : (screenWidth - sizePx - edgeMargin);

        ValueAnimator animator = ValueAnimator.ofInt(startX, targetX);
        animator.setDuration(220);
        animator.setInterpolator(new DecelerateInterpolator());
        animator.addUpdateListener(anim -> {
            if (windowManager != null && bubbleView != null && bubbleView.isAttachedToWindow()) {
                layoutParams.x = (int) anim.getAnimatedValue();
                try {
                    windowManager.updateViewLayout(bubbleView, layoutParams);
                } catch (Exception ignored) {}
            }
        });
        animator.start();
    }

    private void onBubbleTapped() {
        applyState("loading");
        if (!TikTokAutoSaveAccessibilityService.triggerQuickSave(this)) {
            applyState("error");
        }
    }

    public static void updateState(String state) {
        FloatingBubbleService svc = instance;
        if (svc != null) {
            svc.mainHandler.post(() -> svc.applyState(state));
        }
    }

    private void applyState(String state) {
        if (bubbleBg == null || iconView == null || loadingSpinner == null) return;
        if (resetStateRunnable != null) {
            mainHandler.removeCallbacks(resetStateRunnable);
            resetStateRunnable = null;
        }

        if ("loading".equals(state)) {
            bubbleBg.setColor(Color.parseColor("#1C1C21"));
            bubbleBg.setStroke(dp(1), Color.parseColor("#A1A1AA"));
            iconView.setVisibility(View.GONE);
            loadingSpinner.setVisibility(View.VISIBLE);
        } else if ("success".equals(state)) {
            bubbleBg.setColor(Color.parseColor("#16A34A"));
            bubbleBg.setStroke(dp(1), Color.parseColor("#4ADE80"));
            loadingSpinner.setVisibility(View.GONE);
            iconView.setVisibility(View.VISIBLE);
            iconView.setText("✓");
            resetStateRunnable = () -> applyState("idle");
            mainHandler.postDelayed(resetStateRunnable, 2000);
        } else if ("error".equals(state)) {
            bubbleBg.setColor(Color.parseColor("#DC2626"));
            bubbleBg.setStroke(dp(1), Color.parseColor("#F87171"));
            loadingSpinner.setVisibility(View.GONE);
            iconView.setVisibility(View.VISIBLE);
            iconView.setText("✕");
            resetStateRunnable = () -> applyState("idle");
            mainHandler.postDelayed(resetStateRunnable, 2000);
        } else {
            bubbleBg.setColor(Color.parseColor("#141417"));
            bubbleBg.setStroke(dp(1), Color.parseColor("#3F3F46"));
            loadingSpinner.setVisibility(View.GONE);
            iconView.setVisibility(View.VISIBLE);
            iconView.setText("♪");
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        instance = null;
        if (resetStateRunnable != null) {
            mainHandler.removeCallbacks(resetStateRunnable);
        }
        if (windowManager != null && bubbleView != null) {
            try {
                windowManager.removeView(bubbleView);
            } catch (Exception ignored) {}
            bubbleView = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
