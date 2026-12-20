package com.soundvault.player;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import androidx.core.content.FileProvider;
import android.database.ContentObserver;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Size;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import androidx.core.content.ContextCompat;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "LocalAudioScanner",
    permissions = {
        @Permission(
            alias = "mediaAudio",
            strings = { Manifest.permission.READ_MEDIA_AUDIO }
        ),
        @Permission(
            alias = "legacyStorage",
            strings = { Manifest.permission.READ_EXTERNAL_STORAGE }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class LocalAudioScannerPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private ContentObserver mediaObserver;
    private static LocalAudioScannerPlugin activeInstance;

    public static boolean dispatchBackPressed() {
        if (activeInstance == null || !activeInstance.hasListeners("backButtonPressed")) {
            return false;
        }
        activeInstance.notifyListeners("backButtonPressed", new JSObject());
        return true;
    }

    @Override
    public void load() {
        super.load();
        activeInstance = this;
        registerMediaObserver();
        MusicNotificationService.setActionCallback((action, seekMs) -> {
            JSObject payload = new JSObject();
            payload.put("action", action);
            if (seekMs >= 0) {
                payload.put("seekSeconds", seekMs / 1000.0);
            }
            notifyListeners("notificationAction", payload);
        });
    }

    private void registerMediaObserver() {
        if (mediaObserver != null) return;
        mediaObserver = new ContentObserver(new Handler(Looper.getMainLooper())) {
            @Override
            public void onChange(boolean selfChange) {
                super.onChange(selfChange);
                if (getPermissionState(getActivePermissionAlias()) == PermissionState.GRANTED) {
                    notifyListeners("mediaStoreChanged", new JSObject());
                }
            }
        };
        try {
            getContext().getContentResolver().registerContentObserver(
                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                true,
                mediaObserver
            );
        } catch (Exception ignored) {
            // Safe fallback if observer cannot register
        }
    }

    private String getActivePermissionAlias() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            ? "mediaAudio"
            : "legacyStorage";
    }

    private JSObject buildPermissionResult(PermissionState state) {
        JSObject result = new JSObject();
        boolean granted = state == PermissionState.GRANTED;
        result.put("granted", granted);
        if (granted) {
            result.put("state", "granted");
        } else if (state == PermissionState.DENIED) {
            result.put("state", "denied");
        } else {
            result.put("state", "prompt");
        }
        return result;
    }

    @PluginMethod
    public void checkAudioPermission(PluginCall call) {
        PermissionState state = getPermissionState(getActivePermissionAlias());
        call.resolve(buildPermissionResult(state));
    }

    @PluginMethod
    public void requestAudioPermission(PluginCall call) {
        String alias = getActivePermissionAlias();
        if (getPermissionState(alias) == PermissionState.GRANTED) {
            call.resolve(buildPermissionResult(PermissionState.GRANTED));
            return;
        }
        requestPermissionForAlias(alias, call, "audioPermissionCallback");
    }

    @PermissionCallback
    private void audioPermissionCallback(PluginCall call) {
        PermissionState state = getPermissionState(getActivePermissionAlias());
        call.resolve(buildPermissionResult(state));
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(buildPermissionResult(PermissionState.GRANTED));
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve(buildPermissionResult(PermissionState.GRANTED));
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionCallback");
    }

    @PermissionCallback
    private void notificationPermissionCallback(PluginCall call) {
        call.resolve(buildPermissionResult(getPermissionState("notifications")));
    }

    @PluginMethod
    public void updateNotification(PluginCall call) {
        String title = call.getString("title", "SoundVault");
        String artist = call.getString("artist", "");
        String album = call.getString("album", "");
        String cover = call.getString("coverDataUrl", "");
        boolean isPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));
        double durationSec = call.getDouble("duration", 0.0);
        double positionSec = call.getDouble("position", 0.0);

        Intent intent = new Intent(getContext(), MusicNotificationService.class);
        intent.setAction(MusicNotificationService.ACTION_UPDATE);
        intent.putExtra(MusicNotificationService.EXTRA_TITLE, title);
        intent.putExtra(MusicNotificationService.EXTRA_ARTIST, artist);
        intent.putExtra(MusicNotificationService.EXTRA_ALBUM, album);
        intent.putExtra(MusicNotificationService.EXTRA_COVER, cover);
        intent.putExtra(MusicNotificationService.EXTRA_IS_PLAYING, isPlaying);
        intent.putExtra(MusicNotificationService.EXTRA_DURATION_MS, Math.round(durationSec * 1000.0));
        intent.putExtra(MusicNotificationService.EXTRA_POSITION_MS, Math.round(positionSec * 1000.0));

        try {
            if (isPlaying) {
                ContextCompat.startForegroundService(getContext(), intent);
            } else {
                getContext().startService(intent);
            }
        } catch (Exception ignored) {
            // Safe fallback on strict OEM background restrictions
        }
        call.resolve();
    }

    @PluginMethod
    public void clearNotification(PluginCall call) {
        Intent intent = new Intent(getContext(), MusicNotificationService.class);
        intent.setAction(MusicNotificationService.ACTION_STOP);
        try {
            getContext().stopService(intent);
        } catch (Exception ignored) {
            // Ignore
        }
        call.resolve();
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        String apkUrl = call.getString("url", "");
        if (apkUrl == null || apkUrl.trim().isEmpty()) {
            call.reject("Invalid APK URL");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                File updatesDir = new File(getContext().getCacheDir(), "updates");
                if (!updatesDir.exists()) {
                    updatesDir.mkdirs();
                }
                File apkFile = new File(updatesDir, "SoundVault.apk");

                // Follow redirects manually across http/https (GitHub Releases -> CDN)
                String currentUrl = apkUrl.trim();
                int redirects = 0;
                while (redirects < 6) {
                    conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.connect();
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307
                        || code == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || location.isEmpty()) break;
                        currentUrl = location;
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null || conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
                    call.reject("Download failed (HTTP " + (conn != null ? conn.getResponseCode() : 0) + ")");
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0L;
                int lastPct = -1;

                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream out = new FileOutputStream(apkFile)
                ) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(100, (downloaded * 100) / totalBytes);
                            if (pct != lastPct) {
                                lastPct = pct;
                                JSObject evt = new JSObject();
                                evt.put("progress", pct);
                                notifyListeners("updateDownloadProgress", evt);
                            }
                        }
                    }
                    out.flush();
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !getContext().getPackageManager().canRequestPackageInstalls()) {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getContext().getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(permIntent);
                    JSObject res = new JSObject();
                    res.put("status", "needs_install_permission");
                    call.resolve(res);
                    return;
                }

                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(installIntent);

                JSObject res = new JSObject();
                res.put("status", "installer_launched");
                call.resolve(res);
            } catch (Exception e) {
                call.reject("Update failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    @PluginMethod
    public void minimizeApp(PluginCall call) {
        if (getActivity() != null) {
            getActivity().moveTaskToBack(true);
        }
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        Uri uri = Uri.fromParts("package", getContext().getPackageName(), null);
        intent.setData(uri);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void scanDeviceAudio(PluginCall call) {
        String alias = getActivePermissionAlias();
        if (getPermissionState(alias) != PermissionState.GRANTED) {
            call.reject("Audio storage permission not granted", "PERMISSION_DENIED");
            return;
        }

        executor.execute(() -> {
            try {
                JSArray tracks = queryMediaStoreAudio();
                JSObject response = new JSObject();
                response.put("tracks", tracks);
                response.put("count", tracks.length());
                call.resolve(response);
            } catch (Exception e) {
                call.reject("Failed to scan device audio: " + e.getMessage(), "SCAN_ERROR", e);
            }
        });
    }

    private JSArray queryMediaStoreAudio() {
        JSArray tracks = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        Uri collection = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
            : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;

        List<String> projectionList = new ArrayList<>();
        projectionList.add(MediaStore.Audio.Media._ID);
        projectionList.add(MediaStore.Audio.Media.TITLE);
        projectionList.add(MediaStore.Audio.Media.ARTIST);
        projectionList.add(MediaStore.Audio.Media.ALBUM);
        projectionList.add(MediaStore.Audio.Media.ALBUM_ID);
        projectionList.add(MediaStore.Audio.Media.DURATION);
        projectionList.add(MediaStore.Audio.Media.SIZE);
        projectionList.add(MediaStore.Audio.Media.MIME_TYPE);
        projectionList.add(MediaStore.Audio.Media.DISPLAY_NAME);
        projectionList.add(MediaStore.Audio.Media.DATE_ADDED);
        projectionList.add(MediaStore.Audio.Media.TRACK);
        projectionList.add(MediaStore.Audio.Media.YEAR);
        projectionList.add(MediaStore.Audio.Media.DATA);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            projectionList.add(MediaStore.Audio.Media.RELATIVE_PATH);
        }

        String[] projection = projectionList.toArray(new String[0]);
        // Include all non-empty audio files >= 5 seconds across every folder (Music, Download, WhatsApp Audio, etc.)
        String selection = MediaStore.Audio.Media.DURATION + " >= ? AND " + MediaStore.Audio.Media.SIZE + " > 0";
        String[] selectionArgs = new String[] { "5000" };
        String sortOrder = MediaStore.Audio.Media.DATE_ADDED + " DESC";

        Map<Long, String> albumArtCache = new HashMap<>();

        try (Cursor cursor = resolver.query(collection, projection, selection, selectionArgs, sortOrder)) {
            if (cursor == null) return tracks;

            int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
            int titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
            int artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
            int albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
            int albumIdCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
            int durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
            int sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
            int mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
            int nameCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
            int dateCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED);
            int trackCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TRACK);
            int yearCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.YEAR);
            int dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);
            int relPathCol = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? cursor.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH)
                : -1;

            while (cursor.moveToNext()) {
                long mediaId = cursor.getLong(idCol);
                String localPath = dataCol >= 0 ? cursor.getString(dataCol) : null;
                if (localPath == null || localPath.isEmpty()) continue;

                // Skip hidden/trashed files
                if (localPath.contains("/.")) continue;

                File f = new File(localPath);
                if (!f.exists()) continue;

                String folderPath = extractFolderPath(
                    relPathCol >= 0 ? cursor.getString(relPathCol) : null,
                    localPath
                );

                String rawTitle = cursor.getString(titleCol);
                String displayName = cursor.getString(nameCol);
                if (displayName == null || displayName.isEmpty()) {
                    displayName = f.getName();
                }
                String title = (rawTitle != null && !rawTitle.trim().isEmpty())
                    ? rawTitle.trim()
                    : stripExtension(displayName);

                String rawArtist = cursor.getString(artistCol);
                String artist = (rawArtist == null || rawArtist.trim().isEmpty() || "<unknown>".equalsIgnoreCase(rawArtist.trim()))
                    ? "Unknown Artist"
                    : rawArtist.trim();

                String rawAlbum = cursor.getString(albumCol);
                String album = (rawAlbum == null || rawAlbum.trim().isEmpty() || "<unknown>".equalsIgnoreCase(rawAlbum.trim()))
                    ? "Single / Unknown Album"
                    : rawAlbum.trim();

                long albumId = cursor.getLong(albumIdCol);
                double durationSec = Math.max(0, cursor.getLong(durationCol) / 1000.0);
                long sizeBytes = Math.max(0, cursor.getLong(sizeCol));
                String mimeType = cursor.getString(mimeCol);
                long dateAddedMs = cursor.getLong(dateCol) * 1000L;
                int rawTrack = cursor.getInt(trackCol);
                int trackNo = rawTrack >= 1000 ? rawTrack % 1000 : rawTrack;
                int year = cursor.getInt(yearCol);

                Uri contentUri = ContentUris.withAppendedId(collection, mediaId);

                JSObject obj = new JSObject();
                obj.put("id", "ms_" + mediaId);
                obj.put("title", title);
                obj.put("artist", artist);
                obj.put("album", album);
                obj.put("duration", durationSec);
                obj.put("folderPath", folderPath);
                obj.put("fileName", displayName);
                obj.put("mimeType", mimeType != null ? mimeType : "audio/mpeg");
                obj.put("sizeBytes", sizeBytes);
                obj.put("localPath", localPath);
                obj.put("contentUri", contentUri.toString());
                obj.put("addedAt", dateAddedMs > 0 ? dateAddedMs : System.currentTimeMillis());
                if (trackNo > 0) obj.put("trackNumber", trackNo);
                if (year > 0) obj.put("year", year);

                String art = resolveAlbumArt(resolver, contentUri, albumId, albumArtCache);
                if (art != null) {
                    obj.put("coverDataUrl", art);
                }

                tracks.put(obj);
            }
        }

        return tracks;
    }

    private String resolveAlbumArt(
        ContentResolver resolver,
        Uri trackUri,
        long albumId,
        Map<Long, String> cache
    ) {
        if (albumId > 0 && cache.containsKey(albumId)) {
            return cache.get(albumId);
        }

        String dataUrl = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                Bitmap bmp = resolver.loadThumbnail(trackUri, new Size(256, 256), null);
                if (bmp != null) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    bmp.compress(Bitmap.CompressFormat.JPEG, 78, out);
                    String encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                    dataUrl = "data:image/jpeg;base64," + encoded;
                    bmp.recycle();
                }
            } catch (Exception ignored) {
                // Track has no embedded or cached album thumbnail
            }
        }

        if (albumId > 0) {
            cache.put(albumId, dataUrl);
        }
        return dataUrl;
    }

    private String extractFolderPath(String relativePath, String localPath) {
        if (relativePath != null && !relativePath.trim().isEmpty()) {
            String cleaned = relativePath.trim();
            while (cleaned.endsWith("/")) {
                cleaned = cleaned.substring(0, cleaned.length() - 1);
            }
            if (!cleaned.isEmpty()) {
                return cleaned.replace("/", " / ");
            }
        }

        File parent = new File(localPath).getParentFile();
        if (parent != null) {
            String p = parent.getAbsolutePath();
            String marker = "/storage/emulated/0/";
            int idx = p.indexOf(marker);
            if (idx >= 0) {
                return p.substring(idx + marker.length()).replace("/", " / ");
            }
            return parent.getName();
        }
        return "Device Audio";
    }

    private String stripExtension(String name) {
        int dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(0, dot) : name;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        MusicNotificationService.setActionCallback(null);
        if (mediaObserver != null) {
            try {
                getContext().getContentResolver().unregisterContentObserver(mediaObserver);
            } catch (Exception ignored) {
                // Ignore
            }
            mediaObserver = null;
        }
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
