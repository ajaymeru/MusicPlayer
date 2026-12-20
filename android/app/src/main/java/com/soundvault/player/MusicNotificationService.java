package com.soundvault.player;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.IBinder;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Base64;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.media.app.NotificationCompat.MediaStyle;

public class MusicNotificationService extends Service {

    public static final String CHANNEL_ID = "soundvault_playback_channel";
    public static final int NOTIFICATION_ID = 1001;

    public static final String ACTION_UPDATE = "com.soundvault.player.ACTION_UPDATE";
    public static final String ACTION_STOP = "com.soundvault.player.ACTION_STOP";
    public static final String ACTION_PREV = "com.soundvault.player.ACTION_PREV";
    public static final String ACTION_PLAY_PAUSE = "com.soundvault.player.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.soundvault.player.ACTION_NEXT";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_ARTIST = "artist";
    public static final String EXTRA_ALBUM = "album";
    public static final String EXTRA_COVER = "cover";
    public static final String EXTRA_IS_PLAYING = "isPlaying";
    public static final String EXTRA_DURATION_MS = "durationMs";
    public static final String EXTRA_POSITION_MS = "positionMs";

    public interface ActionCallback {
        void onAction(String action, long seekMs);
    }

    private static ActionCallback actionCallback;

    public static void setActionCallback(@Nullable ActionCallback callback) {
        actionCallback = callback;
    }

    private MediaSessionCompat mediaSession;
    private String currentTitle = "SoundVault";
    private String currentArtist = "";
    private String currentAlbum = "";
    private String lastCoverKey = "";
    private Bitmap currentArt = null;
    private boolean currentIsPlaying = false;
    private long currentDurationMs = 0L;
    private long currentPositionMs = 0L;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();

        mediaSession = new MediaSessionCompat(this, "SoundVaultMediaSession");
        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                dispatch("play", -1);
            }

            @Override
            public void onPause() {
                dispatch("pause", -1);
            }

            @Override
            public void onSkipToNext() {
                dispatch("next", -1);
            }

            @Override
            public void onSkipToPrevious() {
                dispatch("prev", -1);
            }

            @Override
            public void onSeekTo(long pos) {
                dispatch("seek", pos);
            }

            @Override
            public void onStop() {
                dispatch("pause", -1);
            }
        });
        mediaSession.setActive(true);
    }

    private void dispatch(String action, long seekMs) {
        if (actionCallback != null) {
            actionCallback.onAction(action, seekMs);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopForegroundCompat(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_PREV.equals(action)) {
            dispatch("prev", -1);
            return START_STICKY;
        }

        if (ACTION_NEXT.equals(action)) {
            dispatch("next", -1);
            return START_STICKY;
        }

        if (ACTION_PLAY_PAUSE.equals(action)) {
            dispatch(currentIsPlaying ? "pause" : "play", -1);
            return START_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            currentTitle = safeStr(intent.getStringExtra(EXTRA_TITLE), "SoundVault");
            currentArtist = safeStr(intent.getStringExtra(EXTRA_ARTIST), "");
            currentAlbum = safeStr(intent.getStringExtra(EXTRA_ALBUM), "");
            currentIsPlaying = intent.getBooleanExtra(EXTRA_IS_PLAYING, false);
            currentDurationMs = Math.max(0L, intent.getLongExtra(EXTRA_DURATION_MS, 0L));
            currentPositionMs = Math.max(0L, intent.getLongExtra(EXTRA_POSITION_MS, 0L));

            String cover = intent.getStringExtra(EXTRA_COVER);
            updateCoverBitmap(cover);

            updateMediaSession();
            Notification notification = buildNotification();

            if (currentIsPlaying) {
                startForegroundCompat(notification);
            } else {
                // Keep notification visible while paused so user can resume or swipe away
                stopForegroundCompat(false);
                try {
                    NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, notification);
                } catch (SecurityException ignored) {
                    // POST_NOTIFICATIONS not granted yet on Android 13+
                }
            }
        }

        return START_STICKY;
    }

    private void updateCoverBitmap(@Nullable String dataUrl) {
        String key = dataUrl == null ? "" : (dataUrl.length() > 80 ? dataUrl.substring(0, 80) + dataUrl.length() : dataUrl);
        if (key.equals(lastCoverKey)) {
            return;
        }
        lastCoverKey = key;

        if (dataUrl != null && dataUrl.contains("base64,")) {
            try {
                String b64 = dataUrl.substring(dataUrl.indexOf("base64,") + 7);
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (decoded != null) {
                    currentArt = decoded;
                    return;
                }
            } catch (Exception ignored) {
                // Fall through to app icon
            }
        }
        currentArt = BitmapFactory.decodeResource(getResources(), R.mipmap.ic_launcher);
    }

    private void updateMediaSession() {
        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, currentAlbum)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, currentDurationMs);

        if (currentArt != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, currentArt);
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, currentArt);
        }

        mediaSession.setMetadata(metaBuilder.build());

        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_SEEK_TO
            | PlaybackStateCompat.ACTION_STOP;

        int state = currentIsPlaying
            ? PlaybackStateCompat.STATE_PLAYING
            : PlaybackStateCompat.STATE_PAUSED;

        PlaybackStateCompat playbackState = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, currentPositionMs, currentIsPlaying ? 1.0f : 0.0f)
            .build();

        mediaSession.setPlaybackState(playbackState);
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        PendingIntent prevPending = serviceActionIntent(ACTION_PREV, 1);
        PendingIntent playPausePending = serviceActionIntent(ACTION_PLAY_PAUSE, 2);
        PendingIntent nextPending = serviceActionIntent(ACTION_NEXT, 3);

        int playPauseIcon = currentIsPlaying
            ? android.R.drawable.ic_media_pause
            : android.R.drawable.ic_media_play;
        String playPauseLabel = currentIsPlaying ? "Pause" : "Play";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(currentTitle)
            .setContentText(currentArtist)
            .setSubText(currentAlbum)
            .setLargeIcon(currentArt)
            .setContentIntent(contentPending)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setOngoing(currentIsPlaying)
            .addAction(android.R.drawable.ic_media_previous, "Previous", prevPending)
            .addAction(playPauseIcon, playPauseLabel, playPausePending)
            .addAction(android.R.drawable.ic_media_next, "Next", nextPending)
            .setStyle(
                new MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            );

        return builder.build();
    }

    private PendingIntent serviceActionIntent(String action, int reqCode) {
        Intent intent = new Intent(this, MusicNotificationService.class);
        intent.setAction(action);
        return PendingIntent.getService(
            this,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void startForegroundCompat(Notification notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void stopForegroundCompat(boolean removeNotification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(removeNotification ? STOP_FOREGROUND_REMOVE : STOP_FOREGROUND_DETACH);
        } else {
            stopForeground(removeNotification);
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Now Playing",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Playback controls for currently playing music");
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private String safeStr(@Nullable String val, String fallback) {
        return val != null && !val.trim().isEmpty() ? val.trim() : fallback;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopForegroundCompat(true);
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
